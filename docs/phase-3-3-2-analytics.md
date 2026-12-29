# Fase 3.3.2 – måling og produktinnsikt

Undersøkt 29. desember 2026. Ingen nye tjenester er aktivert i produksjon. Tilleggspris for den foreslåtte standardløsningen er 0 kr/måned. Eksisterende hosting og eventuelle fremtidige kommersielle hostingkrav kommer utenom.

## Utgangspunkt

- Begge GitHub-main-grener og publiserte sider ble undersøkt. Ingen analyseintegrasjon eller samtykkemekanisme for analyse ble funnet i kildekoden. På de besøkte forsidesidene ble ingen eksterne analyseskript funnet i dokumentet. Dette utelukker ikke serverlogger eller integrasjoner på andre sider.
- Vercel viste «Enable Web Analytics» for begge prosjekter. Speed Insights viste ingen tilgjengelige målinger i den undersøkte visningen. Ingen innstillinger eller fakturering ble endret. Prosjektene er koblet til Vercel, og verktøyprosjektet viser en eksisterende Upstash-integrasjon for topplisten.
- Search Console har domeneegenskapen williamhagen.no. Begge nettkart er innsendt 26. desember med status Fullført, 7 oppdagede sider på hoveddomenet og 6 på verktøydomenet. Oppdagede sider er ikke det samme som indekserte sider.
- Søkerapporten for 28. september–27. desember viste 37 klikk, ca. 2 330 visninger, 1,6 % CTR og gjennomsnittlig plassering 26. Mobil hadde 26 klikk og 1 041 visninger, datamaskin 9 og 1 287, nettbrett 2 og 4. Søk som «sparerente kalkulator» hadde 188 visninger og ingen klikk. Oversikten viste 23 indekserte og 32 ikke-indekserte sider. Kjernestatistikk for nett hadde ingen data. Tallene gjelder domeneegenskapen samlet.

## Alternativer

