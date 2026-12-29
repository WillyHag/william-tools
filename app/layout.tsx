import { Suspense } from "react";
import { Analytics } from "./components/analytics-ui";
import { seo } from "./lib/seo";
import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import PlatformNav from "./components/platform-nav";
import { Arrow } from "./components/artwork";
import "./globals.css";

const display = localFont({
  variable: "--noto-display",
  src: [
    { path: "./fonts/display.woff2", style: "normal", weight: "400" },
    { path: "./fonts/display-italic.woff2", style: "italic", weight: "400" },
  ],
});
const sans = localFont({
  variable: "--noto-sans",
  src: [
    { path: "./fonts/sans.woff2", weight: "400" },
    { path: "./fonts/sans-bold.woff2", weight: "700" },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL(seo.base),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nb" className={`${display.variable} ${sans.variable}`}>
      <body id="topp">
        {process.env.NEXT_PUBLIC_ANALYTICS_ENABLED === "true" && process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID &&
          <Suspense fallback={null}><Analytics /></Suspense>}
        <a className="skip" href="#innhold">Hopp til hovedinnhold</a>
        <PlatformNav />
        <main id="innhold" tabIndex={-1}>{children}</main>
        <footer className="wrap end">
          <span>Hilsen William</span>
          <nav aria-label="Flere sider">
            <Link href="/">Alle verktøy</Link>
            <Link href="/personvern">Personvern</Link>
            <a href="https://www.williamhagen.no">William Hagen <Arrow /></a>
          </nav>
          <a href="#topp">Til toppen <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.6" aria-hidden="true"><path d="M12 22V3m-8 8 8-8 8 8"/></svg></a>
        </footer>
      </body>
    </html>
  );
}
