# Numerix · fase 2.1A

## Oppgaver og generering

Katalogen inneholder 1 000 ulike kombinasjoner av tallsett og mål per nivå, til sammen 4 000. Identiteten består av sorterte starttall, mål og regelversjon. Omstokking gir samme identitet. To like tall er fortsatt egne brikker i spillet.

`scripts/generate-numerix-catalogue.cjs` lager katalogen utenfor nettleseren med en fast tilfeldig startverdi. Skriptet velger fire tall, lager et lovlig mål, undersøker løsninger og godtar bare oppgaver som passer nivået. Det setter også grenser for hvor ofte samme tallsett og mål kan forekomme på hvert nivå. Katalogen lagrer bare fire tall, mål og poeng. Nettleseren søker ikke etter nye oppgaver ved oppstart. Kjør skriptet fra rotmappen med `node scripts/generate-numerix-catalogue.cjs 1000` for å gjenskape katalogen. Endringer i algoritmen krever en ny versjon før en publisert dagsmapping endres.

## Regler og løser

`arithmetic.ts` håndhever heltall, eksakt deling, nullforbud som divisor og en absolutt grense på 1 000 000. Negative mellomresultater er tillatt. `solver.ts` utforsker par og begge retninger for minus og deling. Likeverdige brikker beholder egne ID-er. Løseren slår sammen ombytting og omgruppering av summer og faktorer, inkludert fortegn og nevnere. Den forsøker ikke full algebraisk forenkling. Ulike strategier kan derfor fremdeles oppleves som beslektede.

`board.ts` styrer trekk og angre. `hints.ts` søker fra de faktiske gjenværende brikkene og tar hensyn til valgt brikke. Første hint gir retning, andre peker på et par, tredje viser et lovlig trekk. Ved en blindvei foreslås antall trekk som må angres. Ingen trekk stoppes fordi de leder bort fra målet. Ved fullføring kan spilleren åpne andre løsninger. Spilleren kan kopiere et resultat uten tallene, løsningen, profilnavn eller lenke til forhåndsvisningen.

## Nivåer

`difficulty.ts` samler terskler og tallgrenser. Modellen teller rene løsningsstrukturer og mulige åpninger. Poengsummen legger sammen manglende strukturer opp til fem, manglende åpninger opp til fire, kostnaden for den enkleste rene løsningen og ett poeng når deling er nødvendig. Gange koster ett poeng, deling to, negative mellomresultater to. Absoluttverdi over 50 gir ett ekstra poeng og over 150 gir ytterligere to. Nødvendig deling gir minst middels. Lett er 0–3, Middels 4–6, Vanskelig 7–9 og Ekspert fra 10.

Katalogen utelater mål som allerede finnes blant startbrikkene. Rene løsninger utelater blant annet nøytrale operasjoner og kansellering av like ledd eller faktorer, også i nestede uttrykk. Spilleren kan likevel bruke alle lovlige trekk. Poeng er en heuristikk, og beskriver ikke målt menneskelig vanskelighetsgrad. Se [40 oppgaveeksempler og avvisninger](numerix-examples.md).

Maksimalt antall oppgaver med samme tallsett er 6, 4, 3 og 3 per nivå. Tilsvarende grenser for samme mål er 45, 25, 20 og 15. Grensene kontrolleres i testene.

## Utvalg og dagsoppgave

Øving starter på Lett. Et begrenset minne med de 512 sist viste øvingsoppgavene prioriterer oppgaver som ikke er nylig vist. Hvis alle i katalogen er i minnet, velges den eldste. Et øvingsnivå endres bare av spilleren. Øvings-ID-er er uavhengige av dags-ID-er.

Før 1. februar 2027 UTC beholdes den gamle dagsmappingen og ID-versjon 1. Fra denne datoen bruker versjon 2 den faste rekkefølgen i de første 1 000 Lett-oppgavene med et sprang på 337 dager modulo 1 000. Dette gir 1 000 ulike dager før gjentakelse. En test låser kontrollsummen av denne listen. En senere endring må få ny versjon og en uttrykkelig fremtidig UTC-dato. Tidligere resultater beholder ID-en sin. Ved en eventuell utrulling etter skjæringsdatoen må overgangsplanen vurderes på nytt.

