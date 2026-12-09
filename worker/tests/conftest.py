import os
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit, urlunsplit

import pytest
import requests
import requests.adapters

HERE = os.path.dirname(__file__)
sys.path.insert(0, os.path.dirname(HERE))
try:
    import psycopg  # noqa: F401
except ImportError:      # sandbox without PyPI access: fall back to the libpq/ctypes test shim
    sys.path.insert(0, os.path.join(HERE, "_pgshim"))
    import psycopg  # noqa: F401

from kivorabot import db  # noqa: E402

DSN = os.environ.get("TEST_DATABASE_URL", "host=/tmp/pgs user=pgt dbname=ksv")


class Site:
    """Tiny local web server. routes: {(host, path_with_query): (status, headers, body) | callable(hit_no) -> tuple}."""

    def __init__(self):
        self.routes, self.hits, self.counts = {}, [], {}
        site = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def do_GET(self):
                host = (self.headers.get("Host") or "").split(":")[0]
                key = (host, self.path)
                site.hits.append((host, self.path, time.monotonic(), self.headers.get("User-Agent")))
                site.counts[key] = site.counts.get(key, 0) + 1
                r = site.routes.get(key)
                if callable(r):
                    r = r(site.counts[key])
                status, headers, body = r or (404, {}, "not found")
                data = body.encode() if isinstance(body, str) else body
                self.send_response(status)
                headers = {"Content-Type": "text/html; charset=utf-8", **headers}
                for k, v in headers.items():
                    self.send_header(k, v)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), H)
        self.port = self.srv.server_address[1]
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def paths(self, host=None):
        return [p for h, p, _, _ in self.hits if host is None or h == host]

    def session(self):
        port = self.port

        class A(requests.adapters.HTTPAdapter):
            def send(self, request, **kw):
                p = urlsplit(request.url)
                request.headers["Host"] = p.netloc
                request.url = urlunsplit(("http", f"127.0.0.1:{port}", p.path, p.query, ""))
                return super().send(request, **kw)

        s = requests.Session()
        s.trust_env = False
        s.mount("http://", A())
        return s


def page(title, body, head="", lang="en"):
    return (f'<!doctype html><html lang="{lang}"><head><title>{title}</title>{head}</head><body>'
            f'<nav><a href="#menu">menu text that must not be indexed</a></nav><main>{body}</main>'
            f'<footer>footer text must not be indexed</footer></body></html>')


LONG = " ".join(["Kivora crawler test paragraph with enough readable words to be indexed properly by the worker."] * 3)


@pytest.fixture(scope="session")
def site():
    return Site()


@pytest.fixture()
def conn():
    c = db.connect(DSN)
    clean(c)
    yield c
    clean(c)
    c.close()


def clean(c):
    c.execute("delete from ks_crawl_events where domain like '%.test'")
    c.execute("delete from ks_web_documents where domain like '%.test'")
    c.execute("delete from ks_crawl_domains where domain like '%.test'")
    c.execute("delete from ks_trusted_sources where domain like '%.test'")
    c.execute("delete from ks_removal_requests where target_url like 'http://%.test/%'")


def add_domain(c, domain, status="active", seeds=None, max_pages=50, delay_ms=1000, vertical="other"):
    r = c.execute("insert into ks_crawl_domains (domain, seed_urls, vertical, max_pages, delay_ms, status) values (%s,%s,%s,%s,%s,%s) returning id",
                  (domain, seeds if seeds is not None else [f"http://{domain}/"], vertical, max_pages, delay_ms, status)).fetchone()
    return str(r["id"])
