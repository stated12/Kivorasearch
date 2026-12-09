import StaticPage from "@/components/StaticPage";
import Link from "next/link";
export const metadata = { title: "Privacy policy" };
export default function Page() {
  return (<StaticPage title="Privacy policy" kicker="Legal" legal>

<p>This page explains what KivoraHQ.org (&quot;Kivora&quot;, &quot;we&quot;) collects and why. It is a working draft.</p>
<h2>What we collect</h2>
<ul><li><b>Account data</b>: name, email, optional phone, and sign-in details, if you create an account.</li><li><b>Search queries</b>: the text you search, with language, result counts, provider used and timing, so we can run and improve search. Queries are deleted after the retention period set in our settings (default 90 days).</li><li><b>Things you save</b>: saved searches and bookmarks, only when you save them.</li><li><b>Business listings</b>: details you submit for a listing, and claim evidence you provide to prove ownership.</li><li><b>Reports</b>: the name, email and message you send through the report form.</li><li><b>Technical data</b>: IP address and request details used for security and rate limiting.</li></ul>
<h2>Third parties</h2>
<p>To show web results, your search text may be sent to a licensed search provider (for example Brave, Tavily or Exa) as configured by us. We use Supabase for our database and sign-in, and an email provider for account emails. Providers process data under their own terms.</p>
<h2>Your choices</h2>
<ul><li>Delete saved searches and bookmarks at any time from <Link className="underline" href="/saved">Saved</Link>.</li><li>Delete your account from <Link className="underline" href="/account/delete">account deletion</Link>. This removes your profile, saved searches and bookmarks.</li><li>To ask for access, correction or erasure of other data, use the <Link className="underline" href="/report">report form</Link> or the <Link className="underline" href="/grievance">grievance officer</Link>.</li></ul>
<h2>Retention and security</h2>
<p>We keep data only as long as needed for the purposes above. Access is limited to authorised staff. No system is perfectly secure.</p>
<h2>Contact</h2>
<p>See <Link className="underline" href="/grievance">Grievance officer</Link>.</p>
  </StaticPage>);
}
