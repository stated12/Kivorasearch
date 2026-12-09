-- KivoraHQ.org (search) database, part 2 of 2: Indian index, businesses, crawler queue, provider usage and budgets. Safe to re-run.
create extension if not exists pgcrypto;
create table if not exists ks_businesses (
  id uuid primary key default gen_random_uuid(), slug text not null unique, name text not null check (length(name) between 2 and 140),
  category text not null default 'other', description text, address text, city text, district text, state text, pincode text check (pincode is null or pincode ~ '^[0-9]{6}$'),
  phone text, email_public text, website text check (website is null or website ~* '^https?://'), languages text[] not null default '{}',
  status text not null default 'unclaimed' check (status in ('unclaimed','pending','claimed','verified','suspended')),
  owner_id uuid, verification_note text, source_label text not null default 'Submitted to Kivora', source_url text, media_rights boolean not null default false,
  created_by uuid, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  fts tsvector generated always as (setweight(to_tsvector('simple', coalesce(name,'')), 'A') || setweight(to_tsvector('simple', coalesce(category,'') || ' ' || coalesce(city,'') || ' ' || coalesce(district,'') || ' ' || coalesce(state,'') || ' ' || coalesce(pincode,'')), 'B') || setweight(to_tsvector('simple', coalesce(description,'')), 'C')) stored);
create index if not exists ks_biz_fts on ks_businesses using gin (fts);
create index if not exists ks_biz_city on ks_businesses (lower(city), status);
create table if not exists ks_business_claims (id uuid primary key default gen_random_uuid(), business_id uuid not null references ks_businesses(id) on delete cascade, user_id uuid not null, evidence text not null, status text not null default 'pending' check (status in ('pending','approved','rejected')), decision_note text, decided_by uuid, decided_at timestamptz, created_at timestamptz not null default now());
create unique index if not exists ks_claim_one_open on ks_business_claims (business_id, user_id) where status = 'pending';
create table if not exists ks_business_edits (id bigserial primary key, business_id uuid not null references ks_businesses(id) on delete cascade, actor_id uuid, change jsonb not null, created_at timestamptz not null default now());
create table if not exists ks_web_documents (
  id uuid primary key default gen_random_uuid(), url text not null unique, canonical_url text, domain text not null, title text not null, description text, headings text, body_text text,
  language text, vertical text not null default 'other' check (vertical in ('government','education','agriculture','health','jobs','travel','news','business','other')),
  source_kind text not null default 'crawl' check (source_kind in ('crawl','curated')), official boolean not null default false, published_at timestamptz,
  crawled_at timestamptz not null default now(), content_hash text, status text not null default 'active' check (status in ('active','expired','removed')), created_by uuid,
  fts tsvector generated always as (setweight(to_tsvector('simple', coalesce(title,'')), 'A') || setweight(to_tsvector('simple', coalesce(description,'') || ' ' || coalesce(headings,'')), 'B') || setweight(to_tsvector('simple', left(coalesce(body_text,''), 20000)), 'C')) stored);
