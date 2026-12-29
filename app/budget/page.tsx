import { pageMetadata, canonical, breadcrumbs } from "../lib/seo";
import { FinanceGuide } from "../components/finance-guide";
import StructuredData from "../components/structured-data";
import { FinanceFrame } from "../finance/finance-frame";
import FinanceWorkspace from "../finance/finance-workspace";

export const metadata = pageMetadata("Budsjettkalkulator – lag ditt eget månedsbudsjett", "Lag et månedsbudsjett med inntekter, utgifter og sparemål. Prøv scenarioer og lagre tallene lokalt.", "/budget");

export default function Page() {
  return <>
    <StructuredData data={{ "@graph": [
      { "@type": "WebApplication", "@id": canonical("/budget") + "#app", name: "Budsjettplanlegger",
        description: "Lag et månedsbudsjett med inntekter, utgifter og sparemål. Prøv scenarioer og lagre tallene lokalt.", url: canonical("/budget"), inLanguage: "nb", author: { "@id": "https://www.williamhagen.no/#person" } },
      breadcrumbs([{ name: "Verktøy", path: "/" }, { name: "Budsjettplanlegger", path: "/budget" }]),
    ] }} />
    <FinanceFrame><FinanceWorkspace section="budget"/></FinanceFrame>
    <FinanceGuide topic="budsjett" />

  </>;
}

