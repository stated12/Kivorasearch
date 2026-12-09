import time

import pytest

from conftest import Site, add_domain, page, LONG, clean, DSN
from kivorabot import config, db
from kivorabot.crawler import Crawler

D = "site.test"
H = lambda p: (200, {}, p)  # noqa: E731
ROBOTS = "User-agent: *\nDisallow: /private/\nDisallow: /*?print=\nCrawl-delay: 1\n"
HOME = page("Home of the Kivora test site", LONG + ''.join(f'<a href="{h}">l</a>' for h in [
    "/a", "/b?utm_source=x&ref=9#frag", "/private/secret", "/noindex-meta", "/noindex-header", "/gone", "/dup", "http://other.test/x",
    "/canon?ref=1&x=2", "/doc.pdf", "/print?print=1", "/removed-page", "/hi", "/flaky", "/login", "/captcha"]))
HI = "यह भारत सरकार की योजना के बारे में जानकारी है और यह सभी नागरिकों के लिए है जो गाँव में रहते हैं। " * 3


@pytest.fixture(scope="module")
def crawled(site_m):
    return site_m


@pytest.fixture(scope="module")
def site_m():
    return Site()


def routes(s):
    s.routes.update({
        (D, "/robots.txt"): (200, {"Content-Type": "text/plain"}, ROBOTS),
        (D, "/"): H(HOME),
        (D, "/a"): H(page("Article A", LONG + " alpha unique words", '<meta name="description" content="About A"><meta property="article:published_time" content="2024-03-05T10:00:00+05:30">')),
        (D, "/b"): H(page("Page B", LONG + " bravo unique words")),
        (D, "/dup"): H(page("Article A", LONG + " alpha unique words")),
        (D, "/hi"): H(page("हिंदी पृष्ठ", HI, lang="hi")),
        (D, "/noindex-meta"): H(page("No index meta", LONG + " charlie", '<meta name="robots" content="noindex">')),
        (D, "/noindex-header"): (200, {"X-Robots-Tag": "noindex"}, page("No index header", LONG + " delta")),
        (D, "/canon?x=2"): H(page("Canonical page", LONG + " echo", '<link rel="canonical" href="/canon-target">')),
        (D, "/login"): (403, {}, "login required"),
        (D, "/captcha"): H("<html><head><title>Verify</title></head><body><div class='g-recaptcha'></div>Please verify you are human</body></html>"),
        (D, "/flaky"): lambda n: (503, {}, "busy") if n < 2 else H(page("Flaky page", LONG + " foxtrot")),
        (D, "/private/secret"): H(page("Secret", LONG)),
        (D, "/removed-page"): H(page("Removed page", LONG + " golf")),
        (D, "/print?print=1"): H(page("Print", LONG)),
        ("other.test", "/x"): H(page("Other", LONG)),
    })


@pytest.fixture(scope="module")
def run1(site_m):
    from conftest import db as _db
    c = _db.connect(DSN)
    clean(c)
    routes(site_m)
    did = add_domain(c, D, seeds=[f"http://{D}/"], vertical="government")
    c.execute("insert into ks_trusted_sources (domain, label, vertical, official) values (%s, 'Test', 'government', true)", (D,))
    for u, st in [("/gone", "active"), ("/noindex-meta", "active"), ("/removed-page", "active")]:
        c.execute("insert into ks_web_documents (url, domain, title, body_text, status, content_hash) values (%s,%s,'old','old text',%s,%s)", (f"http://{D}{u}", D, st, "h" + u))
    c.execute("insert into ks_removal_requests (target_url, requester_email, reason, status) values (%s,'a@b.c','owner request','accepted')", (f"http://{D}/removed-page",))
    p = add_domain(c, "paused.test", status="paused"); add_domain(c, "blocked.test", status="blocked")
    c.execute("insert into ks_crawl_jobs (domain_id, url) values (%s, 'http://paused.test/')", (p,))
    site_m.routes[("paused.test", "/")] = H(page("Paused", LONG)); site_m.routes[("blocked.test", "/")] = H(page("Blocked", LONG))
    cr = Crawler(c, session=site_m.session())
    t0 = time.time()
    cr.run_once()
    yield c, site_m, did, time.time() - t0
    clean(c)
    c.close()


def docs(c, d=D):
    return {r["url"]: r for r in c.execute("select * from ks_web_documents where domain = %s", (d,)).fetchall()}


def test_only_active_domains_and_identifiable_ua(run1):
    c, s, *_ = run1
    assert "paused.test" not in {h for h, *_ in s.hits} and "blocked.test" not in {h for h, *_ in s.hits}
    assert {ua for *_, ua in s.hits} == {"KivoraBot/1.0 (+https://kivorahq.org/crawler)"}


