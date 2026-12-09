import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { dateFmt } from "@/lib/format";
import Flash from "@/components/Flash";
import AdminNav from "../AdminNav";
import { removalDecide } from "../actions";
import { errMsg } from "../msg";
import type { SP } from "../util";
export const metadata = { title: "Removals", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Removals({ searchParams }: { searchParams: SP }) {
  const p = await requireStaff("/admin/removals", "ops_admin", "moderator", "content_editor"), sp = await searchParams;
  const [{ data: open }, { data: old }] = await Promise.all([db().from("removal_requests").select("*").eq("status", "open").order("created_at").limit(50), db().from("removal_requests").select("id,target_url,kind,status,note,handled_at").neq("status", "open").order("handled_at", { ascending: false }).limit(15)]);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Removal and correction requests</h1><p className="mt-1 text-sm text-muted">Accepting a removal takes the exact indexed URL out of search. Requester text is untrusted.</p><div className="mt-3"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <div className="mt-4 space-y-3">{(open || []).map((r: any) => <div key={r.id} className="card p-4"><p className="font-bold">{r.kind} <span className="font-normal text-muted">· {dateFmt(r.created_at)}</span></p><p className="break-all text-sm">{r.target_url}</p><p className="mt-1 whitespace-pre-wrap text-sm">{r.reason}</p><p className="text-xs text-muted">{r.requester_name || "No name"} · {r.requester_email}</p>
      <form action={removalDecide} className="mt-2 space-y-2"><input type="hidden" name="id" value={r.id} /><input name="note" placeholder="Decision note (required)" className="input" maxLength={500} /><div className="flex gap-2"><button name="decision" value="accept" className="btn btn-primary btn-sm">Accept</button><button name="decision" value="reject" className="btn btn-line btn-sm">Reject</button></div></form></div>)}{!open?.length && <p className="text-sm text-muted">No open requests.</p>}</div>
    <h2 className="mt-6 text-xl">Recently handled</h2><div className="mt-2 space-y-1">{(old || []).map((r: any) => <p key={r.id} className="card break-all p-2 text-xs"><b>{r.status}</b> {r.kind} · {r.target_url} {r.note ? "· " + r.note : ""}</p>)}</div></div></>);
}
