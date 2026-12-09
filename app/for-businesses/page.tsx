import StaticPage from "@/components/StaticPage";
import Link from "next/link";
export const metadata = { title: "For businesses" };
export default function Page() {
  return (<StaticPage title="For businesses" kicker="Get listed">

<p>Add your business to Kivora so people searching in India can find it. Listing is free.</p>
<ul><li><Link className="underline" href="/business/register">Add your business</Link>: create a listing. It goes to review before it is shown as claimed.</li><li><b>Already listed?</b> Open your business page and choose &quot;Claim this business&quot;. You will be asked for evidence that you run it.</li><li><Link className="underline" href="/business/manage">Manage listing</Link>: edit details. Changes are reviewed by our team.</li></ul>
<h2>What the labels mean</h2>
<ul><li><b>Unclaimed</b>: nobody has claimed the listing.</li><li><b>Claimed</b>: an owner was approved.</li><li><b>Verified</b>: Kivora staff checked the business. Set only by staff.</li></ul>
<p>We do not sell ranking and there are no <Link className="underline" href="/sponsored">sponsored results</Link> today. We do not publish ratings or reviews.</p>
  </StaticPage>);
}
