import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { submitReport } from "./actions";
export const metadata = { title: "Report, correct or remove" };
const E: Record<string, string> = { rate: "Too many reports from this connection. Try again later.", target: "Enter the page address or business name.", email: "Enter a valid email so we can reply.", reason: "Please explain in at least a sentence.", fail: "Could not send. Please try again." };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, kind = ["correction", "removal", "report"].includes(sp.kind || "") ? sp.kind : "correction";
  return (<div className="wrap max-w-md py-8"><h1 className="text-3xl">Report, correct or remove</h1>
    <p className="text-muted mt-2 text-sm">Use this for a wrong detail, a page or listing you want removed, or any other problem. A person on our team reads every request. No account needed.</p>
    <div className="mt-3"><Flash err={sp.e ? E[sp.e] || E.fail : undefined} ok={sp.ok ? "Thanks. Your request was received and will be reviewed." : undefined} /></div>
    <form action={submitReport} className="card mt-4 grid gap-3 p-4">
      <div><label className="label" htmlFor="kind">What is this about?</label><select id="kind" name="kind" defaultValue={kind} className="input"><option value="correction">Correct wrong information</option><option value="removal">Remove a page or listing</option><option value="report">Report a problem</option></select></div>
      <div><label className="label" htmlFor="target">Page address or business</label><input id="target" name="target" required maxLength={500} defaultValue={sp.url || ""} className="input" /></div>
      <div><label className="label" htmlFor="reason">Details</label><textarea id="reason" name="reason" required minLength={10} maxLength={3000} className="input" /></div>
      <div><label className="label" htmlFor="name">Your name (optional)</label><input id="name" name="name" maxLength={80} className="input" /></div>
      <div><label className="label" htmlFor="email">Your email</label><input id="email" name="email" type="email" required maxLength={120} className="input" /></div>
      <div className="hidden" aria-hidden><label>Leave empty<input name="website_url" tabIndex={-1} autoComplete="off" /></label></div>
      <Submit pending="Sending...">Send</Submit></form></div>);
}
