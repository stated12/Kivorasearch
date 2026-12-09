"""All SQL lives here. Tables: ks_crawl_domains, ks_crawl_jobs, ks_crawl_events, ks_web_documents, ks_removal_requests."""
import os
import psycopg
from psycopg.rows import dict_row

from . import config


def connect(url=None):
    url = url or os.environ.get("DATABASE_URL")
    if not url:
        raise SystemExit("DATABASE_URL is not set")
    return psycopg.connect(url, autocommit=True, row_factory=dict_row)


def event(conn, kind, domain=None, url=None, detail=None):
    try:
        conn.execute("insert into ks_crawl_events (domain, url, kind, detail) values (%s, %s, %s, %s)",
                     (domain, (url or "")[:1000] or None, kind, (detail or "")[:500] or None))
    except Exception:
        pass


def recover_stale(conn):
    conn.execute("update ks_crawl_jobs set status = 'queued', error = 'recovered after worker stop' "
                 "where status = 'running' and started_at < now() - make_interval(mins => %s)", (config.STALE_RUNNING_MIN,))


def due_domains(conn, only=None, force=False):
    """Active domains that are due for a scheduled run, or that still have due queued jobs."""
    rows = conn.execute(
        "select d.id, d.domain, d.seed_urls, d.vertical, d.max_pages, d.delay_ms, d.robots_txt, "
        "(d.robots_fetched_at is not null and d.robots_fetched_at > now() - interval '24 hours') as robots_fresh, "
        "(d.last_crawl_at is null or d.last_crawl_at + make_interval(hours => d.schedule_hours) <= now()) as due, "
        "exists (select 1 from ks_crawl_jobs j where j.domain_id = d.id and j.status = 'queued' and j.scheduled_at <= now()) as has_jobs "
        "from ks_crawl_domains d where d.status = 'active' and (%s::text is null or d.domain = %s) order by d.domain",
        (only, only)).fetchall()
    out = []
    for r in rows:
        r["id"] = str(r["id"])
        r["seeded"] = bool(r["due"] or force)
        if r["seeded"] or r["has_jobs"]:
            out.append(r)
    return out


def seed(conn, dom, urls):
    conn.execute("update ks_crawl_jobs set status = 'queued', attempts = 0, scheduled_at = now(), error = null "
                 "where domain_id = %s and status in ('done', 'failed', 'skipped')", (dom["id"],))
    for u in urls:
        conn.execute("insert into ks_crawl_jobs (domain_id, url, depth) values (%s, %s, 0) "
                     "on conflict (domain_id, url) do update set status = 'queued', depth = 0, attempts = 0, scheduled_at = now(), error = null",
                     (dom["id"], u))


def enqueue(conn, dom, urls, depth):
    n = conn.execute("select count(*) as n from ks_crawl_jobs where domain_id = %s", (dom["id"],)).fetchone()["n"]
    room = max(dom["max_pages"] * 5 - n, 0)
    for u in urls[:room]:
        conn.execute("insert into ks_crawl_jobs (domain_id, url, depth) values (%s, %s, %s) on conflict (domain_id, url) do nothing",
                     (dom["id"], u, depth))


CLAIM_SQL = (
    "update ks_crawl_jobs set status = 'running', started_at = now(), attempts = attempts + 1, finished_at = null "
    "where id = (select j.id from ks_crawl_jobs j join ks_crawl_domains d on d.id = j.domain_id "
    "where j.status = 'queued' and j.scheduled_at <= now() and d.status = 'active' and d.id::text = any(%s) "
    "order by j.depth, j.scheduled_at, j.id limit 1 for update of j skip locked) "
    "returning id, domain_id, url, depth, attempts")


def claim(conn, domain_ids):
    if not domain_ids:
        return None
    r = conn.execute(CLAIM_SQL, (list(domain_ids),)).fetchone()
    if r:
        r["domain_id"] = str(r["domain_id"])
    return r


def has_due(conn, domain_ids):
    if not domain_ids:
        return False
    return conn.execute("select exists (select 1 from ks_crawl_jobs where status = 'queued' and scheduled_at <= now() "
                        "and domain_id::text = any(%s)) as x", (list(domain_ids),)).fetchone()["x"]


