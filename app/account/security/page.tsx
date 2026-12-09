import { requireUser, isStaff } from "@/lib/session";
import { safeNext } from "@/lib/util";
import MfaPanel from "@/components/MfaPanel";
export const metadata = { title: "Security", robots: { index: false } };
export default async function Security({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, p = await requireUser("/account/security"), next = safeNext(sp.next || (isStaff(p) ? "/admin" : "/account"));
  return (<div className="wrap max-w-md py-8"><h1 className="text-3xl">Security</h1>
    {sp.need === "mfa" && <p className="notice notice-warn mt-3">Admin pages need a second step. Enter your authenticator code to continue.</p>}
    {!isStaff(p) && <p className="mt-3 text-sm text-muted">Two-factor sign-in is optional for guests and hosts, and required for staff.</p>}
    <div className="mt-4"><MfaPanel next={next} /></div></div>);
}
