import { redirect } from "next/navigation";
import { db } from "./db";
import { authClient, currentUser } from "./supabase-server";
export type Profile = { id: string; email: string; verified: boolean; full_name: string | null; phone: string | null; roles: string[]; suspended: boolean };
export const mfaOff = () => (process.env.ADMIN_MFA || "").trim().toLowerCase() === "off";
const ownerEmail = () => (process.env.OWNER_EMAIL || "").trim().toLowerCase();
/** Signed-in user plus roles. First sign-in creates the profile. The one-time owner bootstrap runs only for OWNER_EMAIL, only after the email is verified, and only while no super admin exists. No password lives anywhere in code. */
export async function getProfile(): Promise<Profile | null> {
  const u = await currentUser(); if (!u) return null; const email = (u.email || "").toLowerCase();
  let { data: pr } = await db().from("profiles").select("*").eq("id", u.id).maybeSingle();
  if (!pr) { await db().from("profiles").upsert({ id: u.id, email }, { onConflict: "id" }); pr = { full_name: null, phone: null, suspended: false }; }
  if (ownerEmail() && email === ownerEmail() && u.verified) { await db().rpc("bootstrap_owner", { p_user: u.id }); }
  const { data: r } = await db().from("user_roles").select("role").eq("user_id", u.id);
  return { id: u.id, email, verified: u.verified, full_name: pr.full_name ?? null, phone: pr.phone ?? null, roles: (r || []).map((x: any) => x.role), suspended: !!pr.suspended };
}
export async function requireUser(next = "/"): Promise<Profile> { const p = await getProfile(); if (!p) redirect("/login?next=" + encodeURIComponent(next)); if (p.suspended) redirect("/login?e=suspended"); return p; }
export const isStaff = (p: Profile) => p.roles.length > 0;
export const can = (p: Profile, ...roles: string[]) => p.roles.includes("super_admin") || roles.some((r) => p.roles.includes(r));
/** Staff pages: needs a staff role AND a second factor in this session (aal2). Hiding a link is not access control, so every admin page and action calls this. */
export async function requireStaff(next: string, ...roles: string[]): Promise<Profile> {
  const p = await requireUser(next); if (!isStaff(p) || (roles.length && !can(p, ...roles))) redirect("/");
  if (mfaOff()) return p; // temporary owner switch: ADMIN_MFA=off in Vercel. Turn it back on before real money flows.
  const { data } = await (await authClient()).auth.mfa.getAuthenticatorAssuranceLevel();
  if (data?.currentLevel !== "aal2") redirect("/account/security?need=mfa&next=" + encodeURIComponent(next));
  return p;
}
export async function audit(actor: string | null, action: string, target?: string, detail?: any) { try { await db().from("audit_logs").insert({ actor_id: actor, action, target: target || null, detail: detail || null }); } catch (e: any) { console.error("[audit]", e?.message || e); } }
