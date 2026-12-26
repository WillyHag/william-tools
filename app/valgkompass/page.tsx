import { pageMetadata, canonical, breadcrumbs } from "../lib/seo";
import StructuredData from "../components/structured-data";
import ToolIntro from "../components/tool-intro";
import Compass from "./compass";

export const metadata = pageMetadata("Valgkompass – sammenlign alternativer", "Sammenlign to alternativer i en beslutningsmatrise. Vekt kriterier og se hvordan vurderingene påvirker resultatet.", "/valgkompass");

export default function Page() {
  return <>
    <StructuredData data={{ "@graph": [
      { "@type": "WebApplication", "@id": canonical("/valgkompass") + "#app", name: "Valgkompass",
        description: "Sammenlign to alternativer i en beslutningsmatrise. Vekt kriterier og se hvordan vurderingene påvirker resultatet.", url: canonical("/valgkompass"), inLanguage: "nb", author: { "@id": "https://www.williamhagen.no/#person" } },
      breadcrumbs([{ name: "Verktøy", path: "/" }, { name: "Valgkompass", path: "/valgkompass" }]),
    ] }} />
    
    <Compass />
    <ToolIntro title="Slik fungerer Valgkompass">Gi hvert kriterium en vekt og vurder begge alternativene fra 1 til 5. Resultatet er et vektet gjennomsnitt. Prøv for eksempel å sammenligne to bosteder etter pris, reisetid og plass.</ToolIntro>
  </>;
}
