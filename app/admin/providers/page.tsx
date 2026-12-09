import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { PROVIDERS, providerEnvPresent } from "@/lib/search/router";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import AdminNav from "../AdminNav";
import { providerSave, killSet, primarySet, providerTest } from "../actions";
import { errMsg } from "../msg";
import type { SP } from "../util";
export const metadata = { title: "Providers", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Providers({ searchParams }: { searchParams: SP }) {
  const p = await requireStaff("/admin/providers", "ops_admin"), sp = await searchParams;
  const { data: rows } = await db().from("settings").select("key,value").in("key", ["search_providers", "search_kill", "search_primary"]);
  const g = (k: string) => (rows || []).find((r: any) => r.key === k)?.value || {}, cfg = g("search_providers"), kill = !!g("search_kill").on, primary = g("search_primary").provider;
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Search providers</h1>
    <p className="mt-1 text-sm text-muted">Paid web search is off until a provider is enabled, its key is set on the server, and daily and monthly caps above zero are saved. Kivora's own index is always on.</p><div className="mt-3"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <div className={`card mt-4 p-4 ${kill ? "border-red-400" : ""}`}><h2 className="text-lg">Kill switch</h2><p className="text-sm text-muted">{kill ? "ON: no paid web search calls are made." : "Off: paid search runs within the caps below."}</p>
      <form action={killSet} className="mt-2"><input type="hidden" name="on" value={kill ? "0" : "1"} /><Submit className={kill ? "btn btn-primary" : "btn btn-dark"}>{kill ? "Turn kill switch off" : "Stop all paid search now"}</Submit></form></div>
    <form action={primarySet} className="card mt-3 flex flex-wrap items-end gap-2 p-4"><div><label className="label" htmlFor="pp">Primary provider (tried first)</label><select id="pp" name="provider" defaultValue={primary || "brave"} className="input">{PROVIDERS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select></div><Submit className="btn btn-line">Save</Submit></form>
    {PROVIDERS.map((x) => { const c = cfg[x.key] || {}, has = providerEnvPresent(x.key); return (<div key={x.key} id={x.key} className="card mt-3 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg">{x.label}</h2><span className={`chip ${has ? "chip-ok" : ""}`}>{has ? "key set" : "key missing"}</span></div>
      <p className="mt-1 text-sm text-muted">Server env var <code>{x.env}</code>: {has ? "present" : "missing"}. The value is never shown. <a href={x.docsUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">Provider site</a></p>
      <form action={providerSave} className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3"><input type="hidden" name="provider" value={x.key} />
        <div><label className="label">Cost per request (USD)</label><input name="cost_usd" inputMode="decimal" defaultValue={(Number(c.cost_micro || 0) / 1e6).toString()} className="input" /></div>
        <div><label className="label">Daily cap (USD)</label><input name="daily_usd" inputMode="decimal" defaultValue={(Number(c.daily_micro || 0) / 1e6).toString()} className="input" /></div>
        <div><label className="label">Monthly cap (USD)</label><input name="monthly_usd" inputMode="decimal" defaultValue={(Number(c.monthly_micro || 0) / 1e6).toString()} className="input" /></div>
        <label className="flex items-center gap-2 text-sm sm:col-span-3"><input type="checkbox" name="enabled" defaultChecked={!!c.enabled} /> Enabled</label><div className="sm:col-span-3"><Submit>Save {x.label}</Submit></div></form>
      <form action={providerTest} className="mt-2"><input type="hidden" name="provider" value={x.key} /><Submit className="btn btn-line btn-sm" pending="Testing...">Test with one live call</Submit></form>
      <p className="mt-2 text-xs text-muted">Untested live: the adapters were written from the providers' public docs and have not been run against the real service until you press Test with a real key. A test spends one request of budget.</p></div>); })}</div></>);
}
