import Link from "next/link";
export default function Footer() {
  const l: [string, string][] = [["/how-search-works", "How search works"], ["/for-businesses", "For businesses"], ["/for-publishers", "For publishers"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/cookies", "Cookies"], ["/crawler", "Crawler"], ["/sponsored", "Sponsored results"], ["/report", "Report or remove"], ["/grievance", "Grievance"], ["/help", "Help"]];
  return (<footer className="mt-12 border-t border-line bg-white"><div className="wrap py-6 text-sm text-muted">
    <p className="font-bold text-navy">KivoraHQ.org · Search India. Discover More.</p>
    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">{l.map(([h, t]) => <Link key={h} href={h} className="underline">{t}</Link>)}</p>
    <p className="mt-3">Searches are anonymous. Web results come from a licensed search provider when one is enabled; local results come from Kivora's own index.</p></div></footer>);
}
