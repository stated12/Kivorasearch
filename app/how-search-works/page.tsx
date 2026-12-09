import StaticPage from "@/components/StaticPage";
import Link from "next/link";
export const metadata = { title: "How search works" };
export default function Page() {
  return (<StaticPage title="How search works" kicker="Transparency">

<p>When you search, Kivora combines up to three sources and labels each result with where it came from.</p>
<h2>1. Kivora index</h2>
<p>Our own Postgres full-text index of Indian public pages, collected by our crawler (see <Link className="underline" href="/crawler">crawler policy</Link>) or curated by our team. Pages marked &quot;official&quot; come from sources our team has marked as official.</p>
<h2>2. Business listings</h2>
<p>Businesses submitted by owners or added to Kivora. Each shows its status: Unclaimed, Claimed or Verified. We do not show ratings or reviews, because we do not collect them.</p>
<h2>3. Web results</h2>
<p>When enabled and within budget, we ask a licensed web-search provider for additional results. Your query text is sent to that provider. If it is disabled or unavailable, you still see results from our own index.</p>
<h2>Ranking</h2>
<p>Own-index results are ranked by text match, with a small boost for official sources and exact title matches. We do not currently use AI to write answers or rank results.</p>
<h2>Problems</h2>
<p>Wrong or harmful result? Use the <Link className="underline" href="/report">report form</Link>.</p>
  </StaticPage>);
}
