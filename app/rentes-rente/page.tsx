import Link from "next/link";
import StructuredData from "../components/structured-data";
import { pageMetadata, breadcrumbs, canonical } from "../lib/seo";
import Calculator from "./calculator";
import "./compound.css";

const path = "/rentes-rente";
const description =
  "Se hva månedlig sparing kan bli verdt med rentes rente. Finn månedsbeløpet du trenger, sammenlign fondsgebyrer og se verdien i dagens kroner.";
export const metadata = pageMetadata("Rentes rente-kalkulator – beregn sparing", description, path);

export default function Page() {
  return (
    <div className="wrap compound-page">
      <StructuredData
        data={{
          "@graph": [
            {
              "@type": "WebApplication",
              "@id": canonical(path) + "#kalkulator",
              url: canonical(path),
              name: "Rentes rente-kalkulator",
              description,
              inLanguage: "nb",
              applicationCategory: "FinanceApplication",
              operatingSystem: "Alle med nettleser",
            },
            breadcrumbs([
              { name: "Verktøy", path: "/" },
              { name: "Rentes rente-kalkulator", path },
            ]),
          ],
        }}
      />
      <Calculator />
      <article className="compound-guide" id="regnemate">
        <h2>Hva er rentes rente?</h2>
        <p>
          Når avkastningen blir stående, kan den selv gi avkastning. Med 100 000 kr og 7 % årlig avkastning
          får du 7 000 kr det første året. Neste år beregnes 7 % av 107 000 kr. Da blir avkastningen 7 490 kr.
          De ekstra 490 kronene er rentes rente.
        </p>
        <h3>Hvordan beregnes rentes rente?</h3>
        <p>
          Uten nye innskudd eller gebyrer ganger du startbeløpet med 1 pluss årssatsen for hvert år. I
          eksempelet blir det 100 000 × 1,07² = 114 490 kr etter to år.
        </p>
        <p>
          Kalkulatoren bruker effektiv årlig avkastning før gebyr. Månedsrenten er (1 + årssatsen)
          <sup>1/12</sup> − 1, med satsen som desimaltall. Ved 7 % årlig blir det omtrent 0,5654 % per måned.
          Vi bruker hele presisjonen i beregningen.
        </p>
        <h3>Hvordan virker kalkulatoren?</h3>
        <p>
          Startkapitalen er med fra første dag. Vanlige og ekstra innskudd ved månedsstart får avkastning og
          gebyr samme måned. Ved månedsslutt kommer de etter begge. Velger du å øke sparingen årlig, øker det
          faste beløpet første gang i måned 13.
        </p>
        <p>
          Totalt innskutt inkluderer startkapitalen. Samlet avkastning er endringen utover innskuddene etter
          gebyrer. Beløp vises normalt i hele kroner. Nødvendig månedssparing rundes opp til nærmeste øre.
          Regnestykkene er før skatt.
        </p>
        <h3>Hva betyr tid og månedlig sparing?</h3>
        <p>
          Med 500 kr ekstra hver måned i 30 år setter du inn 180 000 kr mer. Ved 7 % årlig avkastning,
          innskudd ved månedsslutt og null gebyr blir forskjellen omtrent 584 726 kr. De første innskuddene
          har lengst tid til å vokse.
        </p>
        <h3>Hva betyr inflasjon?</h3>
        <p>
          Øker prisene med 2 % i året, må du ha 102 kr om ett år for å kjøpe det som koster 100 kr i dag. Vi
          deler fremtidig verdi på samlet prisvekstfaktor for å vise kjøpekraften. Med høyere inflasjon enn
          avkastning etter gebyr blir realavkastningen negativ.
        </p>
        <h3>Hvor mye betyr fondsgebyrer?</h3>
        <p>
          Et gebyr reduserer både saldoen og beløpet som kan gi avkastning senere. Vi trekker en andel etter
          hver måneds vekst. Andelen er 1 − (1 − årlig gebyrsats)<sup>1/12</sup>. Ved null avkastning koster
          et gebyr på 1 % dermed 1 000 kr det første året på 100 000 kr uten nye innskudd.
        </p>
        <p>
          I sammenligningen er tapt vekst forskjellen mot sparing uten gebyr, fratrukket selve gebyrene. Ved
          negativ avkastning kan også den tapte veksten være negativ.
        </p>
        <h3>Vanlige spørsmål</h3>
        <details>
          <summary>Hva skjer hvis jeg tar en sparepause?</summary>
          <p>
            Faste innskudd stopper i de valgte månedene. Ekstra innskudd går som planlagt. Pengene som
            allerede er investert, kan fortsatt øke eller falle i verdi.
          </p>
        </details>
        <details>
          <summary>Hvordan leser jeg grafen?</summary>
          <p>
            Trykk eller dra i grafen. Du kan også bruke piltastene, Home og End. Page Up og Page Down hopper
            ett år i månedsgrafen. «Tabell» viser utviklingen år for år.
          </p>
        </details>
        <details>
          <summary>Kan jeg stole på sluttverdien?</summary>
          <p>
            Den er et regneeksempel med jevn avkastning. I virkeligheten varierer markedet, og rekkefølgen på
            gode og dårlige år påvirker resultatet når du setter inn penger underveis.
          </p>
        </details>
        <details>
          <summary>Blir tallene mine lagret?</summary>
          <p>
            Regnestykkene skjer i nettleseren. Vi lagrer ikke beløpene eller sender dem videre. I{" "}
            <Link href="/budget">budsjettet</Link> og{" "}
            <Link href="/min-okonomi/sparemaal">Sparemål i Min økonomi</Link> kan du selv planlegge hvor mye
            du har råd til å spare.
          </p>
        </details>
        <p className="sources">
          Les mer om{" "}
          <a href="https://home.csulb.edu/~okoroste/instr_materials/lecturesSTAT485.pdf">
            likeverdige renter hos CSULB (PDF)
          </a>
          ,{" "}
          <a href="https://www.ssb.no/priser-og-prisindekser/konsumpriser/artikler/hva-er-inflasjon/">
            inflasjon hos SSB
          </a>{" "}
          og{" "}
          <a href="https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/updated">
            fondskostnader hos Investor.gov
          </a>
          .
        </p>
      </article>
    </div>
  );
}
