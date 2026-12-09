import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { dateFmt } from "@/lib/format";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import AdminNav from "../AdminNav";
import { roleSet, suspendUser } from "../actions";
import { errMsg } from "../msg";
import type { SP } from "../util";
export const metadata = { title: "Users", robots: { index: false } };
export const dynamic = "force-dynamic";
const ROLES = ["super_admin", "ops_admin", "content_editor", "support_agent", "moderator"];
export default async function Users({ searchParams }: { searchParams: SP }) {
  const p = await requireStaff("/admin/users", "super_admin"), sp = await searchParams, q = (sp.q || "").trim().replace(/[%,()]/g, "").slice(0, 80);
  let qq = db().from("profiles").select("id,email,full_name,suspended,created_at").order("created_at", { ascending: false }).limit(30); if (q) qq = qq.or(`email.ilike.%${q}%,full_name.ilike.%${q}%`);
  const { data: us } = await qq; const ids = (us || []).map((u: any) => u.id), { data: rl } = ids.length ? await db().from("user_roles").select("user_id,role").in("user_id", ids) : { data: [] };
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Users and roles</h1><p className="mt-1 text-sm text-muted">Staff roles need two-factor sign-in unless ADMIN_MFA=off.</p>
    <form className="mt-3 flex gap-2"><input name="q" defaultValue={q} placeholder="Search email or name" className="input" /><button className="btn btn-dark">Search</button></form><div className="mt-3"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <div className="mt-4 space-y-3">{(us || []).map((u: any) => { const mine = (rl || []).filter((r: any) => r.user_id === u.id).map((r: any) => r.role); return (<div key={u.id} className="card p-4"><p className="font-bold">{u.full_name || "(no name)"} <span className="break-all font-normal text-muted">{u.email}</span></p><p className="text-xs text-muted">Joined {dateFmt(u.created_at)}{u.suspended ? " · SUSPENDED" : ""}</p>
      <div className="mt-2 flex flex-wrap gap-2">{ROLES.map((r) => <form key={r} action={roleSet}><input type="hidden" name="user_id" value={u.id} /><input type="hidden" name="role" value={r} /><input type="hidden" name="q" value={q} /><input type="hidden" name="op" value={mine.includes(r) ? "revoke" : "grant"} /><Submit className={`chip ${mine.includes(r) ? "chip-ok" : ""}`} pending="...">{mine.includes(r) ? "✓ " : "+ "}{r}</Submit></form>)}</div>
      {u.id !== p.id && <form action={suspendUser} className="mt-2"><input type="hidden" name="user_id" value={u.id} /><input type="hidden" name="q" value={q} /><input type="hidden" name="on" value={u.suspended ? "0" : "1"} /><Submit className="btn btn-line btn-sm">{u.suspended ? "Unsuspend" : "Suspend"}</Submit></form>}</div>); })}{!us?.length && <p className="text-sm text-muted">No users found.</p>}</div></div></>);
}
