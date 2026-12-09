import Link from "next/link";
import { requireUser } from "@/lib/session";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { deleteAccount } from "./actions";
export const metadata = { title: "Delete account", robots: { index: false } };
const E: Record<string, string> = { rate: "Too many attempts. Try again later.", confirm: "Type DELETE to confirm.", staff: "Staff accounts cannot be deleted here. Ask the owner.", fail: "Could not delete the account. Please try again or contact us." };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams; await requireUser("/account/delete");
  return (<div className="wrap max-w-md py-8"><h1 className="text-3xl">Delete account</h1><div className="mt-3"><Flash err={sp.e ? E[sp.e] || E.fail : undefined} /></div>
    <div className="card mt-4 grid gap-3 p-4 text-sm"><p>This permanently deletes your sign-in, profile, saved searches, bookmarks, notifications and pending claims. It cannot be undone.</p>
      <p>Business listings you own stay on Kivora as <b>Unclaimed</b> and lose your owner link. To have a listing removed, use the <Link className="underline" href="/report?kind=removal">report form</Link>.</p>
      <form action={deleteAccount} className="grid gap-3"><div><label className="label" htmlFor="confirm">Type DELETE to confirm</label><input id="confirm" name="confirm" autoComplete="off" className="input" /></div><Submit className="btn btn-dark" pending="Deleting...">Delete my account</Submit></form></div>
    <p className="mt-4 text-sm"><Link className="underline" href="/account">Cancel</Link></p></div>);
}
