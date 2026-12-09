"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStaff, audit } from "@/lib/session";
import { allow } from "@/lib/ratelimit";
import { clean, cleanLong, num } from "@/lib/format";
import { notify } from "@/lib/notify";
import { PROVIDERS, testProvider } from "@/lib/search/router";

const OPS = ["ops_admin"], MOD = ["ops_admin", "moderator", "content_editor"];
const UUID = /^[0-9a-f-]{36}$/i, DOMAIN = /^[a-z0-9.-]+\.[a-z]{2,}$/;
function go(path: string, k: string, v: string): never { const [base, hash] = path.split("#"); redirect(`${base}${base.includes("?") ? "&" : "?"}${k}=${encodeURIComponent(v)}${hash ? "#" + hash : ""}`); }
const fail = (path: string, e: string): never => go(path, "e", e);
const done = (path: string, ok = "1"): never => go(path, "ok", ok);
const id36 = (fd: FormData, k: string, back: string) => { const v = clean(fd.get(k), 40); if (!UUID.test(v)) fail(back, "bad_id"); return v; };
async function setting(key: string, value: any) { const { error } = await db().from("settings").upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" }); return !error; }
async function getSetting(key: string) { const { data } = await db().from("settings").select("value").eq("key", key).maybeSingle(); return data?.value || {}; }

// ---------- providers ----------
export async function providerSave(fd: FormData) {
  const B = "/admin/providers", p = await requireStaff(B, ...OPS), key = clean(fd.get("provider"), 20);
  if (!PROVIDERS.some((x) => x.key === key)) fail(B, "unknown"); if (!(await allow("admin_provider", 60, 3600, p.id))) fail(B, "rate");
  const cost = num(fd.get("cost_usd")), d = num(fd.get("daily_usd")), m = num(fd.get("monthly_usd"));
  if ([cost, d, m].some((x) => x === null || x < 0 || x > 100000)) fail(B, "num");
  const cur = await getSetting("search_providers"), enabled = clean(fd.get("enabled"), 3) === "on";
  const next = { ...cur, [key]: { enabled, cost_micro: Math.round(cost! * 1e6), daily_micro: Math.round(d! * 1e6), monthly_micro: Math.round(m! * 1e6) } };
  if (!(await setting("search_providers", next))) fail(B, "failed");
  await audit(p.id, "provider_saved", key, next[key]); done(B);
}
export async function killSet(fd: FormData) {
  const B = "/admin/providers", p = await requireStaff(B, ...OPS), on = clean(fd.get("on"), 1) === "1";
  if (!(await setting("search_kill", { on }))) fail(B, "failed"); await audit(p.id, on ? "search_kill_on" : "search_kill_off"); done(B, on ? "Kill switch ON: paid web search is stopped." : "Kill switch off.");
}
export async function primarySet(fd: FormData) {
  const B = "/admin/providers", p = await requireStaff(B, ...OPS), key = clean(fd.get("provider"), 20); if (!PROVIDERS.some((x) => x.key === key)) fail(B, "unknown");
  if (!(await setting("search_primary", { provider: key }))) fail(B, "failed"); await audit(p.id, "search_primary_set", key); done(B);
}
export async function providerTest(fd: FormData) {
  const B = "/admin/providers", p = await requireStaff(B, ...OPS), key = clean(fd.get("provider"), 20); if (!PROVIDERS.some((x) => x.key === key)) fail(B, "unknown");
  if (!(await allow("admin_ptest", 10, 3600, p.id))) fail(B, "rate");
  const r = await testProvider(key); await audit(p.id, "provider_tested", key, { ok: r.ok, ms: r.ms, error: r.error });
  if (r.ok) done(B + "#" + key, `${key}: live call worked in ${r.ms} ms (one request was counted against the budget).`);
  fail(B + "#" + key, "test:" + (r.error || "failed"));
}
export async function aiSave(fd: FormData) {
  const B = "/admin/ai", p = await requireStaff(B, ...OPS), enabled = clean(fd.get("enabled"), 3) === "on", daily = num(fd.get("daily_usd")), cur = await getSetting("ai");
  if (daily === null || daily < 0 || daily > 100000) fail(B, "num");
  if (!(await setting("ai", { ...cur, enabled, daily_micro: Math.round(daily! * 1e6) }))) fail(B, "failed"); await audit(p.id, "ai_settings_saved", undefined, { enabled, daily }); done(B);
}
export async function aiKill(fd: FormData) {
  const B = "/admin/ai", p = await requireStaff(B, ...OPS), cur = await getSetting("ai");
  if (!(await setting("ai", { ...cur, enabled: false }))) fail(B, "failed"); await audit(p.id, "ai_kill"); done(B, "AI is switched off.");
}
export async function retentionSave(fd: FormData) {
  const B = "/admin/quality", p = await requireStaff(B, ...OPS), d = num(fd.get("days")); if (d === null || d < 7 || d > 730) fail(B, "num");
  if (!(await setting("search_retention", { days: Math.round(d!) }))) fail(B, "failed"); await audit(p.id, "retention_saved", undefined, { days: d }); done(B);
}

// ---------- businesses ----------
export async function bizStatus(fd: FormData) {
  const B = "/admin/businesses", p = await requireStaff(B, ...MOD), id = id36(fd, "id", B), st = clean(fd.get("status"), 12), note = cleanLong(fd.get("note"), 500);
  if (!["unclaimed", "claimed", "verified", "suspended"].includes(st)) fail(B, "bad"); if (["verified", "suspended"].includes(st) && note.length < 5) fail(B, "note");
  if (!(await allow("admin_biz", 120, 3600, p.id))) fail(B, "rate");
  const { data: b } = await db().from("businesses").select("id,owner_id,name").eq("id", id).maybeSingle(); if (!b) fail(B, "bad_id");
  if (["claimed", "verified"].includes(st) && !b.owner_id && st === "claimed") fail(B, "bad");
  const { error } = await db().from("businesses").update({ status: st, verification_note: st === "verified" ? note : note || null, updated_at: new Date().toISOString() }).eq("id", id); if (error) fail(B, "failed");
  await audit(p.id, "business_" + st, id, { note }); done(B);
}
export async function claimDecide(fd: FormData) {
  const B = "/admin/businesses", p = await requireStaff(B, ...MOD), id = id36(fd, "id", B), approve = clean(fd.get("decision"), 8) === "approve", note = cleanLong(fd.get("note"), 500);
  if (!approve && note.length < 5) fail(B, "note"); if (!(await allow("admin_claim", 60, 3600, p.id))) fail(B, "rate");
  const { data: c } = await db().from("business_claims").select("id,business_id,user_id,status").eq("id", id).maybeSingle(); if (!c || c.status !== "pending") fail(B, "bad_id");
  const { error } = await db().from("business_claims").update({ status: approve ? "approved" : "rejected", decision_note: note || null, decided_by: p.id, decided_at: new Date().toISOString() }).eq("id", id).eq("status", "pending"); if (error) fail(B, "failed");
  if (approve) await db().from("businesses").update({ owner_id: c.user_id, status: "claimed", updated_at: new Date().toISOString() }).eq("id", c.business_id).neq("status", "verified");
  await audit(p.id, approve ? "claim_approved" : "claim_rejected", id, { business: c.business_id, note });
  await notify(c.user_id, { title: approve ? "Your business claim was approved" : "Your business claim was not approved", body: note || undefined, href: "/account", email: true }); done(B);
}

// ---------- trusted sources ----------
export async function sourceSave(fd: FormData) {
  const B = "/admin/sources", p = await requireStaff(B, "ops_admin", "content_editor"), domain = clean(fd.get("domain"), 100).toLowerCase(), label = clean(fd.get("label"), 120), v = clean(fd.get("vertical"), 20);
  if (!DOMAIN.test(domain)) fail(B, "domain"); if (label.length < 2) fail(B, "bad");
  if (!["government", "education", "agriculture", "health", "jobs", "travel", "news", "business", "other"].includes(v)) fail(B, "bad");
  const { error } = await db().from("trusted_sources").upsert({ domain, label, vertical: v, official: clean(fd.get("official"), 3) === "on", active: true, notes: clean(fd.get("notes"), 300) || null, last_reviewed: new Date().toISOString().slice(0, 10) }, { onConflict: "domain" }); if (error) fail(B, "failed");
  await audit(p.id, "source_saved", domain, { label, official: clean(fd.get("official"), 3) === "on" }); done(B);
}
export async function sourceToggle(fd: FormData) {
  const B = "/admin/sources", p = await requireStaff(B, "ops_admin", "content_editor"), domain = clean(fd.get("domain"), 100).toLowerCase(), on = clean(fd.get("on"), 1) === "1";
  if (!DOMAIN.test(domain)) fail(B, "domain"); const { error } = await db().from("trusted_sources").update({ active: on, last_reviewed: new Date().toISOString().slice(0, 10) }).eq("domain", domain); if (error) fail(B, "failed");
  await audit(p.id, on ? "source_activated" : "source_deactivated", domain); done(B);
}

// ---------- crawler ----------
export async function domainAdd(fd: FormData) {
  const B = "/admin/crawler", p = await requireStaff(B, ...OPS), domain = clean(fd.get("domain"), 100).toLowerCase(), v = clean(fd.get("vertical"), 20);
  if (!DOMAIN.test(domain)) fail(B, "domain"); if (!(await allow("admin_domain", 40, 3600, p.id))) fail(B, "rate");
  const seeds = cleanLong(fd.get("seeds"), 1500).split(/\s+/).filter(Boolean).slice(0, 20);
  for (const s of seeds) { try { const u = new URL(s); if (u.protocol !== "https:" || (u.hostname !== domain && !u.hostname.endsWith("." + domain))) fail(B, "seed"); } catch { fail(B, "seed"); } }
  const maxPages = Math.min(Math.max(Math.round(num(fd.get("max_pages")) || 200), 1), 50000), delay = Math.max(Math.round(num(fd.get("delay_ms")) || 3000), 1000);
  if (!["government", "education", "agriculture", "health", "jobs", "travel", "news", "business", "other"].includes(v)) fail(B, "bad");
  const { error } = await db().from("crawl_domains").insert({ domain, seed_urls: seeds, vertical: v, max_pages: maxPages, delay_ms: delay, status: "paused", note: clean(fd.get("note"), 200) || null });
  if (error) fail(B, error.code === "23505" ? "dup" : "failed"); await audit(p.id, "crawl_domain_added", domain, { seeds: seeds.length }); done(B, "Domain added in paused state. Activate it when you are ready.");
}
export async function domainStatus(fd: FormData) {
  const B = "/admin/crawler", p = await requireStaff(B, ...OPS), id = id36(fd, "id", B), st = clean(fd.get("status"), 8);
  if (!["active", "paused", "blocked"].includes(st)) fail(B, "bad"); const { data: d } = await db().from("crawl_domains").select("domain").eq("id", id).maybeSingle(); if (!d) fail(B, "bad_id");
  const { error } = await db().from("crawl_domains").update({ status: st }).eq("id", id); if (error) fail(B, "failed");
  if (st === "blocked") await db().from("crawl_jobs").update({ status: "skipped", error: "domain blocked" }).eq("domain_id", id).in("status", ["queued", "running"]);
  await audit(p.id, "crawl_domain_" + st, d.domain); done(B);
}
export async function seedEnqueue(fd: FormData) {
  const B = "/admin/crawler", p = await requireStaff(B, ...OPS), id = id36(fd, "id", B); if (!(await allow("admin_enqueue", 30, 3600, p.id))) fail(B, "rate");
  const { data: d } = await db().from("crawl_domains").select("id,domain,seed_urls,status").eq("id", id).maybeSingle(); if (!d) fail(B, "bad_id"); if (d.status === "blocked") fail(B, "blocked");
  const rows = (d.seed_urls || []).map((url: string) => ({ domain_id: id, url, depth: 0, status: "queued", attempts: 0, scheduled_at: new Date().toISOString(), error: null }));
  if (!rows.length) fail(B, "seed");
  const { error } = await db().from("crawl_jobs").upsert(rows, { onConflict: "domain_id,url" }); if (error) fail(B, "failed");
  await audit(p.id, "crawl_seed_enqueued", d.domain, { n: rows.length }); done(B, `${rows.length} seed URL(s) queued. The crawler worker picks them up only if the domain is active.`);
}

// ---------- removals ----------
export async function removalDecide(fd: FormData) {
  const B = "/admin/removals", p = await requireStaff(B, ...MOD), id = id36(fd, "id", B), accept = clean(fd.get("decision"), 8) === "accept", note = cleanLong(fd.get("note"), 500);
  if (note.length < 5) fail(B, "note"); const { data: r } = await db().from("removal_requests").select("id,target_url,kind,status").eq("id", id).maybeSingle(); if (!r || r.status !== "open") fail(B, "bad_id");
  const { error } = await db().from("removal_requests").update({ status: accept ? "accepted" : "rejected", handled_by: p.id, handled_at: new Date().toISOString(), note }).eq("id", id).eq("status", "open"); if (error) fail(B, "failed");
  let removed = 0; if (accept && r.kind === "removal") { const { data } = await db().from("web_documents").update({ status: "removed" }).eq("url", r.target_url).select("id"); removed = (data || []).length; }
  await audit(p.id, accept ? "removal_accepted" : "removal_rejected", id, { url: r.target_url, removed, note }); done(B, accept ? (r.kind === "removal" ? `Accepted. ${removed} indexed page(s) removed from search.` : "Accepted. Apply the correction in the source record.") : "Rejected.");
}

// ---------- users ----------
const ROLES = ["super_admin", "ops_admin", "content_editor", "support_agent", "moderator"];
export async function roleSet(fd: FormData) {
  const p = await requireStaff("/admin/users", "super_admin"), uid = id36(fd, "user_id", "/admin/users"), role = clean(fd.get("role"), 20), grant = clean(fd.get("op"), 6) === "grant", back = "/admin/users?q=" + encodeURIComponent(clean(fd.get("q"), 80));
  if (!ROLES.includes(role)) fail(back, "bad"); if (!(await allow("admin_roles", 30, 3600, p.id))) fail(back, "rate");
  if (!grant && role === "super_admin" && uid === p.id) fail(back, "self");
  const { data: u } = await db().from("profiles").select("id").eq("id", uid).maybeSingle(); if (!u) fail(back, "bad_id");
  if (grant) { const { error } = await db().from("user_roles").upsert({ user_id: uid, role, granted_by: p.id }, { onConflict: "user_id,role" }); if (error) fail(back, "failed"); }
  else await db().from("user_roles").delete().eq("user_id", uid).eq("role", role);
  await audit(p.id, grant ? "role_granted" : "role_revoked", uid, { role }); done(back);
}
export async function suspendUser(fd: FormData) {
  const p = await requireStaff("/admin/users", "super_admin"), uid = id36(fd, "user_id", "/admin/users"), on = clean(fd.get("on"), 1) === "1", back = "/admin/users?q=" + encodeURIComponent(clean(fd.get("q"), 80));
  if (uid === p.id) fail(back, "self"); const { error } = await db().from("profiles").update({ suspended: on }).eq("id", uid); if (error) fail(back, "failed");
  await audit(p.id, on ? "user_suspended" : "user_unsuspended", uid); done(back);
}
