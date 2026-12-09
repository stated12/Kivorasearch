-- KivoraHQ.org (search) database, part 1 of 2: core and identity. Run the parts in order. Safe to re-run.
-- Use a NEW Supabase project for this site. Do not run this in the kivorahq.com or kivorahq.online projects.
create extension if not exists pgcrypto;
create table if not exists ks_rate_limits (key text primary key, window_start timestamptz not null default now(), hits int not null default 0);
create or replace function ks_rate_hit(p_key text, p_window int, p_max int) returns boolean language plpgsql security definer set search_path = public as $$
declare r ks_rate_limits;
begin
  insert into ks_rate_limits(key) values (p_key) on conflict (key) do nothing;
  select * into r from ks_rate_limits where key = p_key for update;
  if r.window_start < now() - make_interval(secs => p_window) then update ks_rate_limits set window_start = now(), hits = 1 where key = p_key; return true; end if;
  if r.hits >= p_max then return false; end if;
  update ks_rate_limits set hits = hits + 1 where key = p_key; return true;
end $$;
create table if not exists ks_settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
create table if not exists ks_audit_logs (id bigserial primary key, actor_id uuid, action text not null, target text, detail jsonb, created_at timestamptz not null default now());
create index if not exists ks_audit_created on ks_audit_logs(created_at desc);
create table if not exists ks_profiles (id uuid primary key, email text, full_name text, phone text, country text, email_optout boolean not null default false, suspended boolean not null default false, created_at timestamptz not null default now());
create table if not exists ks_user_roles (user_id uuid not null, role text not null check (role in ('super_admin','ops_admin','finance_admin','content_editor','support_agent','moderator')), granted_by uuid, created_at timestamptz not null default now(), primary key (user_id, role));
create table if not exists ks_notifications (id bigserial primary key, user_id uuid not null, title text not null, body text, href text, read_at timestamptz, created_at timestamptz not null default now());
create index if not exists ks_notif_user on ks_notifications(user_id, created_at desc);
create table if not exists ks_email_log (id bigserial primary key, user_id uuid, kind text, ok boolean, detail text, created_at timestamptz not null default now());
create index if not exists ks_email_log_c on ks_email_log(created_at desc);

create or replace function ks_has_role(p_user uuid, p_roles text[]) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from ks_user_roles where user_id = p_user and (role = any(p_roles) or role = 'super_admin')) $$;

alter table ks_rate_limits enable row level security; alter table ks_settings enable row level security; alter table ks_audit_logs enable row level security; alter table ks_profiles enable row level security; alter table ks_user_roles enable row level security; alter table ks_notifications enable row level security; alter table ks_email_log enable row level security;
grant usage on schema public to service_role; grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role; grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role; alter default privileges in schema public grant all on sequences to service_role; alter default privileges in schema public grant execute on functions to service_role;
notify pgrst, 'reload schema';
