import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { CurrencyProvider, CurrencySwitch } from "@/components/currency";
import { Logo } from "@/components/Logo";
import { NavLinks } from "@/components/NavLinks";
import { generatedAt, rates } from "@/lib/data";
import { siteUrl } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "HostingBids: compare web hosting prices", template: "%s · HostingBids" },
  description:
    "Compare hosting plans on intro price, renewal price and real multi-year cost, with prices collected from each provider's own pricing page.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const updated = new Date(generatedAt).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <CurrencyProvider rates={rates}>
        <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/75 backdrop-blur-xl supports-[backdrop-filter]:bg-bg/60">
          <nav className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
            <Link href="/" className="flex shrink-0 items-center" aria-label="HostingBids home">
              <Logo height={40} />
            </Link>
            <div className="hidden sm:block"><NavLinks /></div>
            <span className="ml-auto hidden items-center gap-1.5 text-xs text-muted lg:flex">
              <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-good opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-good" /></span>
              Prices updated {updated}
            </span>
            <div className="ml-auto shrink-0 lg:ml-0"><CurrencySwitch /></div>
          </nav>
          <div className="border-t border-line/70 px-2 py-1.5 sm:hidden"><NavLinks /></div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="mt-16 border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-8 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <Logo height={24} />
            <span>
              Prices read from each provider&apos;s public pricing page and converted at 1 USD = {rates.perUSD.BDT.toFixed(2)} BDT ({rates.date}). Offers change often: confirm at checkout.
            </span>
          </div>
        </footer>
        </CurrencyProvider>
      </body>
    </html>
  );
}
