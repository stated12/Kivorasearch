import Link from "next/link";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/session";
import { PROVIDERS, providerEnvPresent } from "@/lib/search/router";
import AdminNav from "./AdminNav";
import { cnt, usd, istDay } from "./util";
export const metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Admin() {
  const p = await requireStaff("/admin"), day = istDay(), wk = new Date(Date.now() - 7 * 86400000).toISOString();
  const [biz, claims, removals, docs, queued, searches, noRes, { data: kill }, { data: use }] = await Promise.all([
    cnt("businesses"), cnt("business_claims", (q) => q.eq("status", "pending")), cnt("removal_requests", (q) => q.eq("status", "open")), cnt("web_documents", (q) => q.eq("status", "active")),
    cnt("crawl_jobs", (q) => q.eq("status", "queued")), cnt("search_events", (q) => q.gte("created_at", wk)), cnt("search_events", (q) => q.gte("created_at", wk).eq("own_n", 0).eq("web_n", 0)),
    db().from("settings").select("value").eq("key", "search_kill").maybeSingle(), db().from("provider_usage").select("provider,requests,cost_micro").eq("day", day)]);
  const spent = (use || []).reduce((a: number, r: any) => a + Number(r.cost_micro || 0), 0), missing = PROVIDERS.filter((x) => !providerEnvPresent(x.key)).length;
  const tile = (t: string, n: number | string, href?: string, warn = false) => { const inner = <><p className="text-xs font-bold text-muted">{t}</p><p className={`mt-1 text-2xl font-extrabold ${warn ? "text-red-700" : ""}`}>{n}</p></>; return href ? <Link key={t} href={href} className="card block p-4">{inner}</Link> : <div key={t} className="card p-4">{inner}</div>; };
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-4xl py-6"><h1 className="text-3xl">Kivora Search admin</h1><p className="text-sm text-muted">Signed in as {p.email}. Roles: {p.roles.join(", ")}.</p>
    {kill?.value?.on && <p className="notice notice-bad mt-3">Search kill switch is ON. Paid web search is stopped; Kivora's own index still works.</p>}
    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
      {tile("Claims to review", claims, "/admin/businesses", claims > 0)}{tile("Open removal requests", removals, "/admin/removals", removals > 0)}{tile("Businesses", biz, "/admin/businesses")}
      {tile("Indexed pages (active)", docs, "/admin/index")}{tile("Crawl jobs queued", queued, "/admin/crawler")}{tile("Paid search spend today", usd(spent), "/admin/usage")}
      {tile("Searches (7 days)", searches, "/admin/quality")}{tile("With no result (7 days)", noRes, "/admin/quality", noRes > 0)}{tile("Provider keys missing", `${missing} of ${PROVIDERS.length}`, "/admin/providers", missing > 0)}</div>
    <p className="mt-4 text-xs text-muted">All figures are live counts from the database. Nothing here is estimated.</p></div></>);
}