def finish(conn, job_id, status, http_status=None, error=None):
    conn.execute("update ks_crawl_jobs set status = %s, finished_at = now(), http_status = %s, error = %s where id = %s",
                 (status, http_status, (error or "")[:300] or None, job_id))


def retry_later(conn, job_id, secs, http_status, error):
    conn.execute("update ks_crawl_jobs set status = 'queued', scheduled_at = now() + make_interval(secs => %s), "
                 "http_status = %s, error = %s where id = %s", (float(secs), http_status, (error or "")[:300], job_id))


def skip_remaining(conn, domain_id, why):
    return conn.execute("update ks_crawl_jobs set status = 'skipped', finished_at = now(), error = %s "
                        "where domain_id = %s and status = 'queued' and scheduled_at <= now()", (why, domain_id)).rowcount


def domain_error(conn, domain_id, reset=False):
    if reset:
        conn.execute("update ks_crawl_domains set error_count = 0 where id = %s and error_count <> 0", (domain_id,))
    else:
        conn.execute("update ks_crawl_domains set error_count = error_count + 1 where id = %s", (domain_id,))


def save_robots(conn, domain_id, text):
    conn.execute("update ks_crawl_domains set robots_txt = %s, robots_fetched_at = now() where id = %s", (text, domain_id))


def finish_domain(conn, dom, completed):
    conn.execute("update ks_crawl_domains set pages_indexed = (select count(*) from ks_web_documents w "
                 "where w.status = 'active' and (w.domain = %s or w.domain like %s)), "
                 "last_crawl_at = case when %s then now() else last_crawl_at end where id = %s",
                 (dom["domain"], "%." + dom["domain"], completed, dom["id"]))


def is_official(conn, domain):
    return bool(conn.execute("select exists (select 1 from ks_trusted_sources where active and official and domain = %s) as x",
                             (domain,)).fetchone()["x"])


# ---- removals / documents ----
def accepted_removals(conn):
    return [r["target_url"] for r in conn.execute(
        "select target_url from ks_removal_requests where status = 'accepted' and kind = 'removal'").fetchall()]


def mark_removed(conn, url=None, host=None):
    if host:
        return conn.execute("update ks_web_documents set status = 'removed' where status <> 'removed' and (domain = %s or domain like %s)",
                            (host, "%." + host)).rowcount
    return conn.execute("update ks_web_documents set status = 'removed' where status <> 'removed' and (url = %s or canonical_url = %s)",
                        (url, url)).rowcount


def doc_removed(conn, *urls):
    return bool(conn.execute("select exists (select 1 from ks_web_documents where status = 'removed' and (url = any(%s) or canonical_url = any(%s))) as x",
                             (list(urls), list(urls))).fetchone()["x"])


def expire(conn, *urls):
    return conn.execute("update ks_web_documents set status = 'expired' where status = 'active' and (url = any(%s) or canonical_url = any(%s))",
                        (list(urls), list(urls))).rowcount


def doc_get(conn, url):
    return conn.execute("select id, status, content_hash from ks_web_documents where url = %s", (url,)).fetchone()


def doc_dupe(conn, content_hash, url):
    r = conn.execute("select url from ks_web_documents where content_hash = %s and status = 'active' and url <> %s limit 1",
                     (content_hash, url)).fetchone()
    return r["url"] if r else None


def doc_touch(conn, url):
    conn.execute("update ks_web_documents set crawled_at = now() where url = %s and status = 'active'", (url,))


def doc_upsert(conn, d):
    conn.execute(
        "insert into ks_web_documents (url, canonical_url, domain, title, description, headings, body_text, language, vertical, "
        "source_kind, official, published_at, crawled_at, content_hash, status) "
        "values (%(url)s, %(canonical)s, %(domain)s, %(title)s, %(description)s, %(headings)s, %(body)s, %(language)s, %(vertical)s, "
        "'crawl', %(official)s, %(published)s, now(), %(hash)s, 'active') "
        "on conflict (url) do update set canonical_url = excluded.canonical_url, domain = excluded.domain, title = excluded.title, "
        "description = excluded.description, headings = excluded.headings, body_text = excluded.body_text, language = excluded.language, "
        "vertical = excluded.vertical, official = excluded.official, published_at = excluded.published_at, crawled_at = now(), "
        "content_hash = excluded.content_hash, status = 'active' where ks_web_documents.status <> 'removed' and ks_web_documents.source_kind = 'crawl'",
        d)
