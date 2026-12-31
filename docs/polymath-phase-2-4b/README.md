# Polymath · fase 2.4B

Polymath er et konfigurerbart arbeidsnavn. Spillflaten følger den eksisterende forhåndsvisningsporten. Den er stengt i produksjon.

## Dagsutfordringer

I dag viser de to eksisterende spillmotorene og lenker direkte til dagsmodus. Numerix beholder katalog, startskjerm, klokke, hint og regnehistorikk. Land for land beholder den offentlige dagsutfordringens utvalg, svarmotor, kart og registrering av tellende forsøk. Datoer og identifikatorer følger UTC. Numerix bruker eksisterende v1/v2-overgang 1. februar 2027.

Et påbegynt Numerix-brett beholder datoen sin gjennom midnatt og ved navigasjon i samme økt. Geografirunden beholder også startdatoen. Et resultat etter UTC-midnatt kan gi eksisterende grunn-XP etter spillreglene, men får ingen dagsbonus eller dagsrekke for den gamle utfordringen. Geografiens eksisterende topplistekrav og frist beholdes. Et avbrutt forsøk gir ingen dagsbonus. Etter oppdatering av siden følger Numerix eksisterende regler for avbrutte forsøk og tidsrekorder. Geografirunden kan startes på nytt etter gjeldende forsøksregler.

## Dagsrekke og belønning

Én kvalifisert dagsfullføring i ett spill øker dagsrekken én gang per UTC-dag. I dag og i går kan være siste aktive dag. Etter en hel dag uten kvalifisert fullføring starter neste rekke på én. Beste rekke og antall aktive dager beholdes. Ingen automatisk gjenoppretting eller ekstra XP for begge spill.

Den autoritative `applyEvent`-funksjonen betaler eksisterende grunn-XP og inntil 5 ekstra XP per kvalifisert spill per UTC-dag. Strategitips i Numerix er tillatt. Konkrete hint og vist løsning gir null XP og teller ikke for dagsrekken. Geografi krever minst åtte riktige førstesvar og et tellende dagsforsøk avsluttet samme UTC-dag. Eksisterende regler for grunn-XP, omfangsbonuser og prestasjoner beholdes. Sju aktive dager teller alle ulike UTC-dager med positiv XP, også øving, og følger sin eksisterende definisjon.

## Lagring og sletting

Standard er minne i den åpne økten. Den eksisterende spillprofilen kan lagres lokalt etter samtykke. Dagskalender og dagsrekke har et eget valg under innstillingene og krever at spillprofilen er aktivert. Ved aktivering kan tilgjengelige dagsresultater fra den åpne økten følge med. Uten dette valget lagres ingen nye detaljer eller rekkehistorikk fra kalenderen. Den eksisterende progresjonsmotoren beholder dagens dedupliseringsdata for å beskytte XP.

Kalenderen lagrer versjon 1 som et valgfritt felt i den eksisterende versjon 2-progresjonen. Inntil 400 dager med korte sammendrag beholdes. Samlet rekke, beste rekke og antall dager bevares når eldre detaljer fjernes. Kortene inneholder tid, poengsummer, eventuell hjelp, tildelt XP og prestasjonsreferanser, uten landlister eller regnesteg. Manglende eldre detaljer vises ikke som resultater. Uten samtykke kan enkelte dagstatuser fortsatt vises fra den eksisterende progresjonen.

Lokal progresjon bruker Web Locks og lagringshendelser mellom faner. Ved ukjent eller skadet progresjon bevares rådataene. Hvis sikker lagring ikke støttes, beholdes fremdrift i økten. Slå av kalenderlagring for å slette kalenderfeltet og det egne samtykket. Slå av spillprofilen eller nullstill den for å slette profil, progresjon og kalenderens samtykke. Geografihistorikk og mestring har egne valg. Økonomidata berøres ikke.

## Deling

