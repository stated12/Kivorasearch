import StaticPage from "@/components/StaticPage";
import Link from "next/link";
export const metadata = { title: "Help" };
export default function Page() {
  return (<StaticPage title="Help" kicker="Support">

<h2>Searching</h2>
<p>Type what you want, in English or an Indian language. Add a city to narrow business results.</p>
<h2>Why do I see few results?</h2>
<p>Kivora is new and its own index is still growing. Web results appear only if a provider is enabled.</p>
<h2>Accounts</h2>
<p>Create an account to save searches and bookmarks (<Link className="underline" href="/saved">Saved</Link>) and to list a business. Delete your account any time from <Link className="underline" href="/account/delete">here</Link>.</p>
<h2>Businesses</h2>
<p>See <Link className="underline" href="/for-businesses">For businesses</Link>.</p>
<h2>Something is wrong</h2>
<p>Use the <Link className="underline" href="/report">report form</Link> for corrections, removals or any other problem. For formal complaints see <Link className="underline" href="/grievance">Grievance officer</Link>.</p>
  </StaticPage>);
}
