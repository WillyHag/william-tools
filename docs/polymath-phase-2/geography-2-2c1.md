# Fase 2.2C.1 · Bruk av mestringskartet

## Filtre og søk

Statusknappene viser antall land innen valgt område og ferdighet. «Under utvikling» samler Under læring, På vei og God kontroll. Et nytt trykk på en aktiv status viser alle. Kartet demper land utenfor valget. Søk bruker de samme landnavnene og aliasene som quizmotoren, og kombineres med status og område. Resultatlisten står rett under søket. Piltaster flytter markeringen, Enter velger og Escape lukker listen. Skriving flytter ikke kartet.

## Kart og retur

Et landvalg flytter kartet til landet og viser landets eksisterende mestringsdetaljer. Kartet velger mellom verdens- og Stillehavsprojeksjonen ut fra landets utstrekning. Små land får en nærvisning med kontekst. Fjerntliggende øyer får en videre visning. For land med fjerne territorier brukes hovedområdet når territoriene ellers ville dominert utsnittet.

Forrige utsnitt gjenoppretter en tidligere kameravisning, også etter manuell zoom og panorering. Inntil 20 utsnitt beholdes i minnet. Valgt område og verdenskartet kan åpnes uten å endre ferdighet, statusfilter eller det valgte området. Bevegelse reduseres når nettleseren ber om det.

## Kontroll

`tests/geography-map-camera.test.mjs` tester kameraberegning med syntetisk geometri. `tests/geography-mastery-navigation-browser.mjs` tester alle tre demoprofiler, filterkombinasjoner, tastatur, søk, landvalg, retur og lys/mørk ved 1280 × 800 og 390 × 844. Testen kan lagre bilder med `SCREENSHOT_DIR`. Spillnavigasjonen testes separat.

## Skjermbilder

[Filtre på laptop](screenshots/geography-2-2c1/laptop-filter.png) · [Mobil](screenshots/geography-2-2c1/mobile-filter.png) · [Søk](screenshots/geography-2-2c1/search.png)

[Monaco](screenshots/geography-2-2c1/monaco.png) · [Kiribati](screenshots/geography-2-2c1/kiribati.png) · [Russland](screenshots/geography-2-2c1/russia.png)

Endringen berører ikke mestringsberegning, lagring, samtykke eller øvingsutvalg. Fysisk mobil og skjermtastatur bør fortsatt prøves i en manuell spilltest.

## Oppfølging · Landvalg og språk

«Finn land» viser søkefeltet alene til feltet får fokus eller trykkes på. Listen kan da bla i landene eller filtreres med tekst. Når et land velges, lukkes listen og fremgangen vises rett under søket. På mobil vises detaljene før kartet. «Finn et annet land» åpner søket igjen.

Landnavn kan vises på norsk, engelsk eller begge språk. Valget gjelder navn i søk, detaljer og kartets landtitler. Søk støtter fortsatt begge språk og eksisterende aliaser uavhengig av visningsvalget. Språkvalget beholdes på siden mens den er åpen.

[Startvisning på laptop](screenshots/geography-2-2c1-search/laptop-collapsed.png) · [Valgt land på laptop](screenshots/geography-2-2c1-search/laptop-progress.png)

[Startvisning på mobil](screenshots/geography-2-2c1-search/mobile-collapsed.png) · [Valgt land på mobil](screenshots/geography-2-2c1-search/mobile-progress.png)
