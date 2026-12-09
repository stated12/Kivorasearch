import Link from "next/link";
import { requireUser } from "@/lib/session";
import { db } from "@/lib/db";
import Flash from "@/components/Flash";
import BizFields, { Submit } from "@/components/BizForm";
import { submitEdit } from "../actions";
export const metadata = { title: "Manage your business", robots: { index: false } };
const E: Record<string, string> = { rate: "Too many changes. Try again later.", invalid: "Check the phone, PIN code (6 digits), email and website.", nochange: "Nothing was changed." };
const LABEL: Record<string, string> = { unclaimed: "Unclaimed", pending: "Pending review", claimed: "Claimed", verified: "Verified", suspended: "Suspended" };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, p = await requireUser("/business/manage");
  const { data: list } = await db().from("businesses").select("*").eq("owner_id", p.id).order("created_at", { ascending: false });
  const mine: any[] = list || [], cur = mine.find((b) => b.id === sp.id) || (mine.length === 1 ? mine[0] : null);
  let edits = 0, claims: any[] = [];
  if (cur) { const r = await db().from("business_edits").select("id", { count: "exact", head: true }).eq("business_id", cur.id); edits = r.count || 0; }
  const c = await db().from("business_claims").select("id,status,created_at,business_id").eq("user_id", p.id).order("created_at", { ascending: false }).limit(10); claims = c.data || [];
  return (<div className="wrap max-w-md py-8"><h1 className="text-3xl">Your businesses</h1>
    <div className="mt-3"><Flash err={sp.e ? E[sp.e] : undefined} ok={sp.ok} /></div>
    {!mine.length && <p className="card text-muted mt-4 p-4 text-sm">You have no listings yet. <Link className="underline" href="/business/register">Add your business</Link>.{claims.length > 0 && " Your claims below are waiting for review."}</p>}
    {mine.length > 1 && <div className="mt-4 grid gap-2">{mine.map((b) => <Link key={b.id} href={`/business/manage?id=${b.id}`} className="card flex items-center justify-between p-3"><span>{b.name}</span><span className="chip">{LABEL[b.status]}</span></Link>)}</div>}
    {cur && <><div className="card mt-4 p-4"><div className="flex items-center justify-between gap-2"><h2 className="text-xl">{cur.name}</h2><span className="chip">{LABEL[cur.status]}</span></div>
      <p className="text-muted mt-1 text-sm">Edits are reviewed by our team before they appear. <Link className="underline" href={`/b/${cur.slug}`}>View public page</Link></p>{edits > 0 && <p className="text-muted mt-1 text-xs">{edits} edit submission(s) recorded for this listing.</p>}</div>
      {cur.status === "suspended" ? <p className="notice notice-bad mt-4">This listing is suspended and cannot be edited.</p> :
      <form action={submitEdit} className="card mt-4 grid gap-3 p-4"><input type="hidden" name="id" value={cur.id} /><BizFields b={cur} withName={false} /><Submit pending="Submitting...">Submit changes for review</Submit></form>}</>}
    {claims.length > 0 && <><h2 className="mt-8 text-xl">Your claims</h2><div className="mt-2 grid gap-2">{claims.map((x) => <p key={x.id} className="card p-3 text-sm">Claim sent {new Date(x.created_at).toLocaleDateString("en-GB")} · <b>{x.status}</b></p>)}</div></>}
  </div>);
}
