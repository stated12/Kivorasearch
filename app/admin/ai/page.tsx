import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import AdminNav from "../AdminNav";
import { aiSave, aiKill } from "../actions";
import { errMsg } from "../msg";
import type { SP } from "../util";
export const metadata = { title: "AI settings", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Ai({ searchParams }: { searchParams: SP }) {
  const p = await requireStaff("/admin/ai", "ops_admin"), sp = await searchParams, { data } = await db().from("settings").select("value").eq("key", "ai").maybeSingle(), c = data?.value || {};
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">AI settings</h1><p className="mt-1 text-sm text-muted">AI features are opt-in and off by default. Search never depends on them. This page stores the switch and budget only; no AI feature reads it until one is built and shipped.</p><div className="mt-3"><Flash err={errMsg(sp.e)} ok={sp.ok} /></div>
    <div className="card mt-4 p-4"><p className="font-bold">Status: {c.enabled ? "ENABLED" : "off"}</p>
      <form action={aiSave} className="mt-3 space-y-2"><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={!!c.enabled} /> Allow AI features</label><div><label className="label">Daily AI budget (USD)</label><input name="daily_usd" inputMode="decimal" defaultValue={(Number(c.daily_micro || 0) / 1e6).toString()} className="input" /></div><Submit>Save</Submit></form>
      <form action={aiKill} className="mt-3"><Submit className="btn btn-dark">Kill switch: turn AI off now</Submit></form></div></div></>);
}
