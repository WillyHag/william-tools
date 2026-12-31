"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import PlatformNav from "./platform-nav";
import { Arrow } from "./artwork";

export default function SiteChrome({ children, gamesAvailable }: { children: React.ReactNode; gamesAvailable: boolean }) {
  const path = usePathname();
  if (path === "/spill" || path.startsWith("/spill/")) return <main id="innhold" tabIndex={-1}>{children}</main>;
  return <>
    <a className="skip" href="#innhold">Hopp til hovedinnhold</a>
    <PlatformNav gamesAvailable={gamesAvailable} />
    <main id="innhold" tabIndex={-1}>{children}</main>
    <footer className="wrap end">
      <span>Hilsen William</span>
      <nav aria-label="Flere sider">
        <Link href="/">Alle verktøy</Link>{gamesAvailable && <Link href="/spill" prefetch={false}>Spill</Link>}<Link href="/personvern">Personvern</Link>
        <a href="https://www.williamhagen.no">William Hagen <Arrow /></a>
      </nav>
      <a href="#topp">Til toppen <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.6" aria-hidden="true"><path d="M12 22V3m-8 8 8-8 8 8"/></svg></a>
    </footer>
  </>;
}
