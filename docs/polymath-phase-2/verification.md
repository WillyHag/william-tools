# Teknisk kontroll

## Fase 2.1E

Nordic Editorial er kontrollert ved 320, 390, 430, 768, 1024 og 1440 px i lyst og mørkt tema. Nettlesertesten kontrollerer også redusert bevegelse og Axe-regler for WCAG 2 A/AA og 2.1 A/AA. Se [design, bilder og målinger](nordic-editorial.md). Spillmotoren og lagringsformatene er uendret.

## Fase 2.1A

Katalogens 4 000 oppgaver er kontrollert med en uavhengig heltallsløser. TypeScript, ESLint, enhetstester, produksjonsbygg og lokal nettlesertest er kjørt. Nettlesertesten dekker blant annet tastatur, hint, navigasjon og seks skjermbredder. Én eksisterende Redis-test kan hoppes over når Redis ikke er konfigurert.

Se [motor, målinger og spilltest](numerix-engine.md), [oppgaveeksempler](numerix-examples.md) og [desktop](screenshots/numerix-2-1a-desktop.png) og [mobil](screenshots/numerix-2-1a-mobil.png).

## Fase 2.0

## Teknisk kontroll

- TypeScript, ESLint og produksjonsbygg er kontrollert lokalt.
- Enhetstestene kontrollerer blant annet 96 referanseløsninger, daglige ID-er, XP, hint, duplikater, lagring og publiseringssperren. Én eksisterende Redis-test hoppes over uten Redis-konfigurasjon.
- Nettlesertesten dekker rutene, tilbake/fram, bevart brett, tastatur, berøring, hint etter omstart, tema, lagring og sletting med syntetiske økonomi- og geografidata. Seks bredder fra 320 til 1440 piksler er kontrollert.
- Produksjonsrutene er kontrollert som stengt lokalt. Forhåndsvisningen har ingen indeksering. Tilgangen til selve Vercel-forhåndsvisningen avhenger av eksisterende beskyttelse.

## Måling av innledende skript

Summen av gzip-komprimerte skript i den lokale produksjonsbyggingen, i byte. HTML, CSS og bilder er utelatt. Samme metode ble brukt på hovedgrenen og denne grenen.

| Rute | Hovedgren | Fase 2.0 | Endring |
| --- | ---: | ---: | ---: |
| `/` | 175 585 | 175 961 | +376 |
| `/rentes-rente` | 183 142 | 183 441 | +299 |
| `/verdensquiz` | 195 879 | 196 432 | +553 |
| `/spill` | — | 184 799 | — |
| `/spill/numerix` | — | 189 365 | — |

## Skjermbilder

| Visning | Bilder |
| --- | --- |
| Sammenligning med fase 1.2 | [1440 px](screenshots/referanse-1440.png), [390 px](screenshots/referanse-390.png) |
| I dag | [Lys, desktop](screenshots/desktop-lys-i-dag.png), [mørk, desktop](screenshots/desktop-mork-i-dag.png), [lys, mobil](screenshots/mobil-lys-i-dag.png), [mørk, mobil](screenshots/mobil-mork-i-dag.png) |
| Arkade | [Desktop](screenshots/desktop-mork-arkade.png), [mobil](screenshots/mobil-mork-arkade.png) |
| Profil | [Desktop](screenshots/desktop-mork-profil.png) |
| Numerix | [Aktivt brett](screenshots/mobil-mork-numerix.png), [fullført](screenshots/desktop-mork-numerix-fullfort.png) |

Testene viser teknisk funksjon, og kan ikke fastslå om oppgavene er morsomme eller riktig balansert. Det krever menneskelig spilltesting. Se [grunnlagsbeskrivelsen](foundation.md) for visuelle avvik og videre arbeid.
