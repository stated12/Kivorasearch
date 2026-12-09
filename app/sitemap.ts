import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const s = (process.env.NEXT_PUBLIC_SITE_URL || "https://kivorahq.org").replace(/\/$/, "");
  const pages = ["", "/how-search-works", "/for-businesses", "/for-publishers", "/privacy", "/terms", "/cookies", "/crawler", "/sponsored", "/help"].map((p) => ({ url: s + p }));
  let biz: MetadataRoute.Sitemap = []; try { const { data } = await db().from("businesses").select("slug").in("status", ["claimed", "verified"]).limit(5000); biz = (data || []).map((b: any) => ({ url: `${s}/b/${b.slug}` })); } catch {}
  return [...pages, ...biz];
}
