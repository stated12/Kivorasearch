"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { allow } from "@/lib/ratelimit";
import { clean } from "@/lib/format";
import { requireUser } from "@/lib/session";
export async function addSavedSearch(fd: FormData) {
  const p = await requireUser("/saved"), q = clean(fd.get("q"), 200);
  if (q.length < 2) redirect("/saved?e=q");
  if (!(await allow("saveadd", 30, 3600, p.id))) redirect("/saved?e=rate");
  const { count } = await db().from("saved_searches").select("id", { count: "exact", head: true }).eq("user_id", p.id);
  if ((count || 0) >= 100) redirect("/saved?e=limit");
  await db().from("saved_searches").upsert({ user_id: p.id, q }, { onConflict: "user_id,q", ignoreDuplicates: true });
  redirect("/saved?ok=Search saved.");
}
export async function deleteSavedSearch(fd: FormData) {
  const p = await requireUser("/saved"); await db().from("saved_searches").delete().eq("id", clean(fd.get("id"), 40)).eq("user_id", p.id); redirect("/saved?ok=Removed.");
}
export async function addBookmark(fd: FormData) {
  const p = await requireUser("/saved"), url = clean(fd.get("url"), 1000), title = clean(fd.get("title"), 200) || url;
  if (!(/^https?:\/\/[^\s]+$/i.test(url) || /^\/(?!\/)[^\s]*$/.test(url))) redirect("/saved?e=url");
  if (!(await allow("saveadd", 30, 3600, p.id))) redirect("/saved?e=rate");
  const { count } = await db().from("bookmarks").select("id", { count: "exact", head: true }).eq("user_id", p.id);
  if ((count || 0) >= 500) redirect("/saved?e=limit");
  await db().from("bookmarks").upsert({ user_id: p.id, url, title }, { onConflict: "user_id,url", ignoreDuplicates: true });
  redirect("/saved?ok=Bookmark saved.");
}
export async function deleteBookmark(fd: FormData) {
  const p = await requireUser("/saved"); await db().from("bookmarks").delete().eq("id", clean(fd.get("id"), 40)).eq("user_id", p.id); redirect("/saved?ok=Removed.");
}
