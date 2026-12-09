# KivoraHQ.org Search: setup
1. Create a NEW Supabase project. SQL editor: run supabase/01_core.sql, then 02_index.sql. Auth -> URL config: set Site URL to https://kivorahq.org and add /auth/callback to redirect URLs.
2. GitHub: new repo, upload kivora-search-v1.zip at the root (the unpack action extracts it).
3. Vercel: new project from that repo. Add env vars from .env.example (at least the first five). Add domain kivorahq.org.
4. Register on the site with OWNER_EMAIL, confirm email, open /admin.
5. Admin -> Providers: add BRAVE_SEARCH_API_KEY in Vercel, redeploy, set caps, enable Brave, press Test. Until then only Kivora's own index is searched.
6. Crawler: see worker/README.md. Deploy on a small always-on host with DATABASE_URL (Supabase connection string). Add domains in Admin -> Crawler.
7. Before launch: lawyer review of legal pages, fill grievance env vars, keep ADMIN_MFA on.
## Rollback
Vercel -> Deployments -> previous deployment -> Promote. SQL files are additive; to stop web search set the kill switch in Admin -> Providers.
