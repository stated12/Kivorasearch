# Search provider evaluation (retrieved 2026-12-07; re-check before launch)
| Provider | Price | Free tier | Notes |
|---|---|---|---|
| Brave Search API | $5 per 1,000 requests, 50 req/s | $5 credit per month | Pricing page does not state caching/storage rights or attribution. Read the Terms before storing results. |
| Tavily | 1 credit basic, 2 advanced; $0.008 per credit | 1,000 credits per month | No offset pagination. |
| Exa | $4 per 1,000 (instant) to $12-15 (deep) | $10 credit per month (Starter) | Neural search; highlights returned. |
Status: adapters in lib/search/providers.ts are written from public API docs and are NOT tested live. A provider counts as live only after a key is set and the admin Test button succeeds, then one real search works in production.
Default: Brave primary. Every call passes the budget gate (kill switch, daily/monthly caps); at cap the site falls back to Kivora's own index.
Rough cost: 10,000 searches/month on Brave = about $50. Set caps in Admin -> Providers.
