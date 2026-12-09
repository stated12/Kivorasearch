"use server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { authClient } from "@/lib/supabase-server";
import { db } from "@/lib/db";
import { allow } from "@/lib/ratelimit";
import { clean, isPhone, normPhone } from "@/lib/format";
import { requireUser } from "@/lib/session";
import { safeNext } from "@/lib/util";
const origin = async () => { const h = await headers(); return process.env.NEXT_PUBLIC_SITE_URL || `https://${h.get("x-forwarded-host") || h.get("host")}`; };
const q = (s: string) => encodeURIComponent(s);
export async function login(fd: FormData) {
  const next = safeNext(clean(fd.get("next"), 200) || "/");
  if (!(await allow("login", 15, 600))) redirect(`/login?e=rate&next=${q(next)}`);
  const em = clean(fd.get("email"), 120).toLowerCase();
  if (!(await allow("loginmail", 8, 600, em))) redirect(`/login?e=rate&next=${q(next)}`);
  const { error } = await (await authClient()).auth.signInWithPassword({ email: em, password: String(fd.get("password") || "") });
  if (error) redirect(`/login?e=${/not confirmed/i.test(error.message) ? "verify" : "bad"}&next=${q(next)}`);
  redirect(next);
}
export async function register(fd: FormData) {
  const next = safeNext(clean(fd.get("next"), 200) || "/account");
  const back = (e: string) => redirect(`/register?e=${q(e)}&next=${q(next)}`);
  if (!(await allow("register", 6, 3600))) back("Too many attempts. Please try again later.");
  const email = clean(fd.get("email"), 120).toLowerCase(), password = String(fd.get("password") || ""), name = clean(fd.get("name"), 80), phone = normPhone(clean(fd.get("phone"), 20));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) back("Enter a valid email address.");
  if (password.length < 10) back("Password must be at least 10 characters.");
  if (name.length < 2) back("Enter your name.");
  if (phone && !isPhone(phone)) back("Enter the phone number with country code, for example +91 98765 43210, or leave it empty.");
  if (fd.get("agree") !== "on") back("Please accept the terms and privacy policy.");
  const { data, error } = await (await authClient()).auth.signUp({ email, password, options: { data: { full_name: name, phone }, emailRedirectTo: `${await origin()}/auth/callback?next=${q(next)}` } });
  if (error) back(/already|registered|exists/i.test(error.message) ? "An account with this email already exists. Sign in instead." : "Could not create the account. Please try again.");
  if (data?.user?.id) await db().from("profiles").upsert({ id: data.user.id, email, full_name: name, phone: phone || null }, { onConflict: "id" });
  if (data?.session) redirect(next);
  redirect(`/verify?email=${q(email)}`);
}
export async function resendVerify(fd: FormData) {
  const email = clean(fd.get("email"), 120).toLowerCase();
  if (await allow("resend", 3, 3600, email)) { try { await (await authClient()).auth.resend({ type: "signup", email, options: { emailRedirectTo: `${await origin()}/auth/callback?next=/account` } }); } catch { /* shown as sent either way */ } }
  redirect(`/verify?email=${q(email)}&sent=1`);
}
export async function logout() { await (await authClient()).auth.signOut(); redirect("/"); }
export async function requestReset(fd: FormData) {
  if (!(await allow("reset", 5, 3600))) redirect("/forgot?e=rate");
  const email = clean(fd.get("email"), 120).toLowerCase();
  if (email.includes("@")) { try { await (await authClient()).auth.resetPasswordForEmail(email, { redirectTo: `${await origin()}/auth/callback?next=/reset` }); } catch (e: any) { console.error("[reset]", e?.message || e); } }
  redirect("/forgot?sent=1");
}
export async function setNewPassword(fd: FormData) {
  const pw = String(fd.get("password") || ""), again = String(fd.get("again") || "");
  if (pw.length < 10 || pw !== again) redirect("/reset?e=invalid");
  const { error } = await (await authClient()).auth.updateUser({ password: pw });
  if (error) redirect("/reset?e=expired");
  redirect("/login?e=reset");
}
export async function saveProfile(fd: FormData) {
  const p = await requireUser("/account"); const name = clean(fd.get("name"), 80), phone = normPhone(clean(fd.get("phone"), 20));
  if (name.length < 2 || (phone && !isPhone(phone))) redirect("/account?e=profile");
  await db().from("profiles").update({ full_name: name, phone: phone || null }).eq("id", p.id); redirect("/account?ok=profile");
}
export async function markNotificationsRead() { const p = await requireUser("/account"); await db().from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", p.id).is("read_at", null); redirect("/account"); }
