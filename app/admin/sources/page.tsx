import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { VERTICALS } from "@/lib/search/router";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import AdminNav from "../AdminNav";
import { sourceSave, sourceToggle } from "../actions";
import { errMsg } from "../msg";
import type { SP } from "../util";
export const metadata = { title: "Trusted sources", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Sources({ searchParams }: { searchParams: SP }) {
  const p = await requireStaff("/admin/sources", "ops_admin", "content_editor"), sp = await searchParams, { data } = await db().from("trusted_sources").select("*").order("domain").limit(300);
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Trusted sources</h1><p className="mt-1 text-sm text-muted">Domains you have reviewed. Mark "official" only for government or institution-run sites you have confirmed.</p><div className="mt-3"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <form action={sourceSave} className="card mt-4 space-y-2 p-4"><h2 className="text-lg">Add or update a source</h2><input name="domain" placeholder="example.gov.in" className="input" required /><input name="label" placeholder="Label shown to users" className="input" required maxLength={120} /><select name="vertical" className="input" defaultValue="other">{VERTICALS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}<option value="other">Other</option></select><input name="notes" placeholder="Review notes (optional)" className="input" maxLength={300} /><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="official" /> Official site</label><Submit>Save source</Submit></form>
    <div className="mt-4 space-y-2">{(data || []).map((s: any) => <div key={s.domain} className="card flex flex-wrap items-center justify-between gap-2 p-3"><div><p className="font-bold">{s.label} {s.official && <span className="chip chip-ok">official</span>} {!s.active && <span className="chip">inactive</span>}</p><p className="text-xs text-muted">{s.domain} · {s.vertical}{s.last_reviewed ? " · reviewed " + s.last_reviewed : ""}</p></div>
      <form action={sourceToggle}><input type="hidden" name="domain" value={s.domain} /><input type="hidden" name="on" value={s.active ? "0" : "1"} /><Submit className="btn btn-line btn-sm">{s.active ? "Deactivate" : "Activate"}</Submit></form></div>)}{!data?.length && <p className="text-sm text-muted">No sources yet.</p>}</div></div></>);
}
