"""HTML extraction with the stdlib parser only (untrusted input; output is plain text)."""
import json
import re
from datetime import datetime, timezone, timedelta
from html.parser import HTMLParser

SKIP = {"script", "style", "noscript", "template", "svg", "nav", "footer", "header", "aside", "form", "iframe", "select", "button"}
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"}
BLOCK = {"p", "div", "li", "br", "tr", "section", "article", "h1", "h2", "h3", "h4", "h5", "h6", "table", "ul", "ol", "main", "blockquote"}
_ws = re.compile(r"\s+")
_ld_date = re.compile(r'"datePublished"\s*:\s*"([^"]+)"')
_paywall = re.compile(r'"isAccessibleForFree"\s*:\s*"?false', re.I)


def clean(s, n=None):
    s = _ws.sub(" ", s or "").strip()
    return s[:n] if n else s


class _P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title, self.in_title = "", False
        self.meta, self.links, self.times = {}, [], []
        self.canonical = self.base = self.lang = None
        self.body, self.headings = [], []
        self.skip = 0
        self.head_tag = None
        self.head_buf = []
        self.in_ld, self.ld = False, []
        self.nofollow_page = False

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or "") for k, v in attrs}
        if tag == "html" and a.get("lang"):
            self.lang = a["lang"]
        if tag == "title":
            self.in_title = True
        elif tag == "meta":
            key = (a.get("name") or a.get("property") or a.get("itemprop") or "").lower()
            if key and "content" in a:
                self.meta.setdefault(key, a["content"])
        elif tag == "link":
            if "canonical" in a.get("rel", "").lower().split() and a.get("href"):
                self.canonical = self.canonical or a["href"]
        elif tag == "base" and a.get("href"):
            self.base = self.base or a["href"]
        elif tag == "a" and a.get("href"):
            self.links.append((a["href"], "nofollow" in a.get("rel", "").lower().split()))
        elif tag == "time" and a.get("datetime"):
            self.times.append(a["datetime"])
        if tag == "script" and "ld+json" in a.get("type", "").lower():
            self.in_ld = True
        if tag in SKIP and tag not in VOID:
            self.skip += 1
        if tag in ("h1", "h2", "h3") and not self.skip:
            self.head_tag, self.head_buf = tag, []
        if tag in BLOCK and not self.skip:
            self.body.append(" ")

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False
        if tag == "script":
            self.in_ld = False
        if tag in SKIP and tag not in VOID and self.skip:
            self.skip -= 1
        if tag == self.head_tag:
            t = clean("".join(self.head_buf))
            if t:
                self.headings.append(t)
            self.head_tag = None
        if tag in BLOCK and not self.skip:
            self.body.append(" ")

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.in_ld:
            self.ld.append(data)
        if self.skip:
            return
        if self.head_tag:
            self.head_buf.append(data)
        self.body.append(data)


def parse_date(s):
    s = (s or "").strip()
    if not s:
        return None
    try:
        d = datetime.fromisoformat(s.replace("Z", "+00:00"))
    except ValueError:
        try:
            d = datetime.strptime(s[:10], "%Y-%m-%d")
        except ValueError:
            return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=timezone.utc)
    if d.year < 1990 or d > datetime.now(timezone.utc) + timedelta(days=1):
        return None
    return d


def robots_directives(value):
    v = (value or "").lower()
    return {x.strip() for x in re.split(r"[,\s]+", v) if x.strip()}


def header_directives(x_robots):
    """X-Robots-Tag may be 'noindex', or 'kivorabot: noindex, nofollow', or 'otherbot: noindex' (ignored)."""
    out = set()
    for raw in (x_robots or "").split("\n"):
        raw = raw.strip().lower()
        m = re.match(r"^([a-z0-9_\-]+)\s*:\s*(.*)$", raw)
        if m and m.group(1) not in ("unavailable_after", "max-snippet", "max-image-preview", "max-video-preview"):
            if m.group(1) in ("kivorabot", "*", "all"):
                out |= robots_directives(m.group(2))
            continue
        out |= robots_directives(raw)
    return out


def extract(html, headers=None):
    p = _P()
    try:
        p.feed(html)
        p.close()
    except Exception:
        pass
    m = p.meta
    directives = set()
    for k in ("robots", "kivorabot"):
        if k in m:
            directives |= robots_directives(m[k])
    directives |= header_directives((headers or {}).get("X-Robots-Tag", ""))
    noindex = "noindex" in directives or "none" in directives
    nofollow = "nofollow" in directives or "none" in directives
    title = clean(p.title, 300) or clean(m.get("og:title", ""), 300) or clean(p.headings[0] if p.headings else "", 300)
    desc = clean(m.get("description") or m.get("og:description") or "", 500)
    ld = "".join(p.ld)
    date = None
    cands = [m.get("article:published_time"), m.get("og:article:published_time"), m.get("datepublished"),
             m.get("date"), m.get("dc.date"), m.get("pubdate")]
    mm = _ld_date.search(ld)
    if mm:
        cands.append(mm.group(1))
    cands += p.times[:1]
    for c in cands:
        date = parse_date(c)
        if date:
            break
    body = clean("".join(p.body), 100000)
    return {
        "title": title, "description": desc, "headings": clean(" | ".join(p.headings), 2000), "body": body,
        "canonical": p.canonical, "base": p.base, "lang_attr": p.lang, "published": date,
        "noindex": noindex, "nofollow": nofollow, "links": [] if nofollow else p.links,
        "paywalled": bool(_paywall.search(ld)),
    }