| Løsning | Gratisvilkår og egenskaper | Vurdering |
| --- | --- | --- |
| [Vercel Web Analytics](https://vercel.com/docs/analytics/limits-and-pricing) | Hobby 50 000 hendelser/mnd., én måneds rapportvindu, ingen egendefinerte hendelser. Pro har forbruksprising. | Enkel hostingintegrasjon. Hobby er personlig og ikke-kommersiell. Ingen kjøp av ekstra hendelser på Hobby. |
| [Vercel Speed Insights](https://vercel.com/docs/speed-insights/limits-and-pricing) | 10 000 hendelser per rullerende 30 dager delt på team, innsamling stanser ved grensen. Plus kan koste penger. | Kan gi feltdata for LCP, INP, CLS, FCP og TTFB. Ingen aktivering nå. |
| [GA4 Standard](https://support.google.com/analytics/answer/10089681) | Gratis standard uten oppgitt fast sidevisningskvote. Hendelser og egendefinerte hendelser støttes. [Oppbevaring](https://support.google.com/analytics/answer/7667196) kan settes til 2 eller 14 måneder for bruker-/hendelsesdata. Rapporter kan ha terskler og utvalg. | Valgt med aktivt samtykke. Ingen Ads-kobling, annonsepersonalisering eller Google-signaler. Én nettstrøm kan brukes på begge domener. |
| [Search Console](https://developers.google.com/search/docs/monitor-debug/search-console-start) | Gratis søkevisninger, klikk, søk, sider, enheter og indeksering. Domeneegenskap dekker underdomener. | Beholdes for organisk søk. Måler ikke produktbruk eller besøk utenfor Google-søk. |
| [Microsoft Clarity](https://learn.microsoft.com/en-us/clarity/faq) | Gratis uten trafikkgrense, hendelser og opptak/varmekart. | Utelatt fordi opptak og varmekart er uegnet for økonomiverktøyet. |
| [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/faq/) | Gratis side- og ytelsesmåling, seks måneders tilgang. Ingen egendefinerte hendelser via støttet beacon. Omtrentlige besøk uten varig besøks-ID. | Lettvektsalternativ for sidevisninger. Ville duplisert GA4 og mangler produktmål. |
| [Umami Cloud](https://umami.is/pricing) | Hobby 100 000 hendelser/mnd., ett nettsted, seks måneder, egne hendelser inkludert. Innsamling pauses ved grensen. Selvdrift krever drift av database og tjeneste. | Relevant alternativ, men gratisdekning for to domener og hosting er ikke bekreftet. Ingen ny infrastruktur. |

Gratisvilkår og personvern må kontrolleres på nytt før aktivering. Vercel Hobby er [ikke kommersiell](https://vercel.com/pricing). Kontoplan og rettigheter ved senere kommersiell bruk må bekreftes av eier. Ingen oppgradering er gjort.

## Implementering

Google Analytics er kodet inn som et valgfritt, avslått alternativ. Når eier senere aktiverer det, kreves uttrykkelig samtykke per domene før skriptet lastes. Valg kan endres fra Personvern. Måling begrenses til kjente ruter og faste hendelsesnavn. URL-parametere, fritekst, beløp og brukernavn sendes ikke som hendelsesdata. Ingen data leses fra økonomilagringen for analyse. Ingen opptak, varmekart eller fingeravtrykk. Kapsler for GA er vertsavgrensede og sesjonsbaserte. Google mottar tekniske tilkoblingsdata og pseudonyme sesjonsidentifikatorer ved samtykke. Ingen kobling av individuelle besøk på tvers av domenene.

Hendelser omfatter produktlenker og eksempelvisning på hovedsiden, opprettelse/import/eksportstart av budsjett, nye scenarioer, sparemål og historikkposter samt start og fullført quiz/kartspill. Fullføring krever alle land. Eksempeløkonomi, valideringsfeil og vanlige gjengivelser teller ikke som nye økonomidata. Eksport måler at nedlasting ble startet. Blokkert analyse skal ikke stoppe verktøyet.

Rapporter kan vise sidevisninger, land, enhets- og nettleserkategorier, kilder og engasjement for samtykkende trafikk. Geografi og unike brukere er estimater. Sesjonskapsler gjør gjenbesøk på tvers av økter upålitelige. Ingen individuell konvertering fra søk til økonomi. Bruk samlede forholdstall for CTA, sidevisninger og opprettede budsjetter. Søkedata i Search Console dekker alle søkebesøk og kan ikke direkte sammenlignes med bare samtykkende trafikk.

## Før eventuell aktivering

1. Eier må vurdere behandlingsgrunnlag, databehandleravtale, overføringer til tredjeland, lagringstid og personvernerklæring. Se [Datatilsynet](https://www.datatilsynet.no/personvern-pa-ulike-omrader/internett-og-apper/bruk-av-informasjonskapsler-og-andre-sporingsteknologier/) og [Nkom](https://nkom.no/internett/informasjonskapsler-cookies). Ekomloven § 3-15 omfatter også lignende teknologier. Vurder separat om quizens funksjonelle kapsel er strengt nødvendig. Dette er en teknisk vurdering, ingen endelig juridisk konklusjon.
2. Opprett eventuelt én gratis GA4 Standard-egenskap og én nettstrøm med hoveddomenet som nettadresse. Bruk samme målings-ID på begge dersom samlet rapport er ønsket. Ikke koble til Ads. Slå av Enhanced Measurement for nettstrømmen, inkludert automatisk skjema-, lenke- og historikkmåling. Slå av Google signals og annonsepersonalisering. Ikke konfigurer kryssdomene-linker eller User-ID. Sett oppbevaring til 2 måneder og slå av automatisk fornyelse. Kontroller Googles vilkår og samtykketekst før aktivering.
3. Først etter separat godkjenning kan eier sette NEXT_PUBLIC_GA_MEASUREMENT_ID og NEXT_PUBLIC_ANALYTICS_ENABLED=true i Vercels produksjonsmiljø og bygge på nytt. Uten begge verdier er løsningen av. Ikke sett dem for preview eller utvikling. Kontroller nettverk med syntetiske data før produksjonsaktivering. Preview og localhost er sperret av vertslisten. Ingen kontoer, avtaler eller betalingsvalg er opprettet i denne fasen.
4. [GA4](https://analytics.google.com/) → Rapporter / Engasjement / Hendelser. Merk eventuelt budget_created som viktig hendelse. [Search Console](https://search.google.com/search-console?resource_id=sc-domain%3Awilliamhagen.no) → Ytelse / Sider, Forspørsler og Enheter. Vercel [hovedside](https://vercel.com/willyhags-projects/williamhagen) og [verktøy](https://vercel.com/willyhags-projects/william-tools) → Speed Insights. [PageSpeed Insights](https://pagespeed.web.dev/) gir laboratorietest og feltdata der trafikken er tilstrekkelig.

## Ukentlig gjennomgang, 10–15 minutter

- 5 min i Search Console. Sammenlign siste 28 dager med forrige periode. Se på klikk, visninger, CTR og sider/søk med mange visninger.
- 5 min i GA4 når aktivert. Se sidevisninger og budget_created, example_explored, quiz_started og quiz_completed. Beregn grove forholdstall med samme periode og husk at dette er hendelser, ikke personer.
- 2–5 min i PageSpeed eller tilgjengelige feltdata. Se etter endringer i LCP, INP og CLS. Laboratorietester kan variere og gir ikke reell INP uten brukerinteraksjon.

## Fase 3.3.2.1 – status 29. desember 2026

- Eier opprettet en separat Analytics-konto. Egenskapen heter William Hagen, med Norge som rapporteringstidssone og NOK som valuta. Eksisterende nettstrøm Hjemmesiden peker til https://www.williamhagen.no. Samme målings-ID er klargjort for begge domener. Det ble ikke opprettet en ekstra strøm.
- Forbedret måling og brukeroppgitte data er slått av. Google-signaler er av, annonsepersonalisering er avslått i alle regioner, og ingen Google Ads-koblinger finnes. Ingen vilkår ble godtatt i denne gjennomgangen.
- Bruker- og hendelsesdata er satt til to måneder. Tilbakestilling ved ny brukeraktivitet er av. Google opplyser at endringer kan bruke 24 timer på å tre i kraft, og at standardrapporter med samlede data i liten grad påvirkes.
- Ingen vilkår for kryssdomene-tilknytning er angitt i Google-taggen. Applikasjonen sender ikke User-ID. Google-taggen er konfigurert med signaler og annonsepersonalisering av.
- Begge Vercel-prosjektene har samme NEXT_PUBLIC_GA_MEASUREMENT_ID og NEXT_PUBLIC_ANALYTICS_ENABLED=false i Production. Ingen av variablene er aktivert i Preview eller Development. Ingen utrulling ble startet.
- Samtykke- og hendelsestestene består lokalt i begge prosjekter. Google-generert trafikk er fortsatt ikke verifisert. Lokal DNS feilet ved kontakt med Google, og isolert Chromium kunne ikke startes i testmiljøet. Ikke aktiver produksjon før en kontrollert nettverkstest er gjennomført.

### Gjenstående kontroller

1. Eier bekrefter behandlingsansvarlig og kontaktpunkt, databehandleravtale og eventuelt overføringsgrunnlag. Fullfør personvernerklæringen og vurder dokumentasjon av samtykke og quizkapselens grunnlag.
2. Bruk en isolert nettleser med syntetiske markører og lokal testfixture som etterligner de tillatte vertsnavnene. Behold produksjonskoden og dens vertsbegrensninger uendret. Fang opp og blokker utgående collect-forespørsler før levering til GA4. Kontroller også Google-taggen, URL, POST-kropp og Referer ved avslag, samtykke, ruteendring og tilbaketrekking. Bruk syntetiske verdier i felter og URL-parametere.
3. Først etter separat godkjenning kan aktiveringsflagget settes til true i Production og en ny produksjonsbygging vurderes.

Se [Datatilsynets samtykkeveiledning](https://www.datatilsynet.no/personvern-pa-ulike-omrader/internett-og-apper/bruk-av-informasjonskapsler-og-andre-sporingsteknologier/), [Googles oppbevaringsveiledning](https://support.google.com/analytics/answer/7667196) og [Googles råd om personopplysninger](https://support.google.com/analytics/answer/6366371).
