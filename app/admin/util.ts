import { db } from "@/lib/db";
/** Exact row count with an optional filter. */
export const cnt = async (t: string, f?: (q: any) => any): Promise<number> => { let q = db().from(t).select("*", { count: "exact", head: true }); if (f) q = f(q); const { count } = await q; return count || 0; };
export const usd = (micro: number) => "$" + (Number(micro || 0) / 1e6).toFixed(2);
export const istDay = (offsetDays = 0) => new Date(Date.now() + 19800000 - offsetDays * 86400000).toISOString().slice(0, 10);
export type SP = Promise<Record<string, string | undefined>>;
