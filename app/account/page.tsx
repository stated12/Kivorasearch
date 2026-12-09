import Link from "next/link";
import { requireUser } from "@/lib/session";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { saveProfile } from "@/app/actions";
export const metadata = { title: "My account", robots: { index: false } };
export default async function Account({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, p = await requireUser("/account");
  return (<div className="wrap max-w-md py-8"><h1 className="text-3xl">My account</h1><div className="mt-3"><Flash err={sp.e === "profile" ? "Enter your name, and a phone with country code or leave it empty." : undefined} ok={sp.ok ? "Saved." : undefined} /></div>
    <form action={saveProfile} className="card mt-4 grid gap-3 p-4"><div><label className="label" htmlFor="name">Name</label><input id="name" name="name" defaultValue={p.full_name || ""} required className="input" /></div><div><label className="label">Email</label><input value={p.email} disabled className="input" /></div><div><label className="label" htmlFor="phone">Phone</label><input id="phone" name="phone" defaultValue={p.phone || ""} placeholder="+91 98765 43210" className="input" /></div><Submit>Save</Submit></form>
    <p className="mt-4 text-sm"><Link className="underline" href="/account/security">Two-factor sign-in</Link> · <Link className="underline" href="/saved">Saved searches</Link> · <Link className="underline" href="/business/manage">My business</Link> · <Link className="underline" href="/account/delete">Delete my account</Link></p></div>);
}
