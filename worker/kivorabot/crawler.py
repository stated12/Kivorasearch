"""KivoraBot crawl engine. Never logs in, never bypasses paywalls/CAPTCHAs, only fetches allowlisted domains with status 'active'."""
import hashlib
import logging
import re
import time
from urllib.parse import urlsplit

import requests

from . import config, db
from .extract import extract
from .lang import detect
from .robots import Robots
from .urlnorm import normalize, host_of, host_allowed, crawlable_path, is_site_root

log = logging.getLogger("kivorabot")
CAPTCHA = ("g-recaptcha", "h-captcha", "hcaptcha.com", "cf-turnstile", "cf-challenge", "challenge-platform", "captcha")


class Result:
    def __init__(self, status=None, url=None, headers=None, body=b"", error=None, kind=None):
        self.status, self.url, self.headers, self.body, self.error, self.kind = status, url, headers or {}, body, error, kind


class Crawler:
    def __init__(self, conn, session=None, stop=None, max_seconds=None, sleep=time.sleep):
        self.conn = conn
        self.s = session or requests.Session()
        self.s.headers.update({"User-Agent": config.USER_AGENT, "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1",
                               "Accept-Language": "en-IN,en;q=0.8,hi;q=0.6"})
        self.stop = stop or (lambda: False)
        self.deadline = time.monotonic() + max_seconds if max_seconds else None
        self.sleep = sleep
        self.robots = {}          # host -> (Robots, expires_monotonic)
        self.next_ok = {}         # domain id -> monotonic time of earliest next request
        self.delay = {}           # domain id -> seconds
        self.last_req = {}        # domain id -> monotonic time the last request finished
        self.used = {}            # domain id -> pages fetched this run
        self.block_urls, self.block_hosts = set(), set()
        self.official = {}

    # ---------- run ----------
    def ev(self, kind, domain=None, url=None, detail=None):
        log.info("%s %s %s %s", kind, domain or "", url or "", detail or "")
        db.event(self.conn, kind, domain, url, detail)

    def apply_removals(self):
        self.block_urls, self.block_hosts = set(), set()
        for t in db.accepted_removals(self.conn):
            n = normalize(t)
            if not n:
                continue
            if is_site_root(n):
                self.block_hosts.add(host_of(n))
                k = db.mark_removed(self.conn, host=host_of(n))
            else:
                self.block_urls.add(n)
                k = db.mark_removed(self.conn, url=n)
            if k:
                self.ev("removal_applied", host_of(n), n, f"{k} document(s) marked removed")

    def blocked(self, url):
        h = host_of(url)
        return url in self.block_urls or any(host_allowed(h, b) for b in self.block_hosts) or db.doc_removed(self.conn, url)

    def run_once(self, only=None, force=False):
        db.recover_stale(self.conn)
        self.apply_removals()
        doms = db.due_domains(self.conn, only, force)
        self.ev("run_start", None, None, f"{len(doms)} domain(s)")
        by_id = {d["id"]: d for d in doms}
        for d in doms:
            self.used[d["id"]] = 0
            if d["seeded"]:
                seeds = [normalize(u) for u in (d["seed_urls"] or [])] or [f"https://{d['domain']}/"]
                seeds = [u for u in seeds if u and host_allowed(host_of(u), d["domain"])] or [f"https://{d['domain']}/"]
                db.seed(self.conn, d, seeds)
            self.official[d["id"]] = db.is_official(self.conn, d["domain"])
        live = set(by_id)
        interrupted = False
        while live:
            if self.stop() or (self.deadline and time.monotonic() > self.deadline):
                interrupted = True
                break
            for i in list(live):                       # per-domain page budget for this run
                budget = by_id[i]["max_pages"] if not config.PAGES_PER_RUN else min(by_id[i]["max_pages"], config.PAGES_PER_RUN)
                if self.used[i] >= budget:
                    k = db.skip_remaining(self.conn, i, "run page budget reached")
                    self.ev("budget", by_id[i]["domain"], None, f"{self.used[i]} pages; {k} job(s) left for next run")
                    live.discard(i)
            now = time.monotonic()
            ready = [i for i in live if self.next_ok.get(i, 0) <= now]
            job = db.claim(self.conn, ready)
            if job:
                try:
                    self.process(job, by_id[job["domain_id"]])
                except Exception as e:      # never let one page kill the run
                    log.exception("job failed")
                    self.fail(job, by_id[job["domain_id"]], None, f"internal: {type(e).__name__}: {e}")
                continue
            waiting = [i for i in live if i not in ready]
            if waiting and db.has_due(self.conn, waiting):
                self.sleep(min(max(min(self.next_ok.get(i, 0) for i in waiting) - now, 0.05), 1.0))
                continue
            break
        for d in doms:
            done = not interrupted and not db.has_due(self.conn, [d["id"]])
            db.finish_domain(self.conn, d, d["seeded"] and done)
        self.ev("run_end", None, None, "interrupted" if interrupted else "complete")
        return doms

    # ---------- http ----------
    def throttle(self, dom_id):
        while True:
            wait = self.next_ok.get(dom_id, 0) - time.monotonic()
            if wait <= 0:
                return
            self.sleep(min(wait, 1.0))

    def get(self, dom, url, robots=False):
        i = dom["id"]
        self.throttle(i)
        try:
            r = self.s.get(url, timeout=(config.CONNECT_TIMEOUT, config.READ_TIMEOUT), allow_redirects=robots, stream=True)
        except requests.RequestException as e:
            self.last_req[i] = time.monotonic()
            self.next_ok[i] = self.last_req[i] + self.delay.get(i, 1.0)
            return Result(error=f"{type(e).__name__}", kind="net")
        try:
            body, ctype = b"", r.headers.get("Content-Type", "")
            if r.status_code == 200 and (robots or "html" in ctype.lower() or not ctype):
                for chunk in r.iter_content(65536):
                    body += chunk
                    if len(body) > (500_000 if robots else config.MAX_BYTES):
                        break
            res = Result(r.status_code, url, dict(r.headers), body)
            res.encoding = r.encoding
            return res
        except requests.RequestException as e:
            return Result(error=f"{type(e).__name__}", kind="net")
        finally:
            r.close()
            self.last_req[i] = time.monotonic()
            self.next_ok[i] = self.last_req[i] + self.delay.get(i, 1.0)

    def robots_for(self, dom, url):
        host = host_of(url)
        hit = self.robots.get(host)
        if hit and hit[1] > time.monotonic():
            return hit[0]
        apex = host == dom["domain"]
        if apex and dom.get("robots_fresh") and dom.get("robots_txt") is not None and host not in self.robots:
            rb = Robots(dom["robots_txt"])
            self.robots[host] = (rb, time.monotonic() + config.ROBOTS_TTL_S)
            self.delay[dom["id"]] = self.eff_delay(dom, rb)
            return rb
        self.delay.setdefault(dom["id"], max(dom["delay_ms"], config.MIN_DELAY_MS) / 1000)
        scheme = urlsplit(url).scheme
        res = self.get(dom, f"{scheme}://{host}/robots.txt", robots=True)
        ttl = config.ROBOTS_TTL_S
        if res.status == 200:
            text = res.body.decode("utf-8", "replace")
            rb = Robots(text)
            if apex:
                db.save_robots(self.conn, dom["id"], text)
        elif res.status is not None and 400 <= res.status < 500:
            rb, text = Robots.allow_all(), ""
            if apex:
                db.save_robots(self.conn, dom["id"], "")
        else:                                   # 5xx / network error: assume disallow-all for a short while
            rb, ttl = Robots.disallow_all(), config.ROBOTS_ERROR_TTL_S
        self.ev("robots", host, None, f"status={res.status or res.error} delay={rb.crawl_delay()}")
        self.robots[host] = (rb, time.monotonic() + ttl)
        self.delay[dom["id"]] = max(self.delay.get(dom["id"], 1.0), self.eff_delay(dom, rb))
        self.next_ok[dom["id"]] = self.last_req.get(dom["id"], 0) + self.delay[dom["id"]]   # apply a Crawl-delay learned just now
        return rb

    @staticmethod
    def eff_delay(dom, rb):
        d = max(dom["delay_ms"], config.MIN_DELAY_MS) / 1000
        if rb.crawl_delay():
            d = max(d, min(rb.crawl_delay(), config.MAX_CRAWL_DELAY_S))
        return d

    def fetch(self, dom, url):
        """Fetch with manual redirects; every hop must stay on the allowlisted domain and pass robots.txt."""
        cur = url
        for _ in range(config.MAX_REDIRECTS + 1):
            res = self.get(dom, cur)
            if res.status is None or not (300 <= res.status < 400):
                res.url = cur
                return res
            loc = normalize(res.headers.get("Location", ""), base=cur)
            if not loc or not host_allowed(host_of(loc), dom["domain"]):
                return Result(res.status, cur, error="redirect leaves allowlisted domain", kind="skip")
            if self.blocked(loc):
                return Result(res.status, cur, error="redirect target removed", kind="skip")
            if not self.robots_for(dom, loc).allowed(loc):
                return Result(res.status, cur, error="redirect target disallowed by robots.txt", kind="skip")
            cur = loc
        return Result(None, cur, error="too many redirects", kind="skip")

    # ---------- job handling ----------
    def fail(self, job, dom, status, err, retry_after=0):
        db.domain_error(self.conn, dom["id"])
        if job["attempts"] < config.MAX_ATTEMPTS:
            back = min(max(config.BACKOFF_BASE_S * 2 ** (job["attempts"] - 1), retry_after), 6 * 3600)
            db.retry_later(self.conn, job["id"], back, status, err)
            self.ev("retry", dom["domain"], job["url"], f"{err}; attempt {job['attempts']}; retry in {int(back)}s")
        else:
            db.finish(self.conn, job["id"], "failed", status, err)
            self.ev("failed", dom["domain"], job["url"], err)

    def skip(self, job, dom, kind, why, status=None):
        db.finish(self.conn, job["id"], "skipped", status, why)
        self.ev(kind, dom["domain"], job["url"], why)

    def process(self, job, dom):
        url = normalize(job["url"])
        if not url or not host_allowed(host_of(url), dom["domain"]) or not crawlable_path(url):
            return self.skip(job, dom, "skip", "not a crawlable URL on the allowlisted domain")
        if self.blocked(url):
            return self.skip(job, dom, "skip_removed", "removal requested; never recrawled")
        if not self.robots_for(dom, url).allowed(url):
            return self.skip(job, dom, "skip_robots", "disallowed by robots.txt")
        self.used[dom["id"]] = self.used.get(dom["id"], 0) + 1
        res = self.fetch(dom, url)
        st = res.status
        if res.kind == "skip":
            return self.skip(job, dom, "skip", res.error, st)
        if res.error:
            return self.fail(job, dom, st, res.error)
        if st in (404, 410):
            k = db.expire(self.conn, url, res.url)
            db.finish(self.conn, job["id"], "done", st, f"gone; {k} document(s) expired")
            return self.ev("expired", dom["domain"], url, f"HTTP {st}; {k} document(s) expired")
        if st in (401, 402, 403, 407, 451):
            return self.skip(job, dom, "skip_access", f"HTTP {st}: access restricted, not bypassed", st)
        if st == 429 or (st and st >= 500):
            ra = res.headers.get("Retry-After", "")
            return self.fail(job, dom, st, f"HTTP {st}", int(ra) if ra.isdigit() else 0)
        if st != 200:
            return self.skip(job, dom, "skip", f"HTTP {st}", st)
        ctype = res.headers.get("Content-Type", "").lower()
        if ctype and "html" not in ctype:
            return self.skip(job, dom, "skip", f"content-type {ctype[:60]} not HTML", st)
        self.index(job, dom, url, res)

    def decode(self, res):
        m = re.search(rb"charset=[\"']?([\w-]+)", res.body[:2048], re.I)
        ct = re.search(r"charset=([\w-]+)", res.headers.get("Content-Type", ""), re.I)
        for enc in (ct and ct.group(1), m and m.group(1).decode("ascii", "ignore"), "utf-8"):
            if enc:
                try:
                    return res.body.decode(enc, "replace")
                except LookupError:
                    continue
        return res.body.decode("utf-8", "replace")

    def index(self, job, dom, url, res):
        i, d = dom["id"], dom["domain"]
        ex = extract(self.decode(res), res.headers)
        base = normalize(ex["base"], res.url) if ex["base"] else res.url
        canon = normalize(ex["canonical"], base) if ex["canonical"] else None
        if not canon or not host_allowed(host_of(canon), d) or self.blocked(canon):
            canon = res.url
        doc_url = canon
        if ex["noindex"]:
            k = db.expire(self.conn, url, doc_url)
            self.skip(job, dom, "skip_noindex", f"noindex; {k} document(s) expired", 200)
        elif ex["paywalled"]:
            self.skip(job, dom, "skip_access", "page declares paywalled content; not indexed", 200)
        elif any(w in res.body[:200000].lower().decode("latin-1") for w in CAPTCHA) and len(ex["body"]) < 500:
            self.skip(job, dom, "captcha", "CAPTCHA/challenge page; not bypassed", 200)
        elif not ex["title"] or len(ex["body"]) < 50:
            self.skip(job, dom, "skip", "no usable title/text", 200)
        else:
            h = hashlib.sha256((ex["title"] + "\n" + ex["body"]).encode()).hexdigest()
            old = db.doc_get(self.conn, doc_url)
            other = db.doc_dupe(self.conn, h, doc_url)
            if old and old["status"] == "removed":
                self.skip(job, dom, "skip_removed", "document removed; never recrawled", 200)
            elif other:
                db.expire(self.conn, doc_url)
                self.skip(job, dom, "skip_dup", f"same content as {other}", 200)
            elif old and old["status"] == "active" and old["content_hash"] == h:
                db.doc_touch(self.conn, doc_url)
                db.finish(self.conn, job["id"], "done", 200)
                self.ev("unchanged", d, doc_url)
            else:
                lang = detect(ex["title"] + " " + ex["description"] + " " + ex["body"], ex["lang_attr"])
                try:
                    db.doc_upsert(self.conn, dict(url=doc_url, canonical=canon, domain=host_of(doc_url), title=ex["title"],
                                                  description=ex["description"] or None, headings=ex["headings"] or None,
                                                  body=ex["body"], language=lang, vertical=dom["vertical"],
                                                  official=self.official.get(i, False), published=ex["published"], hash=h))
                except Exception as e:
                    if getattr(e, "sqlstate", None) == "23505":      # lost a race on content_hash: treat as duplicate
                        return self.skip(job, dom, "skip_dup", "same content (concurrent)", 200)
                    raise
                db.finish(self.conn, job["id"], "done", 200)
                self.ev("indexed", d, doc_url, f"lang={lang}")
        db.domain_error(self.conn, i, reset=True)
        if job["depth"] < config.MAX_DEPTH and ex["links"]:
            seen, out = set(), []
            for href, nofollow in ex["links"]:
                n = None if nofollow else normalize(href, base)
                if n and n not in seen and host_allowed(host_of(n), d) and crawlable_path(n) and not self.blocked_fast(n):
                    seen.add(n)
                    out.append(n)
            db.enqueue(self.conn, dom, out, job["depth"] + 1)

    def blocked_fast(self, url):
        h = host_of(url)
        return url in self.block_urls or any(host_allowed(h, b) for b in self.block_hosts)
