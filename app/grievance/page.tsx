import StaticPage, { OFFICER_NOTE } from "@/components/StaticPage";
import Link from "next/link";
export const metadata = { title: "Grievance officer" };
const F = (v?: string) => v || OFFICER_NOTE;
export default function Page() {
  // Set these env vars (or edit here) before launch.
  const name = process.env.NEXT_PUBLIC_GRIEVANCE_NAME, email = process.env.NEXT_PUBLIC_GRIEVANCE_EMAIL, addr = process.env.NEXT_PUBLIC_GRIEVANCE_ADDRESS;
  return (<StaticPage title="Grievance officer" kicker="Legal" legal>
    <p>If you have a complaint about content on Kivora or how your data is handled, contact our grievance officer.</p>
    <div className="card mt-4 grid gap-2 p-4 text-sm"><p><b>Name:</b> {F(name)}</p><p><b>Email:</b> {F(email)}</p><p><b>Postal address:</b> {F(addr)}</p><p><b>Response time:</b> {OFFICER_NOTE}</p></div>
    <p>You can also use the <Link className="underline" href="/report">report form</Link>, which is read by our team.</p>
  </StaticPage>);
}
