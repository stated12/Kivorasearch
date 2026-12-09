import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { dateFmt } from "@/lib/format";
import AdminNav from "../AdminNav";
import type { SP } from "../util";
export const metadata = { title: "Audit and security", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Audit({ searchParams }: { searchParams: SP }) {
  const p = await requireStaff("/admin/audit", "ops_admin"), q = ((await searchParams).q || "").trim().replace(/[%,()]/g, "").slice(0, 60);
  let qq = db().from("audit_logs").select("id,actor_id,action,target,detail,created_at").order("id", { ascending: false }).limit(150); if (q) qq = qq.ilike("action", `%${q}%`);
  const [{ data }, { data: sec }] = await Promise.all([qq, db().from("security_events").select("id,kind,detail,created_at").order("id", { ascending: false }).limit(50)]);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Audit log</h1><form className="mt-3 flex gap-2"><input name="q" defaultValue={q} placeholder="Filter by action" className="input" /><button className="btn btn-dark">Filter</button></form>
    <div className="mt-4 space-y-2">{(data || []).map((a: any) => <div key={a.id} className="card p-3 text-sm"><p><b>{a.action}</b> <span className="text-muted">· {dateFmt(a.created_at)}</span></p><p className="break-all text-xs text-muted">actor {a.actor_id || "system"}{a.target ? ` · target ${a.target}` : ""}{a.detail ? ` · ${JSON.stringify(a.detail).slice(0, 200)}` : ""}</p></div>)}{!data?.length && <p className="text-sm text-muted">No entries.</p>}</div>
    <h2 id="security" className="mt-8 text-2xl">Security events</h2><div className="mt-2 space-y-2">{(sec || []).map((s: any) => <div key={s.id} className="card p-3 text-sm"><b>{s.kind}</b> <span className="text-muted">· {dateFmt(s.created_at)}</span><p className="break-all text-xs text-muted">{String(s.detail || "").slice(0, 200)}</p></div>)}{!sec?.length && <p className="text-sm text-muted">No security events.</p>}</div></div></>);
}
