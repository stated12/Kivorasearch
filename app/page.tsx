import Link from "next/link";
import VoiceSearch from "@/components/VoiceSearch";
import { VERTICALS } from "@/lib/search/router";
const LANGS: [string, string, boolean][] = [["en", "English", true], ["hi", "हिन्दी", false], ["gu", "ગુજરાતી", false]];
export default async function Home({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang = "en" } = await searchParams; const l = LANGS.find((x) => x[0] === lang && x[2]) ? lang : "en";
  return (<div className="wrap py-10 sm:py-16"><div className="mx-auto max-w-2xl text-center">
    <h1 className="text-4xl font-extrabold text-navy sm:text-5xl">Search India. <span className="text-brand">Discover More.</span></h1>
    <p className="mt-3 text-muted">Government, education, agriculture, health, jobs, travel and local businesses, with sources shown on every result.</p>
    <form action="/search" className="mt-6 text-left"><VoiceSearch lang={l} autoFocus /><input type="hidden" name="lang" value={l} /></form>
    <p className="mt-3 text-sm text-muted">Language: {LANGS.map(([k, n, on]) => on ? <Link key={k} href={`/?lang=${k}`} className={"mr-2 font-bold " + (k === l ? "text-brand" : "underline")}>{n}</Link> : <span key={k} className="mr-2" title="Coming soon">{n} <span className="chip">soon</span></span>)}</p>
    <div className="mt-6 flex flex-wrap justify-center gap-2">{VERTICALS.map(([k, n]) => <Link key={k} href={`/search?v=${k}&q=`} className="chip hover:bg-line">{n}</Link>)}</div>
    <p className="mt-8 rounded-xl bg-white p-3 text-sm text-muted border border-line">Searching needs no account. We keep search logs without your name, and only for a limited time. <Link href="/privacy" className="underline">Privacy</Link> · <Link href="/how-search-works" className="underline">How search works</Link></p>
  </div></div>);
}
