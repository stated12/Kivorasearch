import StaticPage from "@/components/StaticPage";
import Link from "next/link";
export const metadata = { title: "Sponsored results policy" };
export default function Page() {
  return (<StaticPage title="Sponsored results policy" kicker="Transparency">

<p><b>There are currently no sponsored results on Kivora.</b> No one has paid to appear in or rank higher in our results.</p>
<h2>If this changes</h2>
<ul><li>Any paid result will be clearly labelled &quot;Sponsored&quot; and visually separate from unpaid results.</li><li>Payment will not change the ranking of unpaid results.</li><li>A &quot;Verified&quot; badge is never for sale. It is set only by Kivora staff after review.</li><li>This page will be updated before any sponsored result goes live.</li></ul>
  </StaticPage>);
}
