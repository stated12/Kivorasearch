"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { allow } from "@/lib/ratelimit";
import { clean, cleanLong } from "@/lib/format";
export async function submitReport(fd: FormData) {
  if (clean(fd.get("website_url"), 50)) redirect("/report?ok=1"); // honeypot: bots fill it, look successful
  if (!(await allow("report", 5, 3600))) redirect("/report?e=rate");
  const target = clean(fd.get("target"), 500), email = clean(fd.get("email"), 120).toLowerCase(), name = clean(fd.get("name"), 80) || null, reason = cleanLong(fd.get("reason"), 3000), k = clean(fd.get("kind"), 20);
  const kind = k === "correction" ? "correction" : "removal", prefix = k === "report" ? "[General report] " : "";
  const bad = (e: string) => redirect(`/report?e=${e}&kind=${encodeURIComponent(k)}&url=${encodeURIComponent(target)}`);
  if (target.length < 3) bad("target");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad("email");
  if (reason.length < 10) bad("reason");
  const { error } = await db().from("removal_requests").insert({ target_url: target, requester_name: name, requester_email: email, reason: prefix + reason, kind });
  if (error) { console.error("[report]", error.message); bad("fail"); }
  redirect("/report?ok=1");
}
