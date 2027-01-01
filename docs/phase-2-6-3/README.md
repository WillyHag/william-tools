# Fase 2.6.3 · Mobil Land for land

## Spillflaten

Aktiv mobilspilling viser poeng, prosent, tid, innstillinger og pause i én rad. Svarfeltet står i neste rad. Kartet fyller resten av den synlige flaten. På små skjermer og liggende berøringsskjermer er verdensdelknapper, zoomverktøylinje og permanent avslutningslenke skjult. Pausemenyen viser levende verdensdeltall og kartkontroller med ett trykk. Avslutning bekreftes i menyen. Desktop beholder sine kontroller.

Kartet åpner med et utsnitt tilpasset mobilflaten. Dra for å panorere og bruk to fingre for å zoome. Nullstillingsknappen viser hele det valgte områdets opprinnelige geografiske ramme. Verdensrammen kan få luft over og under på en smal skjerm. Menyen tilbyr også zoom og panorering med én peker. Kartbevegelser beholder svarfeltets fokus. Kartmodus beholder målvisningen og reglene for feilvalg.

Visuell viewport måles med `visualViewport` ved resize og scroll, med `innerHeight` som reserve. Hendelser samles per animasjonsbilde. Dynamiske viewport-enheter og safe-area-insets brukes som reserve og kantavstand. Ved nettleserzoom får nettleseren beholde sin skalering.

## Måling

Samme lokale produksjonsoppsett, verden, null riktige svar, 390 × 844. Rektanglene er CSS-piksler målt i Chromium. Kartareal er synlig SVG-flate innenfor viewporten, inkludert vann. Det beskriver tilgjengelig kartflate, ikke antall synlige land. Mobilen starter med et nærmere utsnitt og kan nullstilles til hele verden.

| Måling | Før | Etter |
| --- | ---: | ---: |
| Høyde over kartet | 292,8 px | 100 px |
| Kartbredde | 376 px | 382 px |
| Karthøyde | 188 px | 744 px |
| Synlig kartareal | 70 688 px² | 284 208 px² |
| Svarfeltets høyde | 44 px | 44 px |

Økningen er 302,1 %. Ved simulert synlig høyde 510 px er arealet 70 688 → 156 620 px², en økning på 121,6 %. Kartet opptar 78,7 % av den simulerte synlige flaten etter endringen. Ved 1280 × 800 er kartet 1168 × 584 px og HUD 124,4 px i begge versjoner.

## Skjermbilder

- [Mobil før](screenshots/before-mobile.png) · [Mobil etter](screenshots/after-mobile.png)
- [Simulert tastatur før](screenshots/before-keyboard-simulated.png) · [Simulert tastatur etter](screenshots/after-keyboard-simulated.png)
- [Kartmodus](screenshots/after-map-only.png) · [Pause og verdensdeltall](screenshots/pause-continent-progress.png) · [Mørk modus](screenshots/after-dark.png)
- [Desktop før](screenshots/before-desktop.png) · [Desktop etter](screenshots/after-desktop.png)

Tastaturbildene viser redusert nettleserflate, uten et ekte iOS-tastatur. Førbildene er fra separat checkout av `main` ved `5cc8a059`. Etterbildene er fra den lokale produksjonsbygningen. Spilldata og topplistesvar er syntetiske.

## Tastatur og AutoFill

På mobil er svarfeltet et vanlig tekstfelt med `inputMode=text`, `autoCorrect=on`, `spellCheck=true`, `autoCapitalize=none`, `lang=nb` og `autoComplete=off`. Skjemaet bruker også `autoComplete=off`. Feltet har en korrekt tilgjengelig etikett og ingen søkeboksrolle på mobil. Desktop beholder sin tidligere søkefeltkonfigurasjon. Nøyaktige treff registreres ved endring og etter komposisjon. Eksisterende normalisering håndterer mellomrom, store bokstaver og tegnsetting. Ingen landforslag eller fuzzy-treff er lagt til.

Apple beskriver at Safari kan ignorere `autocomplete=off` og la brukerens Safari-innstillinger styre AutoFill. Et nøytralt svarfelt uten kontakt- eller adressebetydning reduserer tvetydighet, men nettsiden kan ikke styre alle native forslag eller skjule kontaktkontroller. Språk, ordliste og tastaturinnstillinger bestemmes også av iOS.

Kilder [Apple AutoFill](https://developer.apple.com/documentation/safari-developer-tools/autofill), [Apple om skjemaer](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/DesigningForms/DesigningForms.html), [MDN autocorrect](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/autocorrect), [MDN VisualViewport](https://developer.mozilla.org/en-US/docs/Web/API/VisualViewport).

## Kontroll og begrensninger

Testene dekker seks mobilstørrelser, to liggende størrelser, to desktopstørrelser, begge ruter og dagens utfordring. Chromium tester også simulerte erstatninger, komposisjon, raske svar, overlappende navn, berøring, kniping, fokus, pause og bekreftelse. Axe kjøres på aktiv mobilflate. WebKit kjøres i GitHub Actions. Lokal Playwright WebKit kunne ikke starte på Arch-maskinen fordi Ubuntu-bygget mangler systembiblioteker.

Fysisk iPhone og native iOS-tastatur er ikke testet her. For kontroll på iPhone i Safari

1. Start en verdensrunde og kontroller at felt og kart er synlige mens tastaturet er åpent.
2. Skriv `kuqait` og se om tastaturet tilbyr `kuwait`. Velg forslaget og kontroller umiddelbar registrering.
3. Se etter eventuell «Autofyll kontakt». Kontroller også tastaturets aktive språk.
4. Panorer og knip mens feltet er aktivt. Kontroller at tastaturet og fokus blir værende, og at nullstilling viser riktig område.
5. Prøv pause, fortsett, avslutningsbekreftelse, kartmodus og rotasjon.
