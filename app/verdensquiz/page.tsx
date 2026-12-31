import Link from "next/link";
import { pageMetadata, canonical, breadcrumbs } from "../lib/seo";
import StructuredData from "../components/structured-data";
import ToolIntro from "../components/tool-intro";
import WorldQuiz from "./world-quiz";
import { gameRoutesEnabled } from "@/features/games/config/release";
import {previewInputVariant} from "@/features/games/geography/input-variants";

export const metadata = pageMetadata("Verdensquiz – hvor mange land kan du?", "Test geografikunnskapene med en quiz om land i verden eller velg et kontinent. Spill med navn eller på kartet.", "/verdensquiz");

export default async function Page({ searchParams }: { searchParams: Promise<{ modus?: string | string[]; fra?: string | string[]; inputTest?:string|string[] }> }) {
  const { modus, fra, inputTest } = await searchParams;
  return <>
    <StructuredData data={{ "@graph": [
      { "@type": "Game", "@id": canonical("/verdensquiz") + "#game", name: "Land for land",
        description: "Geografiquiz med land i verden og kontinenter.", url: canonical("/verdensquiz"), inLanguage: "nb" },
      breadcrumbs([{ name: "Verktøy", path: "/" }, { name: "Land for land", path: "/verdensquiz" }]),
    ] }} />
    <WorldQuiz key={(modus === "dagens" ? "daily" : "world")+previewInputVariant(inputTest,process.env)} inputVariant={previewInputVariant(inputTest,process.env)} initialDaily={modus === "dagens"}
      showArcadeLink={fra === "arkade" && gameRoutesEnabled(process.env)} />
    <ToolIntro title="Slik spiller du Land for land">
      Velg hele verden eller et kontinent. Skriv landnavn på norsk eller engelsk, eller velg kartquizen og finn landet på kartet. Du kan også prøve dagens utfordring og sammenligne tellende resultater på topplisten.
      {gameRoutesEnabled(process.env) && <Link href="/spill" prefetch={false}>Utforsk flere spill →</Link>}
    </ToolIntro>
  </>;
}
