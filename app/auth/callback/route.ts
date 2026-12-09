import { NextResponse } from "next/server";
import { authClient } from "@/lib/supabase-server";
import { safeNext } from "@/lib/util";
export const dynamic = "force-dynamic";
/** Email links (verify email, reset password) land here: the one-time code becomes a session, then the visitor continues. */
export async function GET(req: Request) {
  const u = new URL(req.url); const code = u.searchParams.get("code"); const next = safeNext(u.searchParams.get("next") || "/");
  if (code) { const { error } = await (await authClient()).auth.exchangeCodeForSession(code); if (!error) return NextResponse.redirect(new URL(next, u.origin)); }
  return NextResponse.redirect(new URL("/login?e=link", u.origin));
}
