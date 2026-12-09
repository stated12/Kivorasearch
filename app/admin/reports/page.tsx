import { requireStaff } from "@/lib/session";
import AdminNav from "../AdminNav";
import { cnt, istDay } from "../util";
export const metadata = { title: "Reports", robots: { index: false } };
export const dynamic = "force-dynamic";
export default async function Reports() {
  const p = await requireStaff("/admin/reports", "ops_admin"), d = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
  const [s1, s7, s30, n7, biz7, users, staff, saved, marks, claims, done] = await Promise.all([cnt("search_events", (q) => q.gte("created_at", d(1))), cnt("search_events", (q) => q.gte("created_at", d(7))), cnt("search_events", (q) => q.gte("created_at", d(30))), cnt("search_events", (q) => q.gte("created_at", d(7)).eq("own_n", 0).eq("web_n", 0)),
    cnt("businesses", (q) => q.gte("created_at", d(7))), cnt("profiles"), cnt("user_roles"), cnt("saved_searches"), cnt("bookmarks"), cnt("business_claims", (q) => q.eq("status", "pending")), cnt("removal_requests", (q) => q.neq("status", "open"))]);
  const t = (a: string, n: number | string) => <div key={a} className="card p-3"><p className="text-xs text-muted">{a}</p><p className="text-xl font-extrabold">{n}</p></div>;
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Reports</h1><p className="mt-1 text-sm text-muted">Live counts as of {istDay()} (India date). Searches are counted from logged events, so they exclude anything outside the retention window.</p>
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{t("Searches, 24 hours", s1)}{t("Searches, 7 days", s7)}{t("Searches, 30 days", s30)}{t("No result, 7 days", n7)}{t("No-result rate, 7 days", s7 ? Math.round((n7 * 100) / s7) + "%" : "n/a")}{t("New businesses, 7 days", biz7)}{t("Accounts", users)}{t("Staff role grants", staff)}{t("Saved searches", saved)}{t("Bookmarks", marks)}{t("Pending claims", claims)}{t("Removal requests handled", done)}</div></div></>);
}
