"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/session";
export async function readAll() { const p = await requireUser("/notifications"); await db().from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", p.id).is("read_at", null); redirect("/notifications"); }
