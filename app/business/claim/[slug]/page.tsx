import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { db } from "@/lib/db";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { claimBusiness } from "../../actions";
export const metadata = { title: "Claim a business", robots: { index: false } };
const E: Record<string, string> = { rate: "Too many attempts. Try again later.", evidence: "Please describe your evidence in at least a sentence or two.", closed: "This listing cannot be claimed.", dup: "You already have a claim waiting for review.", fail: "Could not send the claim. Please try again." };
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params, sp = await searchParams; await requireUser(`/business/claim/${slug}`);
  const { data: b } = await db().from("businesses").select("name,slug,status,owner_id,city,state").eq("slug", slug).maybeSingle();
  if (!b || b.status === "suspended") notFound();
  return (<div className="wrap max-w-md py-8"><h1 className="text-3xl">Claim this business</h1>
    <p className="mt-2"><b>{b.name}</b>{(b.city || b.state) && <span className="text-muted"> · {[b.city, b.state].filter(Boolean).join(", ")}</span>}</p>
    <div className="mt-3"><Flash err={sp.e ? E[sp.e] || E.fail : undefined} /></div>
    {b.owner_id ? <p className="notice notice-warn mt-4">This listing already has an owner. If this is wrong, <Link className="underline" href={`/report?kind=correction&url=/b/${slug}`}>tell us</Link>.</p> :
    <form action={claimBusiness} className="card mt-4 grid gap-3 p-4"><input type="hidden" name="slug" value={slug} />
      <div><label className="label" htmlFor="evidence">How can we confirm you run this business?</label><textarea id="evidence" name="evidence" required minLength={20} maxLength={2000} className="input" placeholder="For example: official website or social page link that lists your email, GST/registration details, or a way to contact you." /></div>
      <input name="hp" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <p className="text-muted text-xs">Staff review claims by hand. Approval is not the same as Verified.</p>
      <Submit pending="Sending...">Send claim</Submit></form>}
    <p className="mt-4 text-sm"><Link className="underline" href={`/b/${slug}`}>Back to listing</Link></p></div>);
}
