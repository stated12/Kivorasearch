"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { allow } from "@/lib/ratelimit";
import { clean } from "@/lib/format";
import { requireUser, audit } from "@/lib/session";
import { authClient } from "@/lib/supabase-server";
export async function deleteAccount(fd: FormData) {
  const p = await requireUser("/account/delete");
  if (!(await allow("accdel", 5, 3600, p.id))) redirect("/account/delete?e=rate");
  if (clean(fd.get("confirm"), 20).toUpperCase() !== "DELETE") redirect("/account/delete?e=confirm");
  if (p.roles.length) redirect("/account/delete?e=staff"); // staff accounts are removed by the owner, not self-service
  const id = p.id;
  await audit(id, "account.delete", id);
  // Listings the user owned stay (public information) but lose the owner link and go back to unclaimed.
  await db().from("businesses").update({ owner_id: null, status: "unclaimed" }).eq("owner_id", id).neq("status", "suspended");
  await db().from("businesses").update({ owner_id: null }).eq("owner_id", id);
  await db().from("business_claims").delete().eq("user_id", id).eq("status", "pending");
  await db().from("saved_searches").delete().eq("user_id", id);
  await db().from("bookmarks").delete().eq("user_id", id);
  await db().from("notifications").delete().eq("user_id", id);
  await db().from("profiles").delete().eq("id", id);
  const { error } = await db().auth.admin.deleteUser(id);
  if (error) { console.error("[account delete]", error.message); redirect("/account/delete?e=fail"); }
  try { await (await authClient()).auth.signOut(); } catch { /* session already gone */ }
  redirect("/?ok=Your account was deleted.");
}
