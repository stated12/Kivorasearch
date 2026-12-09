"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { allow } from "@/lib/ratelimit";
import { clean, cleanLong, slugify, randomSuffix, normPhone, isPhone } from "@/lib/format";
import { requireUser, audit } from "@/lib/session";

const CATS = ["restaurant", "retail", "services", "health", "education", "agriculture", "manufacturing", "travel", "finance", "technology", "construction", "other"];
function fields(fd: FormData): { f: Record<string, any> | null } {
  const phoneRaw = normPhone(clean(fd.get("phone"), 20)), web = clean(fd.get("website"), 200), pin = clean(fd.get("pincode"), 6), em = clean(fd.get("email_public"), 120).toLowerCase();
  if ((phoneRaw && !isPhone(phoneRaw)) || (web && !/^https?:\/\/[^\s]+$/i.test(web)) || (pin && !/^[0-9]{6}$/.test(pin)) || (em && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))) return { f: null };
  const cat = clean(fd.get("category"), 30);
  const f: Record<string, any> = {
    category: CATS.includes(cat) ? cat : "other", description: cleanLong(fd.get("description"), 1500) || null, address: clean(fd.get("address"), 300) || null,
    city: clean(fd.get("city"), 80) || null, district: clean(fd.get("district"), 80) || null, state: clean(fd.get("state"), 80) || null, pincode: pin || null,
    phone: phoneRaw || null, email_public: em || null, website: web || null,
    languages: clean(fd.get("languages"), 120).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 10),
  };
  return { f };
}
export async function registerBusiness(fd: FormData) {
  const p = await requireUser("/business/register");
  if (clean(fd.get("hp"), 50)) redirect("/business/manage");
  if (!(await allow("bizreg", 5, 3600, p.id))) redirect("/business/register?e=rate");
  const name = clean(fd.get("name"), 140), { f } = fields(fd);
  if (name.length < 2 || !f) redirect("/business/register?e=invalid");
  if (fd.get("rights") !== "on") redirect("/business/register?e=rights");
  const slug = `${slugify(name) || "business"}-${randomSuffix()}`;
  const { data, error } = await db().from("businesses").insert({ ...f, name, slug, status: "pending", owner_id: p.id, created_by: p.id, source_label: "Submitted by owner" }).select("id").single();
  if (error || !data) { console.error("[biz register]", error?.message); redirect("/business/register?e=fail"); }
  await audit(p.id, "business.register", data.id);
  redirect("/business/manage?ok=Listing submitted. It shows as pending until our team reviews it.");
}
export async function claimBusiness(fd: FormData) {
  const slug = clean(fd.get("slug"), 80), p = await requireUser(`/business/claim/${slug}`), back = (e: string) => redirect(`/business/claim/${encodeURIComponent(slug)}?e=${e}`);
  if (clean(fd.get("hp"), 50)) redirect("/");
  if (!(await allow("bizclaim", 5, 3600, p.id))) back("rate");
  const evidence = cleanLong(fd.get("evidence"), 2000);
  if (evidence.length < 20) back("evidence");
  const { data: b } = await db().from("businesses").select("id,status,owner_id").eq("slug", slug).maybeSingle();
  if (!b || b.status === "suspended" || b.owner_id) back("closed");
  const { error } = await db().from("business_claims").insert({ business_id: b.id, user_id: p.id, evidence });
  if (error) back(/duplicate|unique/i.test(error.message) ? "dup" : "fail");
  await audit(p.id, "business.claim", b.id);
  redirect(`/b/${encodeURIComponent(slug)}?ok=Claim sent for review.`);
}
export async function submitEdit(fd: FormData) {
  const id = clean(fd.get("id"), 40), p = await requireUser("/business/manage"), back = (e: string) => redirect(`/business/manage?id=${id}&e=${e}`);
  if (!(await allow("bizedit", 20, 3600, p.id))) back("rate");
  const { data: b } = await db().from("businesses").select("*").eq("id", id).eq("owner_id", p.id).maybeSingle();
  if (!b || b.status === "suspended") redirect("/business/manage");
  const { f } = fields(fd); if (!f) back("invalid");
  const change: Record<string, any> = {};
  for (const k of Object.keys(f!)) if (JSON.stringify(f![k] ?? null) !== JSON.stringify(b[k] ?? null)) change[k] = f![k];
  if (!Object.keys(change).length) back("nochange");
  await db().from("business_edits").insert({ business_id: id, actor_id: p.id, change });
  await audit(p.id, "business.edit_submitted", id, { fields: Object.keys(change) });
  redirect(`/business/manage?id=${id}&ok=Changes submitted for review. The live listing is unchanged until approved.`);
}
