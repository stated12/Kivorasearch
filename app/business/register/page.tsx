import Link from "next/link";
import { requireUser } from "@/lib/session";
import Flash from "@/components/Flash";
import BizFields, { Submit } from "@/components/BizForm";
import { registerBusiness } from "../actions";
export const metadata = { title: "Add your business", robots: { index: false } };
const E: Record<string, string> = { rate: "Too many attempts. Try again later.", invalid: "Check the name, phone, PIN code (6 digits), email and website (starting http:// or https://).", rights: "Please confirm you are authorised to list this business.", fail: "Could not save. Please try again." };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams; await requireUser("/business/register");
  return (<div className="wrap max-w-md py-8"><h1 className="text-3xl">Add your business</h1>
    <p className="text-muted mt-2 text-sm">Your listing starts as <b>Pending</b> and is reviewed by our team. Only add details you want public. <Link className="underline" href="/for-businesses">How it works</Link></p>
    <div className="mt-3"><Flash err={sp.e ? E[sp.e] || E.fail : undefined} /></div>
    <form action={registerBusiness} className="card mt-4 grid gap-3 p-4"><BizFields />
      <input name="hp" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="rights" className="mt-1" /> I own or am authorised to represent this business and the details are accurate.</label>
      <Submit pending="Submitting...">Submit listing</Submit></form></div>);
}
