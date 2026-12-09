import os

USER_AGENT = "KivoraBot/1.0 (+https://kivorahq.org/crawler)"
ROBOT_TOKEN = "kivorabot"            # product token matched against robots.txt groups
MIN_DELAY_MS = 1000                  # hard floor, same as the DB check on ks_crawl_domains.delay_ms
MAX_CRAWL_DELAY_S = 300              # a robots.txt Crawl-delay above this is honoured only up to this value
MAX_BYTES = 2_000_000                # per page body cap
CONNECT_TIMEOUT = 10
READ_TIMEOUT = 20
MAX_REDIRECTS = 5
ROBOTS_TTL_S = 24 * 3600
ROBOTS_ERROR_TTL_S = 900             # 5xx / network error on robots.txt => treat as disallow-all for 15 min
STALE_RUNNING_MIN = 15               # running jobs older than this are re-queued (worker crashed)


def _int(name, default):
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        return default


MAX_ATTEMPTS = _int("CRAWL_MAX_ATTEMPTS", 4)
BACKOFF_BASE_S = _int("CRAWL_BACKOFF_BASE", 60)     # retry delay = base * 2**(attempt-1), capped at 6h
MAX_DEPTH = _int("CRAWL_MAX_DEPTH", 3)
PAGES_PER_RUN = _int("CRAWL_PAGES_PER_RUN", 0)      # 0 = use only ks_crawl_domains.max_pages
TICK_SECONDS = _int("CRAWL_TICK_SECONDS", 60)
