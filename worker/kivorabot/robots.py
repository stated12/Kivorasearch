"""Small robots.txt parser (RFC 9309 semantics: longest match wins, Allow wins ties, * and $ wildcards)."""
import re
from urllib.parse import urlsplit
from .config import ROBOT_TOKEN


class Robots:
    def __init__(self, text="", mode="parse"):
        self.mode = mode            # parse | allow_all | disallow_all
        self.rules = []             # (is_allow, regex, length)
        self.delay = None
        if mode == "parse":
            self._parse(text or "")

    @classmethod
    def allow_all(cls):
        return cls("", "allow_all")

    @classmethod
    def disallow_all(cls):
        return cls("", "disallow_all")

    def _parse(self, text):
        groups, cur, last_was_agent = [], None, False
        for raw in text.splitlines():
            line = raw.split("#", 1)[0].strip()
            if ":" not in line:
                continue
            k, v = (s.strip() for s in line.split(":", 1))
            k = k.lower()
            if k == "user-agent":
                if not last_was_agent or cur is None:
                    cur = {"agents": [], "rules": [], "delay": None}
                    groups.append(cur)
                cur["agents"].append(v.lower())
                last_was_agent = True
                continue
            last_was_agent = False
            if cur is None:
                continue
            if k in ("allow", "disallow"):
                if v:
                    cur["rules"].append((k == "allow", v))
            elif k == "crawl-delay":
                try:
                    cur["delay"] = float(v)
                except ValueError:
                    pass
        specific = [g for g in groups if any(a != "*" and ROBOT_TOKEN.startswith(a) for a in g["agents"])]
        chosen = specific or [g for g in groups if "*" in g["agents"]]
        for g in chosen:
            for allow, pat in g["rules"]:
                self.rules.append((allow, _compile(pat), len(pat)))
            if g["delay"] is not None:
                self.delay = g["delay"] if self.delay is None else max(self.delay, g["delay"])

    def allowed(self, url):
        if self.mode == "allow_all":
            return True
        if self.mode == "disallow_all":
            return False
        p = urlsplit(url)
        target = (p.path or "/") + (("?" + p.query) if p.query else "")
        best = None
        for allow, rx, ln in self.rules:
            if rx.match(target):
                if best is None or ln > best[1] or (ln == best[1] and allow):
                    best = (allow, ln)
        return True if best is None else best[0]

    def crawl_delay(self):
        return self.delay


def _compile(pat):
    end = pat.endswith("$")
    if end:
        pat = pat[:-1]
    rx = ".*".join(re.escape(part) for part in pat.split("*"))
    return re.compile(rx + ("$" if end else ""))
