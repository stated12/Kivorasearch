import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import AdminNav from "../AdminNav";
import { usd, istDay, type SP } from "../util";
export const metadata = { title: "Usage and budget", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Usage({ searchParams }: { searchParams: SP }) {
  const p = await requireStaff("/admin/usage", "ops_admin"); await searchParams;
  const [{ data: u }, { data: al }, { data: s }] = await Promise.all([db().from("provider_usage").select("*").gte("day", istDay(29)).order("day", { ascending: false }).limit(200), db().from("budget_alerts").select("*").order("fired_at", { ascending: false }).limit(30), db().from("settings").select("value").eq("key", "search_providers").maybeSingle()]);
  const cfg = s?.value || {}, month = istDay().slice(0, 7), day = istDay(), by: Record<string, { d: number; m: number; req: number; fail: number }> = {};
  for (const r of u || []) { const o = (by[r.provider] ||= { d: 0, m: 0, req: 0, fail: 0 }); if (r.day === day) o.d += Number(r.cost_micro); if (String(r.day).startsWith(month)) { o.m += Number(r.cost_micro); o.req += r.requests; o.fail += r.failures; } }
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Usage and budget</h1><p className="mt-1 text-sm text-muted">Spend is each request's configured cost, not the provider's invoice. Check the provider's own dashboard for billing. Days are India time.</p>
    <div className="mt-4 space-y-3">{Object.keys(cfg).map((k) => { const o = by[k] || { d: 0, m: 0, req: 0, fail: 0 }, c = cfg[k]; const pct = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a * 100) / b)) + "%" : "no cap set"); return (<div key={k} className="card p-4"><h2 className="text-lg capitalize">{k}</h2><p className="text-sm">Today {usd(o.d)} of {usd(c.daily_micro)} ({pct(o.d, c.daily_micro)}) · This month {usd(o.m)} of {usd(c.monthly_micro)} ({pct(o.m, c.monthly_micro)})</p><p className="text-xs text-muted">{o.req} requests this month, {o.fail} failed. {c.enabled ? "Enabled." : "Disabled."}</p></div>); })}</div>
    <h2 className="mt-6 text-xl">Budget alerts</h2><div className="mt-2 space-y-2">{(al || []).map((a: any) => <div key={a.period + a.provider + a.threshold} className="card p-3 text-sm"><b>{a.provider}</b> reached {a.threshold}% ({a.period}) <span className="text-muted">· {new Date(a.fired_at).toLocaleString("en-GB", { timeZone: "Asia/Kolkata" })}</span></div>)}{!al?.length && <p className="text-sm text-muted">No alerts yet.</p>}</div>
    <h2 className="mt-6 text-xl">Last 30 days</h2><div className="mt-2 space-y-1">{(u || []).map((r: any) => <p key={r.day + r.provider} className="card p-2 text-xs">{r.day} · {r.provider} · {r.requests} req · {r.failures} failed · {usd(r.cost_micro)}{r.requests ? ` · avg ${Math.round(Number(r.latency_ms_total) / r.requests)} ms` : ""}</p>)}{!u?.length && <p className="text-sm text-muted">No paid searches have run.</p>}</div></div></>);
}
