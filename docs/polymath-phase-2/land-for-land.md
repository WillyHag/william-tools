# Land for land i Polymath

## Integrasjon og publisering

`/spill/land-for-land` bruker den samme `WorldQuiz`, kartkomponenten, landlisten og reglene som `/verdensquiz`. Parameteren `?modus=dagens` åpner dagens utfordring. Den integrerte visningen bruker Polymaths tema og navigasjon. Den offentlige quizen og `/verdensquiz/toppliste` beholder sine adresser og sin kanoniske oppførsel.

Spillflatene er tilgjengelige i utvikling og på Vercel Preview. Produksjon avviser spillrutene også hvis koden senere blir slått sammen. Ved en fremtidig godkjenning bør en egen publiseringsendring åpne rutene og oppdatere navigasjon, metadata og sitemap samlet. Bekreft først offentlig quiz, daglig integritet og toppliste i et isolert miljø. Ingen produksjonsdata eller innsendingsregler endres her.

## Historikk og personvern

«Husk resultatene mine» styrer de eksisterende rekordnøklene. Detaljert historikk krever et eget, frivillig valg og bruker bare `polymath-geography-history-v1`. Uten samtykke beholdes nye runder i spillflatens minne. Aktivering lagrer bare fremtidige runder. Avslåing sletter den egne kopien og øktens geografihistorikk. Numerix, økonomidata og offentlig toppliste har egne lagringsgrenser. Ingen data sendes automatisk til topplisten. Dagens eksisterende startkontroll beholdes.

Modellen i `features/games/geography/history.ts` validerer versjon, regler, land-ID-er og tall, dedupliserer på runde-ID og beholder høyst 50 runder. Ukjente versjoner bevares til brukeren sletter dem. Lagringsfeil lar spillet fortsette i minnet. Gamle rekorder vises fra sine opprinnelige nøkler. De omgjøres ikke til historiske runder.

En runde har modus, område, start og slutt i UTC, varighet med eventuelle tidsstraffer, aktiv tid uten pauser eller tidsstraffer, antall tilgjengelige og riktige land, feilvalg, sluttstatus, hjelp, rekord- og fremtidig XP-egnethet. Observasjoner bruker stabile land-ID-er og UTC-dato. Kartet registrerer presentasjon, identifikasjon, eksplisitt feilvalg og hopp over. Målt svartid gjelder bare et presentert kartmål uten pause. Fri innskriving registrerer gjenkalling, og øving registrerer assistert gjenkalling. Tid mellom frie svar er ingen individuell svartid. Et land uten observasjon er ikke forsøkt og teller ikke som feil.

## Rekorder og resultater

Sammenligning krever samme regelversjon, modus, område, antall tilgjengelige land og hjelpenivå. Dagens utfordring sammenlignes bare innen samme UTC-døgn. Egnethet følger eksisterende kontroll for dagens utfordring. Øving og forlatte runder er ikke rekordegnet. For delvise runder teller flest riktige land. For fullførte runder kan raskeste tid sammenlignes. De gamle rekordene kan ha ulike beste poeng og tider fra forskjellige runder. De vises med dette forbeholdet.

## Grunnlag for fase 2.2C

Lag en egen lesemodell fra validerte observasjoner. Skill landnavn fra geografisk plassering. Flagg og hovedsteder trenger egne fremtidige ferdigheter og egne observasjoner. Vis dekning og usikkerhet før det finnes tilstrekkelige data. Ikke behandle utelatte navn som feil. En fremtidig øvingsøkt kan bruke seks land og velge dem fra faktiske observasjoner. Fullt mestringskart, poengmodell og adaptiv øving ligger utenfor denne fasen.

## Grunnlag for fase 2.3

`xpEligible` markerer en fullført, uassistert og rekordegnet runde som kandidat for senere vurdering. Hendelsesgrensen er `onRound` med stabil ID. Ingen XP tildeles her. Ved senere kalibrering kan faktisk aktiv tid, fullføringsgrad, modus, feilvalg og vanskelighetsgrad sammenlignes med Numerix. Vurder seks land i geografi mot fem oppgaver i Numerix ut fra engasjementstid og fullføringsvanskelighet. Skill XP fra ferdighetsvurdering og bruk idempotens på runde-ID før tildeling.

## Kontroll

Kjør TypeScript, ESLint og testene for quiz, geografihistorikk og Numerix. Nettlesertesten `tests/geography-platform-browser.mjs` bruker simulert toppliste. Skjermbilder ligger under `screenshots/geography/`. Kart- og historikktestene for den offentlige quizen kjøres separat. Produksjonsbygget kan startes lokalt med forhåndsvisningsmodus for å kontrollere spillrutene.

## Ressursmåling

Lokale produksjonsbygg av godkjent utgangspunkt `6bf0013` og integrasjonen ble målt i Chromium med ny nettleserkontekst per rute. Tallene er komprimerte responskropper i byte, uten HTTP-hoder. Målingen dekker JavaScript og CSS etter nettverksro. Kartfilen er den samme i begge bygg.

| Rute | JavaScript før | JavaScript etter | CSS før / etter | Kartforespørsler før / etter |
| --- | ---: | ---: | ---: | ---: |
| I dag | 146 207 | 150 258 | 14 156 / 14 534 | 0 / 0 |
| Arkade | 146 207 | 150 258 | 14 156 / 14 534 | 0 / 0 |
| Numerix | 172 569 | 176 520 | 14 156 / 14 534 | 0 / 0 |
| Offentlig quiz | 196 173 | 202 569 | 19 691 / 19 691 | 1 / 1 |
| Integrert quiz | — | 166 923 | — / 16 251 | — / 1 |

Kartforespørselen var 232 879 byte i begge bygg. Spillflaten får noe mer klientkode for historikk og visning. Kartet lastes ikke på I dag, Arkade eller Numerix. Målingen kan gjentas med `scripts/measure-geography-load.mjs` mot en lokal server. Den måler ikke reell brukeropplevd lastetid eller feltdata.

## Begrensninger

Historikken er lokal til nettleseren og kan forsvinne når nettleserdata slettes. Forlatte runder registreres ved navigasjon innen spillflaten. En lukket fane kan avbryte lagring. Tidsmålet for rekorder følger den eksisterende quizklokken med sekundoppløsning. Tid uten manuell pause og målrettet svartid lagres separat når de kan måles. Tid i en bakgrunnsfane kan inngå, så fremtidig kalibrering bør undersøke faktisk engasjement. De første 1 000 observasjonene per runde beholdes. Det finnes ingen mestringsskår, global rangering eller ny XP-tildeling.
