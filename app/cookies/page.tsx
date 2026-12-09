import StaticPage from "@/components/StaticPage";
import Link from "next/link";
export const metadata = { title: "Cookie policy" };
export default function Page() {
  return (<StaticPage title="Cookie policy" kicker="Legal" legal>

<p>Kivora uses only the cookies it needs to work.</p>
<h2>Essential cookies</h2>
<ul><li><b>Sign-in session</b>: set by our authentication provider when you sign in, to keep you signed in.</li><li><b>Security</b>: used to protect forms and limit abuse.</li></ul>
<h2>What we do not use</h2>
<p>We do not currently set advertising cookies. If we add analytics or advertising cookies in future, this page will be updated and consent will be requested where required.</p>
<h2>Control</h2>
<p>You can clear or block cookies in your browser settings. Signing in will not work without the sign-in cookie.</p>
  </StaticPage>);
}
