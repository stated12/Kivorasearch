import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { VERTICALS } from "@/lib/search/router";
import { dateFmt } from "@/lib/format";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import AdminNav from "../AdminNav";
import { domainAdd, domainStatus, seedEnqueue } from "../actions";
import { errMsg } from "../msg";
import { cnt, type SP } from "../util";
export const metadata = { title: "Crawler", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Crawler({ searchParams }: { searchParams: SP }) {
  const p = await requireStaff("/admin/crawler", "ops_admin"), sp = await searchParams;
  const [{ data: ds }, { data: ev }, q, run, fail] = await Promise.all([db().from("crawl_domains").select("*").order("domain").limit(200), db().from("crawl_events").select("id,domain,url,kind,detail,created_at").order("id", { ascending: false }).limit(25), cnt("crawl_jobs", (x) => x.eq("status", "queued")), cnt("crawl_jobs", (x) => x.eq("status", "running")), cnt("crawl_jobs", (x) => x.eq("status", "failed"))]);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Crawler</h1><p className="mt-1 text-sm text-muted">The worker crawls only active domains, obeys robots.txt and the delay set here. New domains start paused. Queue: {q} queued, {run} running, {fail} failed.</p><div className="mt-3"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <form action={domainAdd} className="card mt-4 space-y-2 p-4"><h2 className="text-lg">Add a domain</h2><input name="domain" placeholder="example.gov.in" className="input" required /><textarea name="seeds" placeholder="Seed URLs, one per line (https, same domain)" className="input" rows={3} /><select name="vertical" className="input" defaultValue="other">{VERTICALS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}<option value="other">Other</option></select>
      <div className="grid grid-cols-2 gap-2"><div><label className="label">Max pages</label><input name="max_pages" inputMode="numeric" defaultValue="200" className="input" /></div><div><label className="label">Delay (ms, min 1000)</label><input name="delay_ms" inputMode="numeric" defaultValue="3000" className="input" /></div></div><input name="note" placeholder="Why this site (optional)" className="input" maxLength={200} /><Submit>Add (paused)</Submit></form>
    <div className="mt-4 space-y-3">{(ds || []).map((d: any) => <div key={d.id} className="card p-4"><p className="font-bold">{d.domain} <span className={`chip ${d.status === "active" ? "chip-ok" : ""}`}>{d.status}</span></p><p className="text-xs text-muted">{d.vertical} · {d.pages_indexed} pages · max {d.max_pages} · delay {d.delay_ms} ms · errors {d.error_count} · last crawl {d.last_crawl_at ? dateFmt(d.last_crawl_at) : "never"} · robots {d.robots_fetched_at ? "fetched" : "not fetched yet"}</p>
      <div className="mt-2 flex flex-wrap gap-2">{(["active", "paused", "blocked"] as const).filter((s) => s !== d.status).map((s) => <form key={s} action={domainStatus}><input type="hidden" name="id" value={d.id} /><input type="hidden" name="status" value={s} /><Submit className="btn btn-line btn-sm">{s === "active" ? "Activate" : s === "paused" ? "Pause" : "Block"}</Submit></form>)}
        <form action={seedEnqueue}><input type="hidden" name="id" value={d.id} /><Submit className="btn btn-dark btn-sm">Enqueue seeds ({(d.seed_urls || []).length})</Submit></form></div></div>)}{!ds?.length && <p className="text-sm text-muted">No domains yet.</p>}</div>
    <h2 className="mt-6 text-xl">Recent crawler events</h2><div className="mt-2 space-y-1">{(ev || []).map((e: any) => <p key={e.id} className="card break-all p-2 text-xs"><b>{e.kind}</b> {e.domain} {e.url} {e.detail} <span className="text-muted">· {dateFmt(e.created_at)}</span></p>)}{!ev?.length && <p className="text-sm text-muted">No events.</p>}</div></div></>);
}
