export const dateFmt = (d: string | Date | null | undefined, tz = "Asia/Kolkata") => d ? new Date(d).toLocaleString("en-GB", { timeZone: tz, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
export const dayFmt = (d: string | Date | null | undefined) => d ? new Date(typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d + "T12:00:00Z" : d).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }) : "";
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
export const clean = (v: FormDataEntryValue | null, max = 200) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
export const cleanLong = (v: FormDataEntryValue | null, max = 6000) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
export const num = (v: FormDataEntryValue | null): number | null => { const s = String(v ?? "").trim(); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : null; };
export const randomSuffix = () => Math.random().toString(36).slice(2, 7);
export const normPhone = (s: string) => { const t = s.trim().replace(/[\s().-]/g, ""); return t.startsWith("00") ? "+" + t.slice(2) : t; };
export const isPhone = (s: string) => /^\+?[1-9]\d{6,14}$/.test(normPhone(s));
