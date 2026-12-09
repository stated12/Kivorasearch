import { setNewPassword } from "../actions";
import Submit from "@/components/Pending";
import { currentUser } from "@/lib/supabase-server";
export const metadata = { title: "Choose a new password" };
export default async function Page({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const sp = await searchParams; const u = await currentUser();
  if (!u) return (<div className="wrap max-w-md py-12"><p className="notice notice-bad">This reset link has expired. Request a new one from the sign-in page.</p></div>);
  return (<div className="wrap max-w-md py-12"><h1 className="text-3xl">Choose a new password</h1>
    <form action={setNewPassword} className="card mt-6 space-y-4 p-5">{sp.e && <p className="notice notice-bad">Passwords must match and be at least 10 characters, or the link expired.</p>}
      <div><label className="label" htmlFor="password">New password</label><input id="password" name="password" type="password" required minLength={10} className="input" autoComplete="new-password" /></div>
      <div><label className="label" htmlFor="again">Repeat it</label><input id="again" name="again" type="password" required minLength={10} className="input" autoComplete="new-password" /></div><Submit className="btn btn-primary w-full">Save password</Submit></form></div>);
}
