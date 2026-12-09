# KivoraBot crawler policy

Kivora Search builds a small, India-first index from sites that are on our allowlist. This page explains what KivoraBot does and how to control it.

## Identification
User agent: `KivoraBot/1.0 (+https://kivorahq.org/crawler)`. Requests come from our crawler host only; no other agent name is used.

## What we crawl
* Only domains an administrator has explicitly set to `active`. We do not crawl the open web and we do not follow links off an allowlisted domain (its subdomains are included).
* Public pages served as HTML to anonymous visitors. We never log in, submit forms, solve or bypass CAPTCHAs, or get around paywalls or access restrictions (401/402/403 responses and pages that declare paywalled content are skipped).
* At most `max_pages` pages per domain per run, with a delay of at least 1 second between requests (the larger of the domain setting, 1 s and any robots.txt `Crawl-delay`, up to 300 s). One request at a time per domain.

## Your controls
* **robots.txt**: we fetch `/robots.txt` before crawling, cache it for 24 hours, and follow `Disallow`/`Allow` (longest match wins, `*` and `$` supported). A `KivoraBot` group takes precedence over `*`. If robots.txt cannot be fetched because of a server error we do not crawl until it can; if it does not exist (4xx) we treat everything as allowed.
* **noindex**: `<meta name="robots" content="noindex">`, `<meta name="kivorabot" ...>` or an `X-Robots-Tag: noindex` header keeps the page out of the index and expires an existing copy. `nofollow` stops link discovery from that page.
* **Canonical URLs**: we index the `rel=canonical` URL when it is on the same domain, strip fragments and tracking parameters (`utm_*`, `fbclid`, `gclid`, ...) and skip pages whose text duplicates an already indexed page.
* **Gone pages**: HTTP 404/410 marks the page expired so it stops appearing in results.
* **Removal or correction requests**: send one through the form on kivorahq.org. When staff accept a removal, the page (or, for a site root URL, every page of the site) is marked `removed`, disappears from search and is never recrawled. To stop crawling a whole domain, disallow KivoraBot in robots.txt or ask us to block the domain.

## What we store
URL, canonical URL, title, meta description, headings, extracted text (script, navigation and footer text are dropped), detected language, publication date when the page declares one, and a content hash. Crawled text is treated as untrusted and displayed as plain text with a link back to the source; we do not republish images. Operational logs (`ks_crawl_events`) are deleted after 60 days.

## Errors and retries
Network errors, 429 and 5xx responses are retried up to 4 times with exponential backoff (honouring `Retry-After`, capped at 6 hours). Persistent failures are recorded and the page is left alone until the next scheduled run.

## Contact
Use the contact link on kivorahq.org (page `/crawler`) for crawl questions, abuse reports or removal requests.
