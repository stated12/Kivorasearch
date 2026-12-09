"""URL canonicalisation and allowlist helpers."""
import re
from urllib.parse import urlsplit, urlunsplit, urljoin, parse_qsl, urlencode

TRACKING_PARAMS = {
    "fbclid", "gclid", "gclsrc", "dclid", "msclkid", "yclid", "mc_cid", "mc_eid", "igshid", "ref", "ref_src",
    "ref_url", "_ga", "_gl", "phpsessid", "jsessionid", "sessionid", "sid", "spm", "cmpid", "wt_mc", "s_cid",
}
SKIP_EXT = {
    "jpg", "jpeg", "png", "gif", "webp", "svg", "ico", "bmp", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx",
    "zip", "rar", "gz", "tar", "7z", "mp3", "mp4", "avi", "mov", "wmv", "mkv", "wav", "css", "js", "json", "xml",
    "rss", "atom", "woff", "woff2", "ttf", "eot", "apk", "exe", "dmg", "iso",
}


def normalize(url, base=None):
    """Return a canonical absolute http(s) URL or None."""
    if not url:
        return None
    url = url.strip()
    try:
        if base:
            url = urljoin(base, url)
        p = urlsplit(url)
    except ValueError:
        return None
    if p.scheme.lower() not in ("http", "https") or not p.hostname or p.username or p.password:
        return None
    scheme = p.scheme.lower()
    host = p.hostname.lower().rstrip(".")
    try:
        host = host.encode("idna").decode("ascii")
    except UnicodeError:
        return None
    try:
        port = p.port
    except ValueError:
        return None
    netloc = host if port in (None, 80 if scheme == "http" else 443) else f"{host}:{port}"
    path = re.sub(r";jsessionid=[^/?#]*", "", p.path, flags=re.I) or "/"
    path = re.sub(r"/{2,}", "/", path)
    q = [(k, v) for k, v in parse_qsl(p.query, keep_blank_values=True)
         if not k.lower().startswith("utm_") and k.lower() not in TRACKING_PARAMS]
    q.sort()
    return urlunsplit((scheme, netloc, path, urlencode(q), ""))   # fragment dropped


def host_of(url):
    return (urlsplit(url).hostname or "").lower()


def host_allowed(host, domain):
    host, domain = (host or "").lower(), (domain or "").lower()
    return bool(domain) and (host == domain or host.endswith("." + domain))


def crawlable_path(url):
    ext = urlsplit(url).path.rsplit(".", 1)
    return not (len(ext) == 2 and "/" not in ext[1] and ext[1].lower() in SKIP_EXT)


def is_site_root(url):
    p = urlsplit(url)
    return p.path in ("", "/") and not p.query