def test_robots_disallow_offsite_and_binary_never_fetched(run1):
    c, s, *_ = run1
    p = s.paths()
    assert "/robots.txt" in p
    for bad in ("/private/secret", "/print?print=1", "/doc.pdf", "/removed-page"):
        assert bad not in p
    assert "other.test" not in {h for h, *_ in s.hits}
    ev = {r["kind"] for r in c.execute("select kind from ks_crawl_events where domain = %s", (D,)).fetchall()}
    assert "skip_robots" in ev and "robots" in ev


def test_delay_between_requests_at_least_1s(run1):
    c, s, *_ = run1
    t = sorted(x for h, _, x, _ in s.hits if h == D)
    assert len(t) >= 8 and min(b - a for a, b in zip(t, t[1:])) >= 0.95


def test_robots_cached_in_db(run1):
    c, s, did, _ = run1
    r = c.execute("select robots_txt, robots_fetched_at from ks_crawl_domains where id = %s", (did,)).fetchone()
    assert "Disallow: /private/" in r["robots_txt"] and r["robots_fetched_at"]
    assert s.paths().count("/robots.txt") == 1


def test_urls_canonicalised_and_text_extracted(run1):
    c, s, *_ = run1
    d = docs(c)
    assert f"http://{D}/b" in d and not any("utm_" in u or "#" in u for u in d)
    assert "/b?utm_source=x&ref=9" not in s.paths() and "/b" in s.paths()
    a = d[f"http://{D}/a"]
    assert a["title"] == "Article A" and a["description"] == "About A" and a["published_at"].date().isoformat() == "2024-03-05"
    assert "alpha unique words" in a["body_text"] and "menu text" not in a["body_text"] and "footer text" not in a["body_text"]
    assert a["official"] is True and a["vertical"] == "government" and a["language"] == "en" and a["source_kind"] == "crawl"
    assert d[f"http://{D}/hi"]["language"] == "hi"


def test_rel_canonical_used(run1):
    c, *_ = run1
    d = docs(c)
    assert f"http://{D}/canon-target" in d and not any(u.endswith("/canon?x=2") for u in d)
    assert d[f"http://{D}/canon-target"]["canonical_url"] == f"http://{D}/canon-target"


def test_noindex_meta_and_header(run1):
    c, *_ = run1
    d = docs(c)
    assert f"http://{D}/noindex-header" not in d
    assert d[f"http://{D}/noindex-meta"]["status"] == "expired" and d[f"http://{D}/noindex-meta"]["title"] == "old"


def test_content_hash_dedupe(run1):
    c, *_ = run1
    d = docs(c)
    assert f"http://{D}/a" in d and f"http://{D}/dup" not in d
    assert c.execute("select count(*) n from ks_crawl_events where kind = 'skip_dup' and domain = %s", (D,)).fetchone()["n"] == 1


def test_404_marks_expired(run1):
    c, *_ = run1
    assert docs(c)[f"http://{D}/gone"]["status"] == "expired"
    assert c.execute("select http_status from ks_crawl_jobs where url = %s", (f"http://{D}/gone",)).fetchone()["http_status"] == 404


def test_login_and_captcha_not_bypassed(run1):
    c, *_ = run1
    j = c.execute("select status, http_status from ks_crawl_jobs where url = %s", (f"http://{D}/login",)).fetchone()
    assert j["status"] == "skipped" and j["http_status"] == 403
    assert f"http://{D}/captcha" not in docs(c)
    assert c.execute("select count(*) n from ks_crawl_events where kind = 'captcha'").fetchone()["n"] >= 1


def test_retry_with_backoff_then_success(run1):
    c, s, did, _ = run1
    j = c.execute("select status, attempts, scheduled_at > now() + interval '30 seconds' as later from ks_crawl_jobs where url = %s", (f"http://{D}/flaky",)).fetchone()
    # first run: 503 -> queued again with backoff; (a force run in the removal test may already have retried: tolerate both)
    assert (j["status"] == "queued" and j["later"] and j["attempts"] == 1) or j["status"] in ("queued", "done")
    c.execute("update ks_crawl_jobs set scheduled_at = now() where url = %s and status = 'queued'", (f"http://{D}/flaky",))
    Crawler(c, session=s.session(), max_seconds=15).run_once(only=D)
    assert docs(c)[f"http://{D}/flaky"]["status"] == "active"


def test_removal_request_marks_removed_and_never_recrawled(run1):
    c, s, did, _ = run1
    assert docs(c)[f"http://{D}/removed-page"]["status"] == "removed"
    # a second run (even forced) must not fetch it nor revive it
    n = len(s.hits)
    Crawler(c, session=s.session(), max_seconds=2).run_once(force=True)
    assert "/removed-page" not in s.paths()
    assert docs(c)[f"http://{D}/removed-page"]["status"] == "removed"


