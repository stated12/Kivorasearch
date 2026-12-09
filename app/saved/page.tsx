import Link from "next/link";
import { requireUser } from "@/lib/session";
import { db } from "@/lib/db";
import Flash from "@/components/Flash";
import Submit from "@/components/Pending";
import { addSavedSearch, deleteSavedSearch, addBookmark, deleteBookmark } from "./actions";
export const metadata = { title: "Saved", robots: { index: false } };
const E: Record<string, string> = { q: "Enter a search of at least 2 characters.", url: "Enter a full web address (https://...) or a Kivora path.", rate: "Slow down and try again shortly.", limit: "You reached the saved limit. Delete some first." };
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams, p = await requireUser("/saved");
  const [s, b] = await Promise.all([db().from("saved_searches").select("id,q,created_at").eq("user_id", p.id).order("created_at", { ascending: false }).limit(100), db().from("bookmarks").select("id,url,title,created_at").eq("user_id", p.id).order("created_at", { ascending: false }).limit(200)]);
  const searches: any[] = s.data || [], marks: any[] = b.data || [], ext = (u: string) => /^https?:/i.test(u);
  return (<div className="wrap max-w-xl py-8"><h1 className="text-3xl">Saved</h1><div className="mt-3"><Flash err={sp.e ? E[sp.e] : undefined} ok={sp.ok} /></div>
    <h2 className="mt-6 text-xl">Saved searches</h2>
    <form action={addSavedSearch} className="mt-2 flex gap-2"><input name="q" required minLength={2} maxLength={200} placeholder="Search to save" className="input" /><Submit className="btn btn-dark">Save</Submit></form>
    <div className="mt-3 grid gap-2">{searches.length === 0 && <p className="text-muted text-sm">Nothing saved yet.</p>}{searches.map((x) => <div key={x.id} className="card flex items-center justify-between gap-2 p-3"><Link className="min-w-0 break-words underline" href={`/search?q=${encodeURIComponent(x.q)}`}>{x.q}</Link><form action={deleteSavedSearch}><input type="hidden" name="id" value={x.id} /><Submit className="btn btn-line btn-sm" pending="...">Delete</Submit></form></div>)}</div>
    <h2 className="mt-8 text-xl">Bookmarks</h2>
    <form action={addBookmark} className="card mt-2 grid gap-2 p-3"><input name="url" required maxLength={1000} placeholder="https://..." className="input" /><input name="title" maxLength={200} placeholder="Title (optional)" className="input" /><Submit className="btn btn-dark btn-sm">Add bookmark</Submit></form>
    <div className="mt-3 grid gap-2">{marks.length === 0 && <p className="text-muted text-sm">No bookmarks yet.</p>}{marks.map((x) => <div key={x.id} className="card flex items-center justify-between gap-2 p-3"><div className="min-w-0"><a className="block break-words font-semibold underline" href={x.url} {...(ext(x.url) ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>{x.title}</a><span className="text-muted block truncate text-xs">{x.url}</span></div><form action={deleteBookmark}><input type="hidden" name="id" value={x.id} /><Submit className="btn btn-line btn-sm" pending="...">Delete</Submit></form></div>)}</div>
  </div>);
}
