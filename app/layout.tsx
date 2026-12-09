import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import "./globals.css";
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
const site = process.env.NEXT_PUBLIC_SITE_URL || "https://kivorahq.org";
export const metadata: Metadata = { metadataBase: new URL(site), title: { default: "Kivora Search: Search India. Discover More.", template: "%s | Kivora Search" }, description: "An India-first search and discovery engine: government, education, agriculture, jobs, local businesses and the web.", openGraph: { siteName: "Kivora Search", type: "website" } };
export const viewport: Viewport = { themeColor: "#1d4ed8", width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en-IN" className={jakarta.variable}><body className="min-h-screen flex flex-col"><Header /><main className="flex-1">{children}</main><Footer /></body></html>);
}
