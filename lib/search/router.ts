import { db } from "../db";
import { allow } from "../ratelimit";
import { notify } from "../notify";
import { ADAPTERS } from "./providers";
import type { ProviderStatus, SearchResult } from "./types";
export const PROVIDERS = [
  { key: "brave", label: "Brave Search API", env: "BRAVE_SEARCH_API_KEY", docsUrl: "https://brave.com/search/api/" },
  { key: "tavily", label: "Tavily", env: "TAVILY_API_KEY", docsUrl: "https://tavily.com/" },
  { key: "exa", label: "Exa", env: "EXA_API_KEY", docsUrl: "https://exa.ai/" }];
export const providerEnvPresent = (key: string) => { const p = PROVIDERS.find((x) => x.key === key); return !!(p && (process.env[p.env] || "").trim()); };
export const VERTICALS: [string, string][] = [["government", "Government"], ["education", "Education"], ["agriculture", "Agriculture"], ["health", "Health"], ["jobs", "Jobs"], ["travel", "Travel"], ["news", "News"], ["business", "Businesses"]];
/** Query understanding: Unicode-normalise, collapse whitespace, detect script, guess intent from plain keywords. The original query is always kept as typed (trimmed). */
export function understand(raw: string) {
  const q = raw.normalize("NFC").replace(/[\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
  const has = (re: RegExp) => re.test(q); const lang = has(/[઀-૿]/) ? "gu" : has(/[ऀ-ॿ]/) ? "hi" : has(/[ঀ-৿]/) ? "bn" : has(/[஀-௿]/) ? "ta" : has(/[ఀ-౿]/) ? "te" : has(/[ಀ-೿]/) ? "kn" : has(/[ഀ-ൿ]/) ? "ml" : has(/[਀-੿]/) ? "pa" : "en";
  const l = q.toLowerCase(); const any = (...w: string[]) => w.some((x) => l.includes(x));
  const intent = any("job", "vacancy", "recruitment", "naukri", "hiring") ? "jobs" : any("scheme", "yojana", "government", "gov.in", "ration", "aadhaar", "pan card", "subsidy") ? "government" : any("admission", "college", "university", "school", "exam", "scholarship") ? "education" : any("farm", "kisan", "mandi", "tractor", "crop", "fpo", "fertili") ? "agriculture" : any("hospital", "clinic", "doctor", "pharmacy") ? "health" : any("hotel", "flight", "train", "bus", "tour") ? "travel" : any("news", "latest", "today") ? "news" : any("near me", "shop", "store", "dealer", "repair", "service") ? "local" : "web";
  return { q, lang, intent };
}
async function staffAlert(title: string, body: string) { try { const { data } = await db().from("user_roles").select("user_id").in("role", ["super_admin", "ops_admin"]); for (const r of data || []) await notify(r.user_id, { title, body, href: "/admin/providers", email: true }); } catch { /* alerts are best-effort */ } }
async function budgetAlerts(provider: string, r: any) {
  const checks: [string, number, number][] = [["day:" + new Date(Date.now() + 19800000).toISOString().slice(0, 10), r.daily_spent, r.daily_cap], ["month:" + new Date(Date.now() + 19800000).toISOString().slice(0, 7), r.monthly_spent, r.monthly_cap]];
  for (const [period, spent, cap] of checks) for (const t of [50, 75, 90, 100]) if (cap > 0 && spent * 100 >= cap * t) { const { error } = await db().from("budget_alerts").insert({ period, provider, threshold: t }); if (!error) await staffAlert(`Search budget ${t}% used: ${provider}`, `${period} spend has reached ${t}% of its cap.${t === 100 ? " Paid web search is now stopped; Kivora's own index continues." : ""}`); }
}
export type WebOut = { status: ProviderStatus; results: SearchResult[]; hasMore: boolean; provider?: string; ms?: number };
/** Paid web search through the configured primary provider, then the next enabled one on failure. Every call passes the budget gate first; if nothing can run we say so and the caller falls back to Kivora's own index. */
export async function webSearch(q: string, o: { page: number; lang?: string; ip: string }): Promise<WebOut> {
  if (!(await allow("web-ip", 30, 600, o.ip))) return { status: "rate_limited", results: [], hasMore: false };
  const { data: pr } = await db().from("settings").select("value").eq("key", "search_primary").maybeSingle();
  const order = [pr?.value?.provider, ...PROVIDERS.map((p) => p.key)].filter((x, i, a) => x && a.indexOf(x) === i) as string[];
  let last: ProviderStatus = "disabled";
  for (const key of order) {
    if (!providerEnvPresent(key)) { if (last === "disabled") last = "no_key"; continue; }
    const { data: g } = await db().rpc("provider_reserve", { p_provider: key }); if (!g?.ok) { last = (g?.reason as ProviderStatus) || "disabled"; if (g?.reason === "kill_switch") break; continue; }
    budgetAlerts(key, g).catch(() => {});
    const t0 = Date.now();
    try { const r = await ADAPTERS[key].search(q, { page: o.page, count: 10, country: "IN", lang: o.lang && o.lang !== "en" ? o.lang : undefined }); const ms = Date.now() - t0; await db().rpc("provider_result", { p_provider: key, p_ok: true, p_latency: ms }); return { status: "ok", results: r.results, hasMore: r.hasMore, provider: key, ms }; }
    catch (e: any) { await db().rpc("provider_result", { p_provider: key, p_ok: false, p_latency: Date.now() - t0 }); console.error("[web search]", key, e?.message); last = "error"; }
  }
  return { status: last, results: [], hasMore: false };
}
/** Admin health test: one real call through the same budget gate, so it is counted. */
export async function testProvider(key: string): Promise<{ ok: boolean; ms: number; error?: string }> {
  const t0 = Date.now(); if (!ADAPTERS[key]) return { ok: false, ms: 0, error: "Unknown provider." }; if (!providerEnvPresent(key)) return { ok: false, ms: 0, error: "API key env var is not set on the server." };
  const { data: g } = await db().rpc("provider_reserve", { p_provider: key }); if (!g?.ok) return { ok: false, ms: 0, error: ({ disabled: "Provider is disabled.", no_budget_set: "Set daily and monthly caps first.", daily_cap: "Daily cap reached.", monthly_cap: "Monthly cap reached.", kill_switch: "Kill switch is on." } as Record<string, string>)[g?.reason] || "Blocked by budget gate." };
  try { const r = await ADAPTERS[key].search("India government portal", { page: 1, count: 1, country: "IN" }); const ms = Date.now() - t0; await db().rpc("provider_result", { p_provider: key, p_ok: true, p_latency: ms }); return r.results.length ? { ok: true, ms } : { ok: false, ms, error: "The call worked but returned no results." }; }
  catch (e: any) { await db().rpc("provider_result", { p_provider: key, p_ok: false, p_latency: Date.now() - t0 }); return { ok: false, ms: Date.now() - t0, error: String(e?.message || "error").slice(0, 120) }; }
}
export async function ownSearch(q: string, o: { vertical?: string | null; city?: string | null; page: number; size?: number }) {
  const size = o.size || 10; const { data, error } = await db().rpc("search_own", { p_q: q, p_vertical: o.vertical || null, p_city: o.city || null, p_limit: size, p_offset: (o.page - 1) * size });
  if (error) { console.error("[own search]", error.message); return { results: [] as SearchResult[], total: 0, error: true }; }
  const rows: any[] = data || [];
  return { total: Number(rows[0]?.total || 0), error: false, results: rows.map((r): SearchResult => ({ title: r.title, url: r.url, domain: r.domain || "kivorahq.org", snippet: r.snippet || "", provider: "kivora", type: r.kind === "business" ? "business" : "document", date: r.published_at || undefined, official: !!r.official, label: r.kind === "business" ? (r.status === "verified" ? "Verified by Kivora" : r.status === "claimed" ? "Claimed listing" : "Unclaimed listing") : r.source_label, internal: r.kind === "business" })) };
}
export async function logSearch(e: { q: string; lang: string; intent: string; vertical?: string | null; own: number; web: number; provider?: string; ms?: number; outcome: string }) {
  try { await db().from("search_events").insert({ q: e.q.slice(0, 200), lang: e.lang, intent: e.intent, vertical: e.vertical || null, own_n: e.own, web_n: e.web, provider: e.provider || null, latency_ms: e.ms || null, outcome: e.outcome }); } catch { /* analytics must never break search */ }
}