## Hjelp, fremdrift og tid

Hint og vist løsning låser oppgaven til 0 XP og ingen tidsrekord. Låsen beholdes ved angre, omstart og navigasjon i økten. Ved valgt lokal lagring beholdes den også ved ny innlasting. Vist løsning registreres separat når oppgaven fullføres. En ID belønnes høyst én gang. XP er 10, 20, 35 og 50 for de fire nivåene.

Profilen viser uavhengige og assisterte fullføringer, vist løsning, øving og dagsoppgaver, XP, sammenhengende uavhengige fullføringer og gjennomsnittstid. Rekordtidene i profilen gjelder øving uten hjelp. Statistikken teller unike fullførte ID-er, også når en oppgave senere spilles på nytt.

Klokken starter ved første valg av tall, pauses ved skjult fane og når spilleren forlater oppgaven, og fortsetter når oppgaven åpnes igjen i økten. Omstart nullstiller tiden, men beholder hjelpelåsen. Klokken stopper ved siste trekk. Full innlasting forkaster det uferdige brettet og starter en ny økt. Med samtykke beholdes profil, hjelpelåser og nylig viste oppgaver i de eksisterende versjonerte spillnøklene. Uten samtykke lagres ingenting varig. Gamle profiler leses uten å miste resultater.

## Utvidelser

Et nytt modusvalg kan levere en oppgave og en ID til samme brett og sende et resultat til eksisterende progresjon. Nye tidsregler og belønningsregler må defineres før en ny modus innføres. Blitz, Overlevelse, Sprint og Uendelig er ikke implementert.

## Ytelse

Lokale målinger med Node 26 på utviklingsmaskinen. Tidene er gjennomsnitt etter oppvarming og vil variere med maskin og nettleser.

| Måling | Resultat |
| --- | ---: |
| Generering av 4 000 oppgaver | 125,0 s |
| Oppgavevalg | 0,004 ms |
| Løser | 6,499 ms |
| Hint | 0,285 ms |
| Alternative løsninger | 6,620 ms |
| Katalog | 66 391 byte, 17 574 byte gzip |
| Anslått minne per innlest katalog | 413 758 byte |

Kjør `node --expose-gc scripts/benchmark-numerix.cjs` for lokale målinger. Minneanslaget er forskjellen i Node-heap for 30 innleste kopier. Genereringstiden gjelder det separate katalogskriptet.

I den lokale produksjonsbyggingen var summen av gzip-komprimerte innledende skript på `/spill/numerix` 206 521 byte, mot 189 365 i fase 2.0, en økning på 17 156 byte. For `/`, `/rentes-rente` og `/verdensquiz` var summene uendret fra fase 2.0. Målingen summerer hvert unike skript fra rutens HTML med Pythons gzip-komprimering. HTML, CSS og bilder er utelatt.

## Skjermbilder

[Aktivt brett på desktop](screenshots/numerix-2-1a-desktop.png) · [Aktivt brett på mobil](screenshots/numerix-2-1a-mobil.png) · [Fullført oppgave](screenshots/numerix-2-1a-fullfort.png)

## Kontroll og menneskelig spilltest

Testene kontrollerer alle 4 000 oppgaver med en uavhengig BigInt-basert delmengdeløser, og etterprøver nivåpoeng og identitet. De dekker også deling, hint, blindveier, UTC, lagring og duplikater. Kjør `node --test tests/numerix-engine.test.mjs tests/game-platform.test.mjs`. Kjør lokale nettlesertester med den eksisterende CI-oppskriften.

La nye spillere prøve fem Lett-oppgaver uten forklaring. Noter hvor de stopper, når de ber om hint, og om de ønsker en ny oppgave. La erfarne spillere prøve fem oppgaver på hvert høyere nivå. Be dem sammenligne opplevd vanskelighet og beskrive hvilke trekk som føltes gjentakende. Bruk resultatene til å justere tersklene før offentlig lansering. Automatiske tester måler matematikk og funksjon, ikke spilleglede.