create index if not exists ks_doc_fts on ks_web_documents using gin (fts);
create index if not exists ks_doc_domain on ks_web_documents (domain, status);
create unique index if not exists ks_doc_hash on ks_web_documents (content_hash) where content_hash is not null and status = 'active';
create table if not exists ks_trusted_sources (domain text primary key, label text not null, vertical text not null default 'other', official boolean not null default false, active boolean not null default true, last_reviewed date, notes text, created_at timestamptz not null default now());
create table if not exists ks_crawl_domains (
  id uuid primary key default gen_random_uuid(), domain text not null unique check (domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'), seed_urls text[] not null default '{}', vertical text not null default 'other',
  max_pages int not null default 200 check (max_pages between 1 and 50000), delay_ms int not null default 3000 check (delay_ms >= 1000), status text not null default 'paused' check (status in ('active','paused','blocked')),
  schedule_hours int not null default 168 check (schedule_hours >= 1), robots_txt text, robots_fetched_at timestamptz, error_count int not null default 0, pages_indexed int not null default 0, last_crawl_at timestamptz, note text, created_at timestamptz not null default now());
create table if not exists ks_crawl_jobs (id bigserial primary key, domain_id uuid not null references ks_crawl_domains(id) on delete cascade, url text not null, depth int not null default 0, status text not null default 'queued' check (status in ('queued','running','done','failed','skipped')), attempts int not null default 0, scheduled_at timestamptz not null default now(), started_at timestamptz, finished_at timestamptz, http_status int, error text, unique (domain_id, url));
create index if not exists ks_job_q on ks_crawl_jobs (status, scheduled_at);
create table if not exists ks_crawl_events (id bigserial primary key, domain text, url text, kind text not null, detail text, created_at timestamptz not null default now());
create index if not exists ks_crawl_ev on ks_crawl_events (created_at desc);
create table if not exists ks_removal_requests (id uuid primary key default gen_random_uuid(), target_url text not null, requester_name text, requester_email text not null, reason text not null, kind text not null default 'removal' check (kind in ('removal','correction')), status text not null default 'open' check (status in ('open','accepted','rejected')), handled_by uuid, handled_at timestamptz, note text, created_at timestamptz not null default now());
create table if not exists ks_search_events (id bigserial primary key, q text not null, lang text, intent text, vertical text, own_n int not null default 0, web_n int not null default 0, provider text, latency_ms int, outcome text not null default 'ok', created_at timestamptz not null default now());
create index if not exists ks_se_created on ks_search_events (created_at desc);
create table if not exists ks_provider_usage (day date not null, provider text not null, requests int not null default 0, failures int not null default 0, cost_micro bigint not null default 0, latency_ms_total bigint not null default 0, primary key (day, provider));
create table if not exists ks_budget_alerts (period text not null, provider text not null, threshold int not null, fired_at timestamptz not null default now(), primary key (period, provider, threshold));
create table if not exists ks_saved_searches (id uuid primary key default gen_random_uuid(), user_id uuid not null, q text not null, created_at timestamptz not null default now(), unique (user_id, q));
create table if not exists ks_bookmarks (id uuid primary key default gen_random_uuid(), user_id uuid not null, url text not null, title text not null, created_at timestamptz not null default now(), unique (user_id, url));
create table if not exists ks_security_events (id bigserial primary key, kind text not null, detail text, created_at timestamptz not null default now());
-- Own-index search: businesses and documents together. 'simple' text config keeps every script (Devanagari, Gujarati, Tamil...) searchable.
create or replace function ks_search_own(p_q text, p_vertical text default null, p_city text default null, p_limit int default 10, p_offset int default 0)
returns table (kind text, id uuid, title text, url text, domain text, snippet text, vertical text, source_label text, official boolean, status text, published_at timestamptz, rank real, total bigint)
language plpgsql stable security definer set search_path = public as $$
declare tq tsquery := websearch_to_tsquery('simple', p_q); lq text := '%' || lower(replace(replace(p_q, '%', ''), '_', '')) || '%';
begin
  return query
  with hits as (
    select 'business'::text k, b.id, b.name t, '/b/' || b.slug u, null::text d, left(coalesce(b.description, concat_ws(', ', b.city, b.state)), 300) s, 'business'::text v, b.source_label sl, (b.status = 'verified') o, b.status st, null::timestamptz pa,
           (ts_rank(b.fts, tq) + case when lower(b.name) like lq then 0.5 else 0 end)::real r
      from ks_businesses b where b.status <> 'suspended' and (b.fts @@ tq or lower(b.name) like lq)
       and (p_vertical is null or p_vertical = 'business') and (p_city is null or lower(b.city) = lower(p_city))
    union all
    select 'document', w.id, w.title, w.url, w.domain, left(coalesce(nullif(w.description, ''), w.body_text, ''), 300), w.vertical, case when w.source_kind = 'curated' then 'Curated by Kivora' else 'Kivora index' end, w.official, w.status, w.published_at,
           (ts_rank(w.fts, tq) + case when w.official then 0.15 else 0 end + case when lower(w.title) like lq then 0.3 else 0 end)::real
      from ks_web_documents w where w.status = 'active' and (w.fts @@ tq or lower(w.title) like lq) and (p_vertical is null or w.vertical = p_vertical) and p_city is null)
  select h.k, h.id, h.t, h.u, h.d, h.s, h.v, h.sl, h.o, h.st, h.pa, h.r, count(*) over () from hits h order by h.r desc, h.t limit greatest(least(p_limit, 50), 1) offset greatest(p_offset, 0);
end $$;
-- Budget gate: reserves one paid call atomically, or says why not. Settings 'search_providers' = {"brave": {"enabled": true, "cost_micro": 5000, "daily_micro": 1000000, "monthly_micro": 20000000}}; setting 'search_kill' = {"on": false}.
create or replace function ks_provider_reserve(p_provider text) returns jsonb language plpgsql security definer set search_path = public as $$
declare cfg jsonb; kill jsonb; cost bigint; dcap bigint; mcap bigint; dspent bigint; mspent bigint;
begin
  select value into kill from ks_settings where key = 'search_kill'; if coalesce((kill ->> 'on')::boolean, false) then return jsonb_build_object('ok', false, 'reason', 'kill_switch'); end if;
  select value -> p_provider into cfg from ks_settings where key = 'search_providers';
  if cfg is null or not coalesce((cfg ->> 'enabled')::boolean, false) then return jsonb_build_object('ok', false, 'reason', 'disabled'); end if;
  cost := coalesce((cfg ->> 'cost_micro')::bigint, 0); dcap := coalesce((cfg ->> 'daily_micro')::bigint, 0); mcap := coalesce((cfg ->> 'monthly_micro')::bigint, 0);
  if dcap <= 0 or mcap <= 0 then return jsonb_build_object('ok', false, 'reason', 'no_budget_set'); end if;
  perform pg_advisory_xact_lock(hashtext('ks_reserve_' || p_provider));
  select coalesce(sum(cost_micro), 0) into dspent from ks_provider_usage where provider = p_provider and day = (now() at time zone 'Asia/Kolkata')::date;
  select coalesce(sum(cost_micro), 0) into mspent from ks_provider_usage where provider = p_provider and day >= date_trunc('month', now() at time zone 'Asia/Kolkata')::date;
  if dspent + cost > dcap then return jsonb_build_object('ok', false, 'reason', 'daily_cap', 'spent', dspent, 'cap', dcap); end if;
  if mspent + cost > mcap then return jsonb_build_object('ok', false, 'reason', 'monthly_cap', 'spent', mspent, 'cap', mcap); end if;
  insert into ks_provider_usage (day, provider, requests, cost_micro) values ((now() at time zone 'Asia/Kolkata')::date, p_provider, 1, cost)
    on conflict (day, provider) do update set requests = ks_provider_usage.requests + 1, cost_micro = ks_provider_usage.cost_micro + cost;
  return jsonb_build_object('ok', true, 'daily_spent', dspent + cost, 'daily_cap', dcap, 'monthly_spent', mspent + cost, 'monthly_cap', mcap);
end $$;
create or replace function ks_provider_result(p_provider text, p_ok boolean, p_latency int) returns void language sql security definer set search_path = public as $$
  update ks_provider_usage set failures = failures + (case when p_ok then 0 else 1 end), latency_ms_total = latency_ms_total + coalesce(p_latency, 0) where provider = p_provider and day = (now() at time zone 'Asia/Kolkata')::date $$;
create or replace function ks_prune() returns void language sql security definer set search_path = public as $$
  delete from ks_search_events where created_at < now() - make_interval(days => coalesce((select (value ->> 'days')::int from ks_settings where key = 'search_retention'), 90));
  delete from ks_crawl_events where created_at < now() - interval '60 days'; $$;
insert into ks_settings (key, value) values ('search_providers', '{"brave": {"enabled": false, "cost_micro": 5000, "daily_micro": 0, "monthly_micro": 0}, "tavily": {"enabled": false, "cost_micro": 8000, "daily_micro": 0, "monthly_micro": 0}, "exa": {"enabled": false, "cost_micro": 4000, "daily_micro": 0, "monthly_micro": 0}}'), ('search_kill', '{"on": false}'), ('search_retention', '{"days": 90}'), ('search_primary', '{"provider": "brave"}'), ('ai', '{"enabled": false}') on conflict (key) do nothing;
do $$ declare t text; begin foreach t in array array['ks_businesses','ks_business_claims','ks_business_edits','ks_web_documents','ks_trusted_sources','ks_crawl_domains','ks_crawl_jobs','ks_crawl_events','ks_removal_requests','ks_search_events','ks_provider_usage','ks_budget_alerts','ks_saved_searches','ks_bookmarks','ks_security_events'] loop execute format('alter table %I enable row level security', t); end loop; end $$;
grant usage on schema public to service_role; grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role; grant execute on all functions in schema public to service_role;
notify pgrst, 'reload schema';
