import { requireStaff } from "@/lib/session";
import AdminNav from "../AdminNav";
import { cnt } from "../util";
export const metadata = { title: "Index", robots: { index: false } };
export const dynamic = "force-dynamic";
const V = ["government", "education", "agriculture", "health", "jobs", "travel", "news", "business", "other"];
export default async function Index() {
  const p = await requireStaff("/admin/index", "ops_admin", "moderator", "content_editor");
  const [act, exp, rem, cur, crawl, off, byV, biz, ver] = await Promise.all([cnt("web_documents", (q) => q.eq("status", "active")), cnt("web_documents", (q) => q.eq("status", "expired")), cnt("web_documents", (q) => q.eq("status", "removed")), cnt("web_documents", (q) => q.eq("status", "active").eq("source_kind", "curated")), cnt("web_documents", (q) => q.eq("status", "active").eq("source_kind", "crawl")), cnt("web_documents", (q) => q.eq("status", "active").eq("official", true)),
    Promise.all(V.map(async (v) => [v, await cnt("web_documents", (q) => q.eq("status", "active").eq("vertical", v))] as const)), cnt("businesses", (q) => q.neq("status", "suspended")), cnt("businesses", (q) => q.eq("status", "verified"))]);
  const t = (a: string, n: number) => <div key={a} className="card p-3"><p className="text-xs text-muted">{a}</p><p className="text-xl font-extrabold">{n}</p></div>;
  return (<><AdminNav roles={p.roles} /><div className="wrap max-w-3xl py-6"><h1 className="text-3xl">Kivora index</h1><p className="mt-1 text-sm text-muted">Live counts of what Kivora's own search can return.</p>
    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{t("Pages active", act)}{t("Pages expired", exp)}{t("Pages removed", rem)}{t("Curated by staff", cur)}{t("From crawler", crawl)}{t("Marked official", off)}{t("Businesses listed", biz)}{t("Businesses verified", ver)}</div>
    <h2 className="mt-6 text-xl">Active pages by vertical</h2><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">{byV.map(([v, n]) => t(v, n))}</div></div></>);
}
