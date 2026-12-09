import type { SearchProvider, SearchResult } from "./types";
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const clip = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
const safeUrl = (u: unknown) => { try { const x = new URL(String(u)); return /^https?:$/.test(x.protocol) ? x.toString() : ""; } catch { return ""; } };
async function call(url: string, init: RequestInit, ms = 6500) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); try { return await fetch(url, { ...init, signal: c.signal, cache: "no-store" }); } finally { clearTimeout(t); } }
const row = (provider: string, title: unknown, url: unknown, snippet: unknown, date?: unknown, image?: unknown): SearchResult | null => { const u = safeUrl(url); if (!u || !title) return null; return { title: clip(title, 160), url: u, domain: host(u), snippet: clip(snippet, 320), provider, type: "web", date: date ? String(date) : undefined, image: image ? safeUrl(image) || undefined : undefined }; };
/** Brave Search API. Written from the public API reference; verify with a live key (see docs/provider-evaluation.md). Key stays server-side. */
export const brave: SearchProvider = { key: "brave", label: "Brave Search API", env: "BRAVE_SEARCH_API_KEY",
  async search(q, o) {
    const p = new URLSearchParams({ q, count: String(o.count), offset: String(Math.min(o.page - 1, 9)), country: o.country, safesearch: "moderate", text_decorations: "false" }); if (o.lang) p.set("search_lang", o.lang);
    const r = await call(`https://api.search.brave.com/res/v1/web/search?${p}`, { headers: { Accept: "application/json", "X-Subscription-Token": process.env.BRAVE_SEARCH_API_KEY || "" } });
    if (!r.ok) throw new Error(`brave_http_${r.status}`); const j: any = await r.json();
    const results = (j?.web?.results || []).map((x: any) => row("brave", x.title, x.url, x.description, x.page_age || x.age)).filter(Boolean) as SearchResult[];
    return { results, hasMore: !!j?.query?.more_results_available && o.page < 10 };
  } };
/** Tavily Search API (no offset pagination: we ask for count*page results and slice). */
export const tavily: SearchProvider = { key: "tavily", label: "Tavily", env: "TAVILY_API_KEY",
  async search(q, o) {
    const n = Math.min(o.count * o.page, 20); const r = await call("https://api.tavily.com/search", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.TAVILY_API_KEY || ""}` }, body: JSON.stringify({ query: q, search_depth: "basic", max_results: n, include_answer: false }) });
    if (!r.ok) throw new Error(`tavily_http_${r.status}`); const j: any = await r.json();
    const all = (j?.results || []).map((x: any) => row("tavily", x.title, x.url, x.content, x.published_date)).filter(Boolean) as SearchResult[];
    return { results: all.slice((o.page - 1) * o.count, o.page * o.count), hasMore: all.length >= n && n < 20 };
  } };
/** Exa Search API (asks for count*page results with highlights, then slices). */
export const exa: SearchProvider = { key: "exa", label: "Exa", env: "EXA_API_KEY",
  async search(q, o) {
    const n = Math.min(o.count * o.page, 25); const r = await call("https://api.exa.ai/search", { method: "POST", headers: { "Content-Type": "application/json", "x-api-key": process.env.EXA_API_KEY || "" }, body: JSON.stringify({ query: q, numResults: n, type: "auto", contents: { highlights: { maxCharacters: 320 } } }) });
    if (!r.ok) throw new Error(`exa_http_${r.status}`); const j: any = await r.json();
    const all = (j?.results || []).map((x: any) => row("exa", x.title || host(x.url || ""), x.url, (x.highlights && x.highlights[0]) || x.summary || x.text, x.publishedDate)).filter(Boolean) as SearchResult[];
    return { results: all.slice((o.page - 1) * o.count, o.page * o.count), hasMore: all.length >= n && n < 25 };
  } };
export const ADAPTERS: Record<string, SearchProvider> = { brave, tavily, exa };