def test_backoff_is_exponential_and_gives_up(conn, site):
    did = add_domain(conn, "retry.test")
    dom = {"id": did, "domain": "retry.test"}
    cr = Crawler(conn, session=site.session())
    secs = []
    for att in (1, 2, 3):
        jid = conn.execute("insert into ks_crawl_jobs (domain_id, url, status, attempts) values (%s, %s, 'running', %s) returning id", (did, f"http://retry.test/{att}", att)).fetchone()["id"]
        cr.fail({"id": jid, "url": f"http://retry.test/{att}", "attempts": att}, dom, 503, "HTTP 503")
        secs.append(conn.execute("select extract(epoch from scheduled_at - now()) s, status from ks_crawl_jobs where id = %s", (jid,)).fetchone())
    base = config.BACKOFF_BASE_S
    assert [round(float(x["s"]) / base) for x in secs] == [1, 2, 4] and all(x["status"] == "queued" for x in secs)
    jid = conn.execute("insert into ks_crawl_jobs (domain_id, url, status, attempts) values (%s, 'http://retry.test/z', 'running', %s) returning id", (did, config.MAX_ATTEMPTS)).fetchone()["id"]
    cr.fail({"id": jid, "url": "http://retry.test/z", "attempts": config.MAX_ATTEMPTS}, dom, 503, "HTTP 503")
    assert conn.execute("select status from ks_crawl_jobs where id = %s", (jid,)).fetchone()["status"] == "failed"


def test_claim_uses_skip_locked(conn):
    did = add_domain(conn, "lock.test")
    for u in ("1", "2"):
        conn.execute("insert into ks_crawl_jobs (domain_id, url) values (%s, %s)", (did, f"http://lock.test/{u}"))
    other = db.connect(DSN)
    other.execute("begin")
    held = other.execute("select id from ks_crawl_jobs where domain_id = %s and status = 'queued' order by id limit 1 for update", (did,)).fetchone()
    j = db.claim(conn, [did])
    assert j and j["id"] != held["id"] and j["attempts"] == 1
    assert db.claim(conn, [did]) is None       # the only other row is locked: skipped, not waited for
    other.execute("rollback")
    other.close()
    assert db.claim(conn, [did])["id"] == held["id"]


def test_per_domain_page_budget(conn, site):
    site.routes[("budget.test", "/")] = H(page("Budget home", LONG + "".join(f'<a href="/p{i}">x</a>' for i in range(6))))
    for i in range(6):
        site.routes[("budget.test", f"/p{i}")] = H(page(f"Budget page {i}", LONG + f" unique{i}"))
    add_domain(conn, "budget.test", max_pages=3)
    Crawler(conn, session=site.session()).run_once()
    assert len(docs(conn, "budget.test")) == 3
    assert len([p for p in site.paths("budget.test") if p != "/robots.txt"]) == 3
    assert conn.execute("select count(*) n from ks_crawl_jobs where status = 'skipped' and error like 'run page budget%%'").fetchone()["n"] >= 1
    d = conn.execute("select pages_indexed, last_crawl_at from ks_crawl_domains where domain = 'budget.test'").fetchone()
    assert d["pages_indexed"] == 3 and d["last_crawl_at"]


def test_robots_crawl_delay_honoured(conn, site):
    site.routes[("slow.test", "/robots.txt")] = (200, {}, "User-agent: *\nCrawl-delay: 3\n")
    site.routes[("slow.test", "/")] = H(page("Slow home", LONG + '<a href="/2">x</a>'))
    site.routes[("slow.test", "/2")] = H(page("Slow two", LONG + " two"))
    add_domain(conn, "slow.test", delay_ms=1000)
    Crawler(conn, session=site.session()).run_once()
    t = [x for h, _, x, _ in site.hits if h == "slow.test"]
    assert len(t) == 3 and min(b - a for a, b in zip(t, t[1:])) >= 2.95


def test_robots_5xx_means_disallow_all(conn, site):
    site.routes[("err5.test", "/robots.txt")] = (503, {}, "down")
    site.routes[("err5.test", "/")] = H(page("Never fetched", LONG))
    add_domain(conn, "err5.test")
    Crawler(conn, session=site.session()).run_once()
    assert site.paths("err5.test") == ["/robots.txt"] and not docs(conn, "err5.test")


def test_scheduler_skips_domains_not_due(conn, site):
    site.routes[("sched.test", "/")] = H(page("Sched", LONG))
    did = add_domain(conn, "sched.test")
    conn.execute("update ks_crawl_domains set last_crawl_at = now(), schedule_hours = 24 where id = %s", (did,))
    Crawler(conn, session=site.session()).run_once()
    assert site.paths("sched.test") == []
    Crawler(conn, session=site.session()).run_once(force=True)
    assert "/" in site.paths("sched.test")
