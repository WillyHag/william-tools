import Link from "next/link";
import { breadcrumbs, canonical } from "@/app/lib/seo";
import StructuredData from "@/app/components/structured-data";
import { publicGamePages, type PublicGamePath } from "../config/seo";

const guides = {
  "/spill": {
    heading: "Finn et spill",
    text: "Spill samler daglige utfordringer og klassiske runder med tall og geografi. Du kan begynne uten innlogging. Velg et spill, eller gå til Arkade for å se alle spillene.",
  },
  "/spill/arkade": {
    heading: "Velg spill og spillmodus",
    text: "Velg Numerix for tallpuslespill eller Land for land for geografi. Klassiske runder kan spilles flere ganger, og begge spill har en daglig utfordring.",
  },
  "/spill/numerix": {
    heading: "Slik spiller du Numerix",
    text: "Velg to tall og en regneart for å lage et nytt tall. Kombiner tallene videre til du treffer måltallet. Velg vanskelighetsgrad for øving, eller åpne dagens oppgave. Du kan bruke hint underveis.",
  },
  "/spill/land-for-land": {
    heading: "Slik spiller du Land for land",
    text: "Skriv landnavn på norsk eller engelsk, eller velg kartmodus og finn landet som vises. Spill dagens utfordring eller velg et område for øving. Med valgfri lokal historikk kan du følge mestringen din og finne tilpasset øving.",
  },
} as const;

export function SearchGuide({ path }: { path: PublicGamePath }) {
  const guide = guides[path];
  const title = publicGamePages[path].title;
  return <>
    <StructuredData data={{ "@graph": [
      { "@type": path === "/spill" || path === "/spill/arkade" ? "WebPage" : "VideoGame",
        "@id": canonical(path) + "#page", name: title, url: canonical(path),
        description: publicGamePages[path].description, inLanguage: "nb" },
      breadcrumbs(path === "/spill" ? [{ name: "Verktøy", path: "/" }, { name: "Spill", path }] :
        [{ name: "Spill", path: "/spill" }, { name: title.split(" – ")[0], path }]),
    ] }} />
    <section className="guide wrap">
      <h2>{guide.heading}</h2>
      <div><p>{guide.text}</p>
        <nav aria-label="Flere spill og utfordringer" className="gp-actions">
          {path !== "/spill/numerix" && path !== "/spill/arkade" && <Link href="/spill/numerix" prefetch={false}>Spill Numerix →</Link>}
          {path !== "/spill/land-for-land" && path !== "/spill/arkade" && <Link href="/spill/land-for-land" prefetch={false}>Spill Land for land →</Link>}
          {path !== "/spill" && <Link href="/spill" prefetch={false}>Dagens utfordringer →</Link>}
          {path === "/spill" && <Link href="/spill/arkade" prefetch={false}>Åpne Arkade →</Link>}
        </nav>
      </div>
    </section>
  </>;
}
