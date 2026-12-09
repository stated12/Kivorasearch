import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots { const s = (process.env.NEXT_PUBLIC_SITE_URL || "https://kivorahq.org").replace(/\/$/, ""); return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/search", "/api"] }], sitemap: s + "/sitemap.xml" }; }
