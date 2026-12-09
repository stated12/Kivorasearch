import Link from "next/link";
export const OFFICER_NOTE = "To be filled by the site owner before launch.";
/** Shared shell for static policy pages. Legal pages pass legal to show the draft note. */
export default function StaticPage({ title, kicker, legal, updated, children }: { title: string; kicker?: string; legal?: boolean; updated?: string; children: React.ReactNode }) {
  return (<div className="wrap max-w-3xl py-8">
    {kicker && <p className="kicker">{kicker}</p>}
    <h1 className="text-3xl sm:text-4xl">{title}</h1>
    {updated && <p className="text-muted mt-1 text-sm">Last updated: {updated}</p>}
    {legal && <p role="note" className="notice notice-warn mt-4 border border-amber bg-warn-soft">Draft — to be reviewed by a lawyer before launch. This text is not final legal advice.</p>}
    <div className="prose-page mt-4">{children}</div>
    <p className="text-muted mt-10 border-t border-line pt-4 text-sm"><Link className="underline" href="/privacy">Privacy</Link> · <Link className="underline" href="/terms">Terms</Link> · <Link className="underline" href="/cookies">Cookies</Link> · <Link className="underline" href="/crawler">Crawler</Link> · <Link className="underline" href="/grievance">Grievance</Link> · <Link className="underline" href="/help">Help</Link></p>
  </div>);
}
