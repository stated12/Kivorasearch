import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { dateFmt } from "@/lib/format";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import AdminNav from "../AdminNav";
import { bizStatus, claimDecide } from "../actions";
import { errMsg } from "../msg";
import type { SP } from "../util";
export const metadata = { title: "Businesses", robots: { index: false } };
export const dynamic = "force-dynamic";
const STATUS = ["unclaimed", "claimed", "verified", "suspended"];
export default async function Businesses({ searchParams }: { searchParams: SP }) {
  const p = await requireStaff("/admin/businesses", "ops_admin", "moderator", "content_editor"), sp = await searchParams, q = (sp.q || "").trim().replace(/[%,()]/g, "").slice(0, 80), st = STATUS.includes(sp.status || "") ? sp.status! : "";
  let bq = db().from("businesses").select("id,slug,name,city,state,category,status,owner_id,source_label,verification_note,created_at").order("created_at", { ascending: false }).limit(30); if (q) bq = bq.ilike("name", `%${q}%`); if (st) bq = bq.eq("status", st);
  const [{ data: bs }, { data: cl }, { data: ed }] = await Promise.all([bq, db().from("business_claims").select("id,business_id,user_id,evidence,created_at,businesses(name,slug)").eq("status", "pending").order("created_at").limit(30), db().from("business_edits").select("id,business_id,actor_id,change,created_at,businesses(name)").order("id", { ascending: false }).limit(15)]);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Businesses</h1><p className="mt-1 text-sm text-muted">Mark a business Verified only after you have checked evidence yourself. The Verified badge shows to the public.</p><div className="mt-3"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <h2 className="mt-4 text-xl">Claims waiting ({cl?.length || 0})</h2><div className="mt-2 space-y-3">{(cl || []).map((c: any) => <div key={c.id} className="card p-4"><p className="font-bold">{c.businesses?.name}</p><p className="text-xs text-muted">Claimed by user {c.user_id} · {dateFmt(c.created_at)}</p><p className="mt-2 whitespace-pre-wrap text-sm">{c.evidence}</p>
      <form action={claimDecide} className="mt-2 space-y-2"><input type="hidden" name="id" value={c.id} /><input name="note" placeholder="Note to the claimant (required to reject)" className="input" maxLength={500} /><div className="flex gap-2"><button name="decision" value="approve" className="btn btn-primary btn-sm" formNoValidate>Approve</button><button name="decision" value="reject" className="btn btn-line btn-sm">Reject</button></div></form></div>)}{!cl?.length && <p className="text-sm text-muted">No pending claims.</p>}</div>
    <h2 className="mt-6 text-xl">All businesses</h2><form className="mt-2 flex gap-2"><input name="q" defaultValue={q} placeholder="Search name" className="input" /><select name="status" defaultValue={st} className="input"><option value="">Any</option>{STATUS.map((s) => <option key={s}>{s}</option>)}</select><button className="btn btn-dark">Go</button></form>
    <div className="mt-3 space-y-3">{(bs || []).map((b: any) => <div key={b.id} className="card p-4"><p className="font-bold">{b.name} <span className="chip">{b.status}</span></p><p className="text-xs text-muted">{[b.category, b.city, b.state].filter(Boolean).join(" · ")} · {b.source_label} · <a href={"/b/" + b.slug} className="underline">view</a></p>{b.verification_note && <p className="text-xs">Note: {b.verification_note}</p>}
      <form action={bizStatus} className="mt-2 flex flex-wrap gap-2"><input type="hidden" name="id" value={b.id} /><select name="status" defaultValue={b.status} className="input w-auto">{STATUS.map((s) => <option key={s}>{s}</option>)}</select><input name="note" placeholder="Note (needed for verified or suspended)" className="input min-w-0 flex-1" maxLength={500} /><Submit className="btn btn-line btn-sm">Set</Submit></form></div>)}{!bs?.length && <p className="text-sm text-muted">None found.</p>}</div>
    <h2 className="mt-6 text-xl">Recent edits by owners</h2><div className="mt-2 space-y-2">{(ed || []).map((e: any) => <div key={e.id} className="card p-3 text-xs"><b>{e.businesses?.name}</b> · {dateFmt(e.created_at)} · {e.actor_id}<p className="break-words text-muted">{JSON.stringify(e.change).slice(0, 300)}</p></div>)}{!ed?.length && <p className="text-sm text-muted">No edits yet.</p>}</div></div></>);
}
