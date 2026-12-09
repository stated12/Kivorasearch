import Link from "next/link";
import Logo from "./Logo";
import { getProfile, isStaff } from "@/lib/session";
export default async function Header() {
  const p = await getProfile().catch(() => null);
  return (<header className="border-b border-line bg-white"><div className="wrap flex items-center justify-between gap-3 py-3">
    <Link href="/" aria-label="Kivora Search home"><Logo /></Link>
    <nav className="flex items-center gap-3 text-sm font-semibold">
      <Link href="/how-search-works" className="hidden sm:inline">How it works</Link>
      <Link href="/for-businesses" className="hidden sm:inline">For businesses</Link>
      {p ? <>{isStaff(p) && <Link href="/admin" className="chip">Admin</Link>}<Link href="/account" className="btn btn-line btn-sm">Account</Link></> : <Link href="/login" className="btn btn-primary btn-sm">Sign in</Link>}
    </nav></div></header>);
}
