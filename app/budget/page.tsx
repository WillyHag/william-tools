import { pageMetadata, canonical, breadcrumbs } from "../lib/seo";
import StructuredData from "../components/structured-data";
import ToolIntro from "../components/tool-intro";
import { Ledger } from "../components/illustrations";
import "./budget.css";
import Planner from "./planner";

export const metadata = pageMetadata("Budsjettkalkulator – lag ditt eget månedsbudsjett", "Lag et månedsbudsjett med inntekter, utgifter og sparemål. Prøv scenarioer og lagre tallene lokalt.", "/budget");

export default function Page() {
  return <>
    <StructuredData data={{ "@graph": [
      { "@type": "WebApplication", "@id": canonical("/budget") + "#app", name: "Budsjettplanlegger",
        description: "Lag et månedsbudsjett med inntekter, utgifter og sparemål. Prøv scenarioer og lagre tallene lokalt.", url: canonical("/budget"), inLanguage: "nb", author: { "@id": "https://www.williamhagen.no/#person" } },
      breadcrumbs([{ name: "Verktøy", path: "/" }, { name: "Budsjettplanlegger", path: "/budget" }]),
    ] }} />
    <div className="wrap ledger">
      <header className="tool-heading"><Ledger /><h1>Budsjett<em>planlegger</em></h1></header>
      <Planner />
    </div>
    <ToolIntro title="Slik fungerer Budsjettplanlegger">Legg inn nettoinntekt og månedlige utgifter. Differansen viser overskudd eller underskudd. Du kan opprette sparemål og sammenligne scenarioer. Andre med tilgang til samme nettleserprofil kan lese tallene. Tømmer du nettstedsdata, kan budsjettet gå tapt. Eksporter en sikkerhetskopi og oppbevar den privat. <a className="underline" href="https://www.williamhagen.no/personlig-okonomi-mister-kontroll">Les om personlig økonomi og budsjettkontroll</a></ToolIntro>
  </>;
}
