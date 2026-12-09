import StaticPage from "@/components/StaticPage";
import Link from "next/link";
export const metadata = { title: "For publishers" };
export default function Page() {
  return (<StaticPage title="For publishers" kicker="Get indexed">

<p>Publishers and public bodies can appear in Kivora search through our crawler.</p>
<ul><li>Allow <code>KivoraBot</code> in your <code>robots.txt</code> and keep a sitemap and clear page titles and descriptions. Details on <Link className="underline" href="/crawler">the crawler page</Link>.</li><li>We crawl only domains our team has enabled. Tell us your domain through the <Link className="underline" href="/report">contact form</Link> and we will consider it. We cannot promise inclusion or ranking.</li><li>We show your title, a short snippet and a link to your page. We link back to you.</li><li>Want pages removed or corrected? See the <Link className="underline" href="/crawler">removal steps</Link>.</li></ul>
  </StaticPage>);
}
