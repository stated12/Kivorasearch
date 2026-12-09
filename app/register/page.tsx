import Link from "next/link";
import { register } from "../actions";
import Submit from "@/components/Pending";
export const metadata = { title: "Create account" };
export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string; next?: string }> }) {
  const sp = await searchParams; const next = sp.next || "/account";
  return (<div className="wrap max-w-md py-12"><h1 className="text-3xl">Create your account</h1><p className="mt-1 text-muted">We email a link to verify your address before you can book.</p>
    <form action={register} className="card mt-6 space-y-4 p-5"><input type="hidden" name="next" value={next} />{sp.e && <p className="notice notice-bad" role="alert">{sp.e}</p>}
      <div><label className="label" htmlFor="name">Full name</label><input id="name" name="name" required className="input" autoComplete="name" /></div>
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required className="input" autoComplete="email" /></div>
      <div><label className="label" htmlFor="phone">Phone (optional, with country code)</label><input id="phone" name="phone" type="tel" className="input" autoComplete="tel" placeholder="+91 98765 43210" /></div>
      <div><label className="label" htmlFor="password">Password (10+ characters)</label><input id="password" name="password" type="password" required minLength={10} className="input" autoComplete="new-password" /></div>
      <label className="flex gap-2 text-sm"><input type="checkbox" name="agree" required className="mt-1" /><span>I accept the <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.</span></label><Submit className="btn btn-primary w-full">Create account</Submit></form>
    <p className="mt-4 text-center text-sm">Already registered? <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-extrabold text-brand-dark">Sign in</Link></p></div>);
}
