import Link from "next/link";
const MOD = ["moderator", "content_editor"];
const LINKS: [string, string, string[]][] = [
  ["/admin", "Dashboard", []], ["/admin/providers", "Providers", ["ops_admin"]], ["/admin/usage", "Usage and budget", ["ops_admin"]], ["/admin/index", "Index", ["ops_admin", ...MOD]],
  ["/admin/businesses", "Businesses", ["ops_admin", ...MOD]], ["/admin/sources", "Sources", ["ops_admin", "content_editor"]], ["/admin/crawler", "Crawler", ["ops_admin"]],
  ["/admin/removals", "Removals", ["ops_admin", ...MOD]], ["/admin/quality", "Search quality", ["ops_admin", "content_editor"]], ["/admin/ai", "AI", ["ops_admin"]],
  ["/admin/reports", "Reports", ["ops_admin"]], ["/admin/users", "Users", ["super_admin"]], ["/admin/audit", "Audit and security", ["ops_admin"]]];
/** Links shown by role. Display only: every page and action re-checks the role on the server. */
export default function AdminNav({ roles }: { roles: string[] }) {
  const mfaOff = (process.env.ADMIN_MFA || "").trim().toLowerCase() === "off";
  const sa = roles.includes("super_admin");
  return (<nav aria-label="Admin" className="wrap pt-4">{mfaOff && <p className="notice notice-warn mb-2">Two-factor sign-in for admin is switched OFF (ADMIN_MFA=off). Remove that setting in Vercel before launching publicly.</p>}<div className="flex gap-2 overflow-x-auto pb-2">{LINKS.filter(([, , r]) => !r.length || sa || r.some((x) => roles.includes(x))).map(([h, t]) => <Link key={h} href={h} className="chip shrink-0 whitespace-nowrap">{t}</Link>)}</div></nav>);
}
