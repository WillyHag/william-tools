import { AnalyticsSettingsButton } from "../components/analytics-ui";
import { pageMetadata } from "../lib/seo";

export const metadata = {
  ...pageMetadata("Personvern", "Slik håndteres lokale data og valg for besøksanalyse.", "/personvern"),
  robots: { index: false, follow: true },
};

export default function PrivacyPage() {
  return <article className="wrap folio reading" style={{ paddingBlock: "3rem", lineHeight: 1.65 }}>
    <h1>Personvern</h1>
    <p>Nettsidene drives personlig av William H. Breivik, som er behandlingsansvarlig. Kontakt <a href="mailto:kontakt@williamhagen.no">kontakt@williamhagen.no</a> ved spørsmål om personvern eller dine rettigheter.</p>
    <h2>Lokale økonomidata</h2>
    <p>Min økonomi lagrer tall og navn du skriver inn i nettleseren. Du kan eksportere en sikkerhetskopi. Økonomiinnholdet sendes ikke til besøksanalyse.</p>
    <h2>Besøksanalyse</h2>
    <p>Hvis besøksanalyse er aktivert og du samtykker, brukes Google Analytics til å måle sidevisninger og utvalgte handlinger for å forbedre innhold og verktøy, som opprettelse av et budsjett eller start av en quiz. Applikasjonens målehendelser inneholder ikke beløp, navn eller fritekst fra verktøyene.</p>
    <p>Analysen bygger på samtykke og bruker informasjonskapsler for nettleserøkten. Google mottar tekniske opplysninger ved tilkobling, blant annet IP-adresse og pseudonyme identifikatorer. Jeg bruker statistikken kun til å forstå og forbedre nettstedet og verktøyene, aldri til annonsering eller markedsføring.</p>
    <p>Google kan behandle opplysninger utenfor EØS. For overføringer til Google LLC i USA som omfattes av selskapets sertifisering under EU–US Data Privacy Framework, gjelder EU-kommisjonens beslutning om tilstrekkelig beskyttelsesnivå. For andre overføringer kan blant annet EUs standardavtalevilkår brukes. Les mer om <a href="https://business.safety.google/adsdatatransfers/">Googles overføringsgrunnlag</a>.</p>
    <p>Du kan trekke samtykket tilbake ved å endre analysevalget. Tilbaketrekking påvirker ikke lovligheten av behandling før tilbaketrekkingen.</p>
    <p>Bruker- og hendelsesdata i Analytics har to måneders oppbevaring uten automatisk fornyelse. Aggregerte rapporter kan beholdes lenger. Du kan be om innsyn, retting eller sletting og klage til <a href="https://www.datatilsynet.no/">Datatilsynet</a>.</p>
    <AnalyticsSettingsButton />
    <p>Valget lagres lokalt for dette domenet. Du kan også fjerne nettstedsdata i nettleseren. Det kan slette lokalt lagrede økonomidata, så ta sikkerhetskopi først.</p>
    <h2>Land for land</h2>
    <p>Ved start av dagens utfordring brukes informasjonskapselen quiz-browser for å skille første forsøk fra øving. Den kan lagres i opptil ett år. Forsøk registreres i inntil 48 timer. Ved innsending til topplisten lagres navnet du velger og resultatet. Spillresultater kan også lagres lokalt.</p>
    <h2>Drift</h2>
    <p>Nettsidene leveres av Vercel. Tekniske forespørsler kan behandles for å levere og sikre tjenesten.</p>
    <p><a href="https://policies.google.com/privacy">Googles personvernerklæring</a> · <a href="https://vercel.com/legal/privacy-policy">Vercels personvernerklæring</a></p>
  </article>;
}
