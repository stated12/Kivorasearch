import { resendVerify } from "../actions";
import Submit from "@/components/Pending";
export const metadata = { title: "Verify your email" };
export default async function Page({ searchParams }: { searchParams: Promise<{ email?: string; sent?: string }> }) {
  const sp = await searchParams; const email = sp.email || "";
  return (<div className="wrap max-w-md py-12"><h1 className="text-3xl">Check your email</h1><p className="mt-2 text-muted">We sent a verification link{email ? <> to <b>{email}</b></> : ""}. Open it on this device to finish. Check spam if you cannot find it.</p>
    {sp.sent && <p className="notice notice-ok mt-4">If that address has an unverified account, a new link is on its way.</p>}
    <form action={resendVerify} className="card mt-6 space-y-3 p-5"><label className="label" htmlFor="email">Send the link again</label><input id="email" name="email" type="email" required defaultValue={email} className="input" /><Submit className="btn btn-line w-full">Resend link</Submit></form></div>);
}
