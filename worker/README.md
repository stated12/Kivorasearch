# KivoraBot worker

Python crawler for the Kivora Search own index. It runs **outside Vercel** (Vercel functions are not for long crawls) and talks
straight to the Supabase Postgres database. It crawls only domains you have set to `active` in `ks_crawl_domains`
(admin panel), obeys robots.txt, and writes pages to `ks_web_documents`. Policy: `../docs/crawler-policy.md`.

## Environment

| Name | Required | Meaning |
|---|---|---|
| `DATABASE_URL` | yes | Postgres connection string (Supabase: Project settings > Database > connection string, use the pooler or direct URL). Keep it secret; set it only in the host's secret/env settings. |
| `CRAWL_TICK_SECONDS` | no (60) | Loop mode: pause between passes |
| `CRAWL_MAX_DEPTH` | no (3) | Link depth from the seed URLs |
| `CRAWL_PAGES_PER_RUN` | no (0) | Extra cap per domain per run (0 = only `max_pages`) |
| `CRAWL_MAX_ATTEMPTS` / `CRAWL_BACKOFF_BASE` | no (4 / 60) | Retries and first backoff in seconds (doubles each attempt, max 6 h) |

The worker needs a Postgres role that can read/write the `ks_` crawl tables (the Supabase `service_role`/`postgres` connection works).
Run `supabase/01_core.sql` and `02_index.sql` first. No other SQL is required.

## Run

```
pip install -r requirements.txt
export DATABASE_URL=...            # your host's secret setting
python main.py                     # scheduler loop (default)
python main.py --once              # one pass, then exit (cron friendly)
python main.py --once --domain example.org --force --max-seconds 600
```

`--force` ignores `schedule_hours` for the selected active domains. Stop with SIGTERM/Ctrl-C: the current page finishes, unfinished jobs stay queued.

## Cheap hosting

* Any small always-on container/VM (512 MB RAM is plenty; the worker is single-threaded and sleeps between requests):
  `docker build -t kivorabot worker/ && docker run -d --restart unless-stopped -e DATABASE_URL kivorabot`
  (pass the value from the host's secret store, not on a shared command line).
* Or a scheduled job (Railway/Render cron, GitHub Actions schedule, a VPS cron) running `python main.py --once --max-seconds 1500` every few hours.
  Pages are bounded by each domain's `max_pages` and `delay_ms`, so cost stays small and predictable.
* Run **one** worker per database for polite pacing (claims use `FOR UPDATE SKIP LOCKED`, so extra workers are safe but each paces itself, so the per-domain delay would be per worker).

## What it does

1. Applies accepted removal requests (`ks_removal_requests.status='accepted'`, kind `removal`): matching documents become `removed`, never recrawled or revived. A target that is a site root removes the whole host.
2. For active domains that are due (`last_crawl_at` older than `schedule_hours`), re-queues the seeds (or `https://domain/`) and previously found URLs.
3. Claims jobs (`FOR UPDATE SKIP LOCKED`), checks robots.txt (cached 24 h in `ks_crawl_domains.robots_txt`), waits `max(delay_ms, 1000 ms, Crawl-delay)`, fetches, extracts, indexes, and discovers same-domain links.
4. 404/410 expires the document; 429/5xx/timeouts retry with exponential backoff; `noindex`, paywall markers, CAPTCHA pages, 401/402/403 are skipped (never bypassed).
5. Everything notable goes to `ks_crawl_events` (pruned after 60 days by `ks_prune()`).

## Tests

```
pip install -r requirements-dev.txt
pytest -q            # uses TEST_DATABASE_URL (default: host=/tmp/pgs user=pgt dbname=ksv) and a local http.server; rows use *.test domains and are cleaned up
```
Tests take about 30 s because they honour the 1 s minimum delay. If `psycopg` is not installed, `tests/_pgshim` (a tiny libpq stand-in) is used automatically; do not ship it.
