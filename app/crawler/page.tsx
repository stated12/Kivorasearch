import StaticPage from "@/components/StaticPage";
import Link from "next/link";
export const metadata = { title: "Crawler policy" };
export default function Page() {
  return (<StaticPage title="Crawler policy" kicker="For site owners">

<p>Kivora runs its own crawler to build an index of Indian public information. This page is for website owners.</p>
<h2>Identification</h2>
<p>The crawler identifies itself with the user agent <code>KivoraBot</code>. Requests come from our crawler infrastructure; we do not hide behind another bot name.</p>
<h2>How it behaves</h2>
<ul><li>It reads and obeys your <code>robots.txt</code> before fetching pages.</li><li>It crawls only domains that Kivora staff have enabled, with a delay of at least one second between requests, and a per-site page limit.</li><li>It respects <code>noindex</code> directives and does not crawl pages blocked for it.</li></ul>
<h2>How to block KivoraBot</h2>
<p>Add this to the <code>robots.txt</code> at the root of your site:</p>
<pre className="mt-2 overflow-x-auto rounded-lg bg-soft p-3 text-sm">User-agent: KivoraBot{"\n"}Disallow: /</pre>
<p>To block only part of your site, use a specific path such as <code>Disallow: /private/</code>.</p>
<h2>Removal</h2>
<p>To remove pages already in our index, block KivoraBot as above and send a request through the <Link className="underline" href="/report?kind=removal">removal form</Link> with the page address. We review requests and act on valid ones. You can also write to the contacts on the <Link className="underline" href="/grievance">grievance page</Link>.</p>
<h2>Crawl too fast?</h2>
<p>Tell us through the report form and include your domain. We can slow down or stop.</p>
  </StaticPage>);
}
