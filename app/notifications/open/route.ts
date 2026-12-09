import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getProfile } from "@/lib/session";
/** Marks one of the signed-in user's own notifications read, then goes to its same-site link. */
export async function GET(req: Request) {
  const u = new URL(req.url), id = u.searchParams.get("id") || "", me = await getProfile();
  if (!me) return NextResponse.redirect(new URL("/login?next=/notifications", req.url));
  const { data: n } = /^\d+$/.test(id) ? await db().from("notifications").select("id,href").eq("id", id).eq("user_id", me.id).maybeSingle() : { data: null };
  if (!n) return NextResponse.redirect(new URL("/notifications", req.url));
  await db().from("notifications").update({ read_at: new Date().toISOString() }).eq("id", n.id);
  const h = String(n.href || ""); return NextResponse.redirect(new URL(h.startsWith("/") && !h.startsWith("//") ? h : "/notifications", req.url));
}
