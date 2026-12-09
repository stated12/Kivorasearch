import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getProfile } from "@/lib/session";
import Flash from "@/components/Flash";
export const dynamic = "force-dynamic";
const LABEL: Record<string, [string, string, string]> = {
  unclaimed: ["Unclaimed", "chip", "Nobody has claimed this listing yet. Details may be out of date."],
  pending: ["Pending review", "chip chip-warn", "This listing was submitted and is waiting for review by our team."],
  claimed: ["Claimed", "chip chip-warn", "An owner has claimed this listing. Kivora has not verified it."],
  verified: ["Verified", "chip chip-ok", "Kivora staff reviewed this business."],
};
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params; const { data: b } = await db().from("businesses").select("name,city,state,status").eq("slug", slug).maybeSingle();
  return b && b.status !== "suspended" ? { title: b.name, description: [b.city, b.state].filter(Boolean).join(", ") || undefined } : { title: "Not found" };
}
export default async function Page({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { slug } = await params, sp = await searchParams;
  const { data: b } = await db().from("businesses").select("*").eq("slug", slug).maybeSingle();
  if (!b || b.status === "suspended") notFound();
  const me = await getProfile(), [lab, cls, note] = LABEL[b.status] || LABEL.unclaimed;
  const place = [b.address, b.city, b.district, b.state, b.pincode].filter(Boolean).join(", ");
  const rows: [string, React.ReactNode][] = [];
  if (b.category) rows.push(["Category", b.category]);
  if (place) rows.push(["Address", place]);
  if (b.phone) rows.push(["Phone", <a key="p" className="underline" href={`tel:${String(b.phone).replace(/[^\d+]/g, "")}`}>{b.phone}</a>]);
  if (b.email_public) rows.push(["Email", b.email_public]);
  if (b.website) rows.push(["Website", <a key="w" className="break-all underline" href={b.website} target="_blank" rel="noopener noreferrer nofollow">{b.website}</a>]);
  if (b.languages?.length) rows.push(["Languages", b.languages.join(", ")]);
  return (<div className="wrap max-w-2xl py-8">
    <div className="mb-3"><Flash ok={sp.ok} /></div>
    <p className="kicker">Business</p><h1 className="mt-1 text-3xl">{b.name}</h1>
    <p className="mt-2 flex flex-wrap items-center gap-2"><span className={cls}>{lab}</span><span className="text-muted text-sm">{note}</span></p>
    {b.description && <p className="mt-4 whitespace-pre-line leading-7">{b.description}</p>}
    {rows.length > 0 && <dl className="card mt-4 grid gap-3 p-4 text-sm">{rows.map(([k, v]) => <div key={k}><dt className="label mb-0">{k}</dt><dd>{v}</dd></div>)}</dl>}
    <p className="text-muted mt-3 text-xs">Source: {b.source_label}. Kivora does not publish ratings or reviews. Details are supplied by the listing and may be unchecked.</p>
    <div className="mt-5 flex flex-wrap gap-2">
      {!b.owner_id && b.status !== "pending" && <Link className="btn btn-dark btn-sm" href={`/business/claim/${b.slug}`}>Claim this business</Link>}
      {me && me.id === b.owner_id && <Link className="btn btn-line btn-sm" href={`/business/manage?id=${b.id}`}>Manage</Link>}
      <Link className="btn btn-line btn-sm" href={`/report?kind=correction&url=${encodeURIComponent("/b/" + b.slug)}`}>Report or correct</Link></div>
  </div>);
}
