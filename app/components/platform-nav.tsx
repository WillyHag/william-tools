"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStoredValue, writeStored } from "../lib/browser-store";
import { MobileMenu } from "./mobile-menu";

const links = [
  ["/", "Alle verktøy"],
  ["/min-okonomi", "Min økonomi"],
  ["/rentes-rente", "Rentes rente"],
  ["/valgkompass", "Valgkompass"],
  ["/verdensquiz", "Land for land"],
  ["/verdensquiz/toppliste", "Toppliste"],
];

export default function PlatformNav({ gamesAvailable }: { gamesAvailable: boolean }) {
  const path = usePathname();
  const dark = useStoredValue("william-world-quiz-theme") === "dark";
  const game = path.startsWith("/verdensquiz");
  const items = [links[0], ...(gamesAvailable ? [["/spill", "Spill"]] : []), ...links.slice(1)]
    .filter(([url]) => game || url !== "/verdensquiz/toppliste")
    .map(([url, label]) => <Link href={url} key={url} aria-current={path === url || (url === "/min-okonomi" && (path === "/budget" || path === "/aarsplan" || path.startsWith("/min-okonomi/"))) ? "page" : undefined}>{label}</Link>);

  return (
    <header className="mast wrap">
      <a className="logo" href="https://www.williamhagen.no" aria-label="wh· – William Hagen, hjem">wh<b>·</b></a>
      <nav className="nav" aria-label="Verktøy">{items}</nav>
      {game && <>
        <Link className="shortcut" href={path === "/verdensquiz" ? "/verdensquiz/toppliste" : "/verdensquiz"}>
          {path === "/verdensquiz" ? "Toppliste" : "Spill quizzen"}
        </Link>
      </>}
      {(game || path === "/rentes-rente" || path === "/aarsplan" || path === "/budget" || path.startsWith("/min-okonomi")) && <button className="theme-switch" type="button" aria-label={dark ? "Bytt til lys modus" : "Bytt til mørk modus"}
          onClick={() => writeStored("william-world-quiz-theme", dark ? "light" : "dark")}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6">
            {dark ? <><circle cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/></> :
              <path d="M21 14A9.4 9.4 0 0 1 10 3a9.2 9.2 0 1 0 11 11Z"/>}
          </svg>
          {dark ? "Lys" : "Mørk"}
        </button>}
      <MobileMenu>{items}</MobileMenu>
    </header>
  );
}

