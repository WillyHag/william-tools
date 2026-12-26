import { pageMetadata, canonical, breadcrumbs } from "../lib/seo";
import StructuredData from "../components/structured-data";
import ToolIntro from "../components/tool-intro";
import Planner from "./planner";

export const metadata = pageMetadata("Budsjettkalkulator – lag ditt eget månedsbudsjett", "Lag et månedsbudsjett med inntekter, utgifter og sparemål. Prøv scenarioer og lagre tallene lokalt.", "/budget");

export default function Page() {
  return <>
    <StructuredData data={{ "@graph": [
      { "@type": "WebApplication", "@id": canonical("/budget") + "#app", name: "Budsjettplanlegger",
        description: "Lag et månedsbudsjett med inntekter, utgifter og sparemål. Prøv scenarioer og lagre tallene lokalt.", url: canonical("/budget"), inLanguage: "nb", author: { "@id": "https://www.williamhagen.no/#person" } },
      breadcrumbs([{ name: "Verktøy", path: "/" }, { name: "Budsjettplanlegger", path: "/budget" }]),
    ] }} />
    <h1 className="mx-auto w-full max-w-5xl px-5 pt-5 text-2xl font-semibold text-[#171916]">Budsjettplanlegger</h1>
    <Planner />
    <ToolIntro title="Slik fungerer Budsjettplanlegger">Legg inn nettoinntekt og månedlige utgifter. Differansen viser overskudd eller underskudd. Du kan opprette sparemål og sammenligne scenarioer. Budsjettet lagres i nettleseren, og du kan eksportere en sikkerhetskopi.</ToolIntro>
    <p className="mx-auto w-full max-w-5xl px-5 pb-6 text-sm"><a className="underline" href="https://www.williamhagen.no/personlig-okonomi-mister-kontroll">Les om personlig økonomi og budsjettkontroll</a></p>
  </>;
}
