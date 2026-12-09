import Link from "next/link";
import { login } from "../actions";
import Submit from "@/components/Pending";
export const metadata = { title: "Sign in" };
export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string; next?: string }> }) {
  const sp = await searchParams; const next = sp.next || "/";
  const msg: Record<string, string> = { bad: "Email or password is not correct.", rate: "Too many attempts. Please wait a few minutes.", verify: "Please verify your email first. Check your inbox for the link.", link: "That link has expired. Request a new one.", suspended: "This account is suspended. Contact support." };
  return (<div className="wrap max-w-md py-12"><h1 className="text-3xl">Sign in</h1><p className="mt-1 text-muted">Sign in to save searches and bookmarks, or to manage a business listing.</p>
    <form action={login} className="card mt-6 space-y-4 p-5"><input type="hidden" name="next" value={next} />
      {sp.e && msg[sp.e] && <p className="notice notice-bad" role="alert">{msg[sp.e]}</p>}{sp.e === "reset" && <p className="notice notice-ok">Password updated. Sign in with the new password.</p>}
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required className="input" autoComplete="email" /></div>
      <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" required className="input" autoComplete="current-password" /></div><Submit className="btn btn-primary w-full">Sign in</Submit></form>
    <p className="mt-3 text-center text-sm"><Link href="/forgot" className="font-bold text-brand-dark">Forgot password?</Link></p><p className="mt-4 text-center text-sm">New here? <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-extrabold text-brand-dark">Create an account</Link></p></div>);
}
