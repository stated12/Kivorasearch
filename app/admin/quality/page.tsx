import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import AdminNav from "../AdminNav";
import { retentionSave } from "../actions";
import { errMsg } from "../msg";
import type { SP } from "../util";
export const metadata = { title: "Search quality", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Quality({ searchParams }: { searchParams: SP }) {
  const p = await requireStaff("/admin/quality", "ops_admin", "content_editor"), sp = await searchParams, since = new Date(Date.now() - 30 * 86400000).toISOString();
  const [{ data: ev }, { data: ret }] = await Promise.all([db().from("search_events").select("q,own_n,web_n,outcome,latency_ms").gte("created_at", since).order("id", { ascending: false }).limit(5000), db().from("settings").select("value").eq("key", "search_retention").maybeSingle()]);
  const miss: Record<string, number> = {}, out: Record<string, number> = {}; let lat = 0, ln = 0;
  for (const e of ev || []) { out[e.outcome] = (out[e.outcome] || 0) + 1; if (e.latency_ms) { lat += e.latency_ms; ln++; } if (!e.own_n && !e.web_n) { const k = String(e.q).toLowerCase(); miss[k] = (miss[k] || 0) + 1; } }
  const top = Object.entries(miss).sort((a, b) => b[1] - a[1]).slice(0, 40);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Search quality</h1><p className="mt-1 text-sm text-muted">Last 30 days, up to the 5,000 most recent searches ({ev?.length || 0} analysed). Queries are shown as typed: treat as untrusted text.</p><div className="mt-3"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <div className="mt-3 card p-4 text-sm"><p>Average latency: {ln ? Math.round(lat / ln) + " ms" : "n/a"}</p><p className="text-muted">Outcomes: {Object.entries(out).map(([k, v]) => `${k} ${v}`).join(" · ") || "none"}</p></div>
    <h2 className="mt-5 text-xl">Top searches with no result</h2><div className="mt-2 space-y-1">{top.map(([q, n]) => <p key={q} className="card flex justify-between gap-2 p-2 text-sm"><span className="break-all">{q}</span><b>{n}</b></p>)}{!top.length && <p className="text-sm text-muted">No empty searches recorded.</p>}</div>
    <p className="mt-2 text-xs text-muted">Use these to decide which trusted sources to add or which pages to curate.</p>
    <form action={retentionSave} className="card mt-5 flex flex-wrap items-end gap-2 p-4"><div><label className="label">Keep search logs (days, 7 to 730)</label><input name="days" inputMode="numeric" defaultValue={ret?.value?.days ?? 90} className="input" /></div><Submit className="btn btn-line">Save</Submit></form></div></>);
}
