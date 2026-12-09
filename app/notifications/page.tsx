import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { dateFmt } from "@/lib/format";
import Submit from "@/components/Pending";
import { readAll } from "./actions";
export const metadata = { title: "Notifications", robots: { index: false } };
export default async function Notifications() {
  const p = await requireUser("/notifications");
  const { data } = await db().from("notifications").select("id,title,body,href,read_at,created_at").eq("user_id", p.id).order("id", { ascending: false }).limit(60);
  return (<div className="wrap max-w-2xl py-8"><div className="flex items-center justify-between"><h1 className="text-3xl">Notifications</h1><form action={readAll}><Submit className="btn btn-line btn-sm">Mark all read</Submit></form></div>
    <div className="mt-4 space-y-2">{(data || []).map((n: any) => <Link key={n.id} href={`/notifications/open?id=${n.id}`} className={`card block p-3 ${n.read_at ? "" : "border-brand"}`}><p className="font-bold">{!n.read_at && <span className="mr-1 text-brand">●</span>}{n.title}</p>{n.body && <p className="text-sm text-muted">{n.body}</p>}<p className="mt-1 text-xs text-muted">{dateFmt(n.created_at, "Asia/Kolkata")} IST</p></Link>)}{!data?.length && <p className="text-muted">Nothing yet.</p>}</div></div>);
}
