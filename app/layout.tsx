import { seo } from "./lib/seo";
import type { Metadata } from "next";
import localFont from "next/font/local";
import SiteChrome from "./components/site-chrome";
import { gameRoutesEnabled } from "@/features/games/config/release";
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
        <SiteChrome gamesAvailable={gameRoutesEnabled(process.env)}>{children}</SiteChrome>
      </body>
    </html>
  );
}
