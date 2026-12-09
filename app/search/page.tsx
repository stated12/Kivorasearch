import Link from "next/link";
import type { Metadata } from "next";
import VoiceSearch from "@/components/VoiceSearch";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/ratelimit";
import { ownSearch, webSearch, understand, logSearch, VERTICALS } from "@/lib/search/router";
import type { SearchResult } from "@/lib/search/types";
import { dayFmt } from "@/lib/format";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Results", robots: { index: false } };
type SP = { q?: string; v?: string; p?: string; lang?: string };
async function verticalsWithData(): Promise<Set<string>> {
  const s = new Set<string>(); try {
    const { data } = await db().from("web_documents").select("vertical").eq("status", "active").limit(5000); for (const r of data || []) s.add(r.vertical);
    const { count } = await db().from("businesses").select("id", { count: "exact", head: true }).in("status", ["claimed", "verified", "unclaimed"]); if (count) s.add("business");
  } catch { /* tabs simply hide */ } return s;
}
const MSG: Record<string, string> = {
  no_key: "Web search is not switched on yet. Showing results from Kivora's own index only.",
  disabled: "Web search is not switched on yet. Showing results from Kivora's own index only.",
  no_budget_set: "Web search is not switched on yet. Showing results from Kivora's own index only.",
  daily_cap: "Web search has reached today's limit. Showing results from Kivora's own index only.",
  monthly_cap: "Web search has reached this month's limit. Showing results from Kivora's own index only.",
  kill_switch: "Web search is paused. Showing results from Kivora's own index only.",
  rate_limited: "You are searching very quickly. Please wait a minute; showing Kivora's own index meanwhile.",
  error: "The web search provider is not responding. Showing results from Kivora's own index only." };
function Card({ r }: { r: SearchResult }) {
  const inner = r.internal;
  return (<li className="res card p-4"><p className="text-xs text-muted">{r.domain}{r.official && <span className="chip chip-ok ml-2">Official source</span>}{r.label && <span className="chip ml-2">{r.label}</span>}</p>
    {inner ? <Link href={r.url} className="t mt-1 block text-lg font-bold">{r.title}</Link> : <a href={r.url} rel="noopener noreferrer nofollow" className="t mt-1 block text-lg font-bold">{r.title}</a>}
    {r.snippet && <p className="mt-1 text-sm text-ink/80">{r.snippet}</p>}
    <p className="mt-2 text-xs text-muted">{r.provider === "kivora" ? "From Kivora's index" : `Result via ${r.provider === "brave" ? "Brave Search" : r.provider === "tavily" ? "Tavily" : "Exa"}`}{r.date ? ` · ${/^\d{4}/.test(r.date) ? dayFmt(r.date) : r.date}` : ""}</p></li>);
}
export default async function Search({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams; const u = understand(sp.q || ""); const page = Math.max(1, Math.min(10, Number(sp.p) || 1)); const vSel = VERTICALS.some(([k]) => k === sp.v) ? sp.v! : null; const lang = sp.lang || u.lang;
  const tabs = await verticalsWithData();
  const head = (<div><form action="/search"><VoiceSearch defaultValue={u.q} lang={lang} />{vSel && <input type="hidden" name="v" value={vSel} />}</form>
    <nav className="mt-3 flex flex-wrap gap-2 text-sm"><Link href={`/search?q=${encodeURIComponent(u.q)}`} className={"chip " + (!vSel ? "bg-brand text-white" : "")}>All</Link>
      {VERTICALS.filter(([k]) => tabs.has(k)).map(([k, n]) => <Link key={k} href={`/search?q=${encodeURIComponent(u.q)}&v=${k}`} className={"chip " + (vSel === k ? "bg-brand text-white" : "")}>{n}</Link>)}</nav></div>);
  if (!u.q) return <div className="wrap max-w-3xl py-6">{head}<p className="mt-6 text-muted">Type what you are looking for.</p></div>;
  const t0 = Date.now(); const ip = await clientIp();
  const own = await ownSearch(u.q, { vertical: vSel, page });
  const wantWeb = !vSel || vSel === "news"; const web = wantWeb ? await webSearch(u.q, { page, lang: u.lang !== "en" ? u.lang : undefined, ip }) : null;
  const webN = web?.results.length || 0; const outcome = own.error ? "own_error" : web && web.status !== "ok" ? web.status : (own.results.length + webN ? "ok" : "no_results");
  await logSearch({ q: u.q, lang: u.lang, intent: u.intent, vertical: vSel, own: own.results.length, web: webN, provider: web?.provider, ms: Date.now() - t0, outcome });
  const seen = new Set(own.results.map((r) => r.url)); const webRows = (web?.results || []).filter((r) => !seen.has(r.url));
  const total = own.results.length + webRows.length; const more = own.total > page * 10 || !!web?.hasMore;
  const q = encodeURIComponent(u.q), vq = vSel ? `&v=${vSel}` : "";
  return (<div className="wrap max-w-3xl py-6">{head}
    {own.error && <p className="notice notice-bad mt-4">Kivora's own index could not be reached just now. Please try again in a moment.</p>}
    {web && web.status !== "ok" && <p className="notice notice-info mt-4">{MSG[web.status] || MSG.error}</p>}
    {total === 0 && !own.error && <div className="card mt-4 p-5"><p className="font-bold">No results for "{u.q}".</p><p className="mt-1 text-sm text-muted">Try fewer or different words, or check the spelling. {web && web.status !== "ok" ? "Web search is limited right now, so fewer places were searched." : ""}</p><p className="mt-2 text-sm">Know a business that should be here? <Link href="/business/register" className="underline">Add it</Link>.</p></div>}
    {own.results.length > 0 && <section className="mt-5"><h2 className="text-sm font-bold uppercase tracking-wide text-muted">From Kivora's index{own.total > own.results.length ? ` · ${own.total} matches` : ""}</h2><ul className="mt-2 space-y-3">{own.results.map((r) => <Card key={r.url} r={r} />)}</ul></section>}
    {webRows.length > 0 && <section className="mt-6"><h2 className="text-sm font-bold uppercase tracking-wide text-muted">From the web</h2><ul className="mt-2 space-y-3">{webRows.map((r) => <Card key={r.url} r={r} />)}</ul></section>}
    <div className="mt-6 flex items-center justify-between text-sm">{page > 1 ? <Link className="btn btn-line btn-sm" href={`/search?q=${q}${vq}&p=${page - 1}`}>← Previous</Link> : <span />}{more && page < 10 && <Link className="btn btn-line btn-sm" href={`/search?q=${q}${vq}&p=${page + 1}`}>Next →</Link>}</div>
    <p className="mt-6 text-xs text-muted">Wrong or outdated result? <Link href={`/report?url=${encodeURIComponent(u.q)}`} className="underline">Report it</Link>. <Link href="/how-search-works" className="underline">How search works</Link></p>
  </div>);
}
