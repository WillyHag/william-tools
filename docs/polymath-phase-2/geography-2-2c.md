# Fase 2.2C · Geografisk mestring og tilpasset øving

## Flater

Land for land lenker til `/spill/land-for-land/mestring` og `/spill/land-for-land/oving`. Min profil viser en kompakt oppsummering. Kartet bruker eksisterende geometri, utsnitt, zoom og panorering. Landliste og søk gir et tastaturtilgjengelig alternativ. Kartplassering via landlisten i øving regnes som hjelp. De fiktive profilene åpnes med `?demo=ny`, `?demo=underveis` eller `?demo=erfaren` på kartet og øvingssiden. De bruker kun konstruerte data i minnet og nullstilles ved navigasjon. Alle rutene følger den eksisterende forhåndsvisningsporten.

## Mestring

Tre ferdigheter holdes atskilt. Fri gjenkalling kommer fra innskriving i hovedspillet. Navngivning på kart kommer fra tilpasset øving med markert land. Kartplassering kommer fra kartspill og tilpasset kartøving. En samlet profil teller bare land mestret i både fri gjenkalling og kartplassering. Navngivning på kart vises separat.

Første uhjulpne, eksplisitte svar per land, ferdighet og UTC-dag teller. En feil før et riktig svar i samme oppgave teller som feil. Presentasjon, hopp over, hjelp og utelatte land gir ingen selvstendig evidens. Forlatte runder og eldre øvingsutvalg fra hovedspillet holdes utenfor. Et avsluttet hovedspill kan bidra med eksplisitte svar også når runden ble avsluttet tidlig. Tilpasset øving registreres først når sekserunden er fullført. Fri gjenkalling får ingen beregnet svartid.

Høyeste oppfylte nivå brukes.

| Nivå | Regel | Repetisjon forfaller etter siste tellende dag |
| --- | --- | --- |
| Ikke utforsket | Ingen tellende dager | Ingen dato |
| Under læring | Minst én dag | 1 dag |
| På vei | Minst 3 dager og minst 67 % riktige | 3 dager |
| God kontroll | Minst 5 dager og minst 80 % riktige | 7 dager |
| Mestret | Minst 8 dager, minst 90 % riktige, minst 7 dager mellom første og siste, og tre siste riktige | 30 dager |

Fire av fem riktige dager gir God kontroll. Ett treff gir Under læring. Åtte riktige over åtte dager gir Mestret. En ny feil kan endre nivået. Tid alene endrer ingen nivåer. Endring i treffandel sammenligner de tre første og tre siste dagene når minst seks finnes. Dette er produktregler som bør evalueres i bruk, uten vitenskapelig validering.

## Tilpasset øving

Seks ulike land velges innen valgt område og ferdighet. Utvalget prioriterer opptil to land med feil, ett med lavt nivå, ett med lite grunnlag, ett med forfalt repetisjon og ett uprøvd land. Ledige plasser fylles med uprøvde eller andre land. Feilandel og siste feil påvirker rekkefølgen. En varierende startverdi og nedprioritering av forrige økt gir variasjon. Et land valgt fra kartdetaljene får første plass. En ny spiller får uprøvde land. Svar med hjelp gir ingen selvstendig mestring. Resultatet viser nivåøkning og ny mestring fra denne økten. En ny prøve samme dag kan gi øving uten nivåendring. Øving sender ingen topplisteresultater.

## Lagring og sletting

Valget under Min profil → Innstillinger er av som standard og uavhengig av profil, eldre rekorder og detaljert historikk. Uten valg beholdes mestring i minnet mens spillflaten er åpen. Ved aktivering lagres også denne øktens sammendrag. En egen avkrysning kan importere validerte observasjoner fra den allerede aktiverte detaljhistorikken, maksimalt 50 runder. Rekordsammendrag uten landobservasjoner gir ingen importerte resultater.

`polymath-geography-mastery-v1` inneholder versjon, land-ID, ferdighet, samlet antall dager og riktige, de tre første og inntil 32 siste dagsresultatene samt inntil 256 hendelses-ID-er. Antall dager og treff beholdes når råhistorikken rullerer. Siste dato hindrer gjentatt telling også etter at en ID har falt ut. Hendelser eldre enn siste registrerte dag for landet ignoreres. Import sorteres etter dag. Ved mer enn 1 024 hendelser i økten avvises import til siden er lastet på nytt. Ukjent eller ugyldig lagring beholdes til eksplisitt sletting. Web Locks brukes ved skriving der det finnes. Uten Web Locks kan samtidige faner konkurrere om siste skriving.

Sletting av mestring fjerner bare mestringskopien og øktens mestring. Sletting av detaljert geografihistorikk fjerner også mestring og slår av dens lagring, slik at importerte observasjoner ikke blir liggende avledet. Andre spill, profil og økonomiverktøy berøres ikke.

## Senere progresjon

`MasteryEvent` har versjon, stabil hendelses-ID, UTC-dag, ferdighet og eksplisitte svar. `applyMastery` er en ren, idempotent lesemodell. `GeoRound` beholder eksisterende fullføringsgrense og egnethetsflagg. En senere fase kan konsumere separate fullføringshendelser etter egen regelversjon og deduplisering. Mestring gir ingen XP, prestasjoner eller konkurranserangering. Ingen historisk XP tildeles.

## Kontroll

`tests/geography-mastery.test.mjs` dekker terskler, feil, utestede land, avbrudd, duplikater, ferdighetsgrenser, avgrensning og utvalg. `tests/geography-mastery-browser.mjs` bruker lokal forhåndsvisning og syntetiske profiler. Sett `SCREENSHOT_DIR` for skjermbilder. Ressursmåling og lagringsstørrelser beskrives i PR-en.

Fysiske skjermtastaturer og faktisk læringseffekt er ikke målt. Gjennomfør en liten frivillig spilltest av kartforståelse og repetisjon før videre publisering.

## Ressursmåling

Lokale produksjonsbygg av `8a934b3` og denne fasen ble målt med nye Chromium-kontekster. Tabellen viser komprimerte responskropper i byte uten HTTP-hoder etter nettverksro. Kartfilen er uendret. Målingen gjelder første sidevisning.

| Rute | JS før | JS etter | CSS før | CSS etter | Kartfil etter |
| --- | ---: | ---: | ---: | ---: | ---: |
| I dag | 151 391 | 153 123 | 15 226 | 15 955 | 0 |
| Min profil | 156 566 | 158 957 | 15 226 | 15 955 | 0 |
| Land for land | 169 511 | 172 425 | 16 943 | 17 672 | 232 879 |
| Mestringskart | – | 160 220 | – | 15 955 | 232 879 |
| Tilpasset øving | – | 163 974 | – | 15 955 | 0 |

Kartfilen lastes når øvingsøkten starter. Målingen kan gjentas med `scripts/measure-geography-mastery.mjs` mot en lokal forhåndsvisning. Målingen omfatter ikke feltdata eller brukeropplevd lastetid.

Syntetisk lagring målt som UTF-8 JSON er 40 byte for ny spiller, 159 020 byte for den ujevne profilen og 344 274 byte for den erfarne profilen. En stresstest med alle 197 land, tre ferdigheter og 40 dager brukte 784 040 byte. Nettleserens kvoteregnskap kan avvike fra UTF-8-størrelsen. Ved kvotefeil beholdes resultatene i minnet.
