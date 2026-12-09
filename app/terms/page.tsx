import StaticPage from "@/components/StaticPage";
import Link from "next/link";
export const metadata = { title: "Terms of use" };
export default function Page() {
  return (<StaticPage title="Terms of use" kicker="Legal" legal>

<p>By using KivoraHQ.org you agree to these terms. They are a working draft.</p>
<h2>Using the service</h2>
<ul><li>Search is provided as is. Results come from licensed web-search providers, Kivora&apos;s own index, and business listings. We do not guarantee accuracy, completeness or availability.</li><li>Do not misuse the service: no automated scraping of our results, no attempts to break security, no unlawful content.</li></ul>
<h2>Accounts</h2>
<p>Keep your sign-in details safe. You are responsible for activity on your account. We may suspend accounts that break these terms.</p>
<h2>Business listings</h2>
<ul><li>Only list a business you own or are authorised to represent, with accurate details.</li><li>A &quot;Verified&quot; label is set by Kivora staff after review. &quot;Claimed&quot; means an owner has been approved but not necessarily verified. &quot;Unclaimed&quot; means nobody has claimed it.</li><li>Edits to listings are reviewed before they go live. We may remove or suspend listings.</li></ul>
<h2>Third-party sites</h2>
<p>Links lead to sites we do not control. We are not responsible for their content.</p>
<h2>Liability</h2>
<p>To the extent permitted by law, Kivora is not liable for losses from using search results or listings. Applicable law and jurisdiction: to be confirmed by the owner with legal advice.</p>
<h2>Changes</h2>
<p>We may update these terms and will change the date on this page.</p>
  </StaticPage>);
}