Nordisk redaksjonell følger den godkjente A-komposisjonen med original illustrasjon og lokale Noto-fonter. Canvas og PNG-koding lastes først ved deling. Kvadrat er 1080 × 1080, høydeformat 1080 × 1920. Kort og tekst bruker faste formuleringer og avgrensede tall. Navn, oppgaveverdier, løsninger, land og interne ID-er eksporteres ikke.

Deling skjer etter et aktivt valg. Native fildeling tilbys når nettleseren støtter den aktuelle PNG-filen. Ellers kan spilleren lagre bildet eller kopiere resultattekst. Utfordringslenker tilbys ikke mens de offentlige rutene er stengt. Demonstrasjonen har bare fiktive data og deaktiverer native deling. Den bruker ingen spillprofil eller progresjonslagring.

## Kontroll og aktivering

Den beskyttede demonstrasjonen finnes på `/spill/daglig-demo` med tolv scenarioer og simulerte UTC-datoer. Vanlig spill inneholder ingen simuleringskontroller. Den eksisterende porten returnerer 404 i produksjon. Offentlig aktivering krever en egen godkjent utgivelse, kontroll av offentlige destinasjoner før lenkekopiering aktiveres, og uavhengig beta-QA.

Kjør `node --test tests/daily-sharing.test.mjs tests/progression-balance.test.mjs` for reglene. `tests/daily-sharing-browser.cjs` kjører lokale Chromium-reiser mot en lokal server og simulerer toppliste-API-et. Sett eventuelt `CAPTURE_DIR` til en mappe for skjermbilder og eksempel-PNG-er. Eksempler ligger i [examples](examples/) og skjermbilder i [screenshots](screenshots/).

Fysisk mobil, faktisk deling til en ekstern app, skjermleser og Safari krever egen kontroll. PNG-nedlasting og systemdeling avhenger av nettleserens støtte og sikker kontekst. Ingen nye analysetjenester eller infrastruktur er lagt til.

## Målt kostnad

Begge versjoner ble bygget med samme lokale Next.js-oppsett. Tabellen viser differansen i gzip-byte for rutens valgte klient- og stilfiler fra produksjonsmanifestene. Målingen inkluderer grunnpakken, men utelater bilder, fonter og den utsatte kortgeneratoren.

| Rute | JavaScript | CSS |
| --- | ---: | ---: |
| I dag | +6 921 B | +774 B |
| Numerix | +5 895 B | +774 B |
| Land for land | +5 788 B | +774 B |
| Min profil | +8 143 B | +774 B |

Et syntetisk eksempel med 400 dager og to resultater per dag øker ukomprimert JSON-progresjon fra 209 til 86 315 byte. Kortillustrasjonen og fontene lastes ved deling. Sammenligningen kan gjentas med `node tests/daily-sharing-costs.cjs <grunnlagsmappe> <arbeidsmappe>` etter lokale bygg av begge versjoner.


## Verifisering

TypeScript, ESLint, produksjonsbygg og de fokuserte enhetstestene er kjørt lokalt. Chromium dekker begge ekte spillinnganger, oppdatering av profil og kalender, to faner, gjenåpning, fem skjermbredder, lyst og mørkt tema, samt eksport av begge PNG-formatene. De eksisterende profil-, progresjons- og geografitestene er også kjørt lokalt. Topplistekall i de aktuelle nettlesertestene er simulert.

En lokal WebKitGTK 2.54.3-kontroll verifiserte rutene, oppstart av Numerix og generering av et kvadratisk resultatkort. Safari og native deling er ikke verifisert.

Lokale skjermer i [screenshots](screenshots/) omfatter ny og tilbakevendende spiller, delvis og fullført dag, kalender, rekke, feiring, mobil og mørk modus. [Eksempelbilder](examples/) er laget med fiktive resultater.

Løsningen er klar for uavhengig beta-QA. Safari, fysisk mobil, skjermlesere og faktisk systemdeling til en ekstern app gjenstår. Offentlig aktivering er ikke gjennomført.
