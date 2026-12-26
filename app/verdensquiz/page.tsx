import { pageMetadata, canonical, breadcrumbs } from "../lib/seo";
import StructuredData from "../components/structured-data";
import ToolIntro from "../components/tool-intro";
import type { Metadata } from "next";
import PlatformNav from "../components/platform-nav";
import WorldQuiz from "./world-quiz";

export const metadata = pageMetadata("Verdensquiz – hvor mange land kan du?", "Test geografikunnskapene med en quiz om land i verden eller velg et kontinent. Spill med navn eller på kartet.", "/verdensquiz");

export default function Page() {
  return <>
    <StructuredData data={{ "@graph": [
      { "@type": "Game", "@id": canonical("/verdensquiz") + "#game", name: "Land for land",
        description: "Geografiquiz med land i verden og kontinenter.", url: canonical("/verdensquiz"), inLanguage: "nb" },
      breadcrumbs([{ name: "Verktøy", path: "/" }, { name: "Land for land", path: "/verdensquiz" }]),
    ] }} />
    <WorldQuiz />
    <ToolIntro title="Slik spiller du Land for land">Velg hele verden eller et kontinent. Skriv landnavn på norsk eller engelsk, eller velg kartquizen og finn landet på kartet. Du kan også prøve dagens utfordring og sammenligne tellende resultater på topplisten.</ToolIntro>
    <PlatformNav />
  </>;
}
