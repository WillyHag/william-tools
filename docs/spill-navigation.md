# Spill og navigasjon

Spill nås fra hovednettstedets meny og verktøyoversikten. Verktøyoversikten viser spillene etter økonomiverktøyene. Den opprinnelige `/verdensquiz` beholdes og lenker til `/spill` fra spilleveiledningen. Spillplattformens bunntekst lenker til hovednettstedet og verktøyoversikten. Ingen nye lenker legges til i de aktive spillflatene.

## Tilgjengelighet

Verktøyrepositoriet bruker den eksisterende `gameRoutesEnabled`-kontrollen for spillnavigasjonen og oversikten. Produksjon krever `SPILL_PUBLIC_BETA=1`. Forhåndsvisninger og lokal utvikling følger den eksisterende rutekontrollen. Hovednettstedet lenker til den offentlige adressen og har ingen avhengighet til verktøyrepositoriets miljøvariabler. Hvis den offentlige betaversjonen deaktiveres, må lenken på hovednettstedet vurderes samtidig.

## Indeksering

Spilllayouten angir fortsatt `noindex, nofollow`. Spillrutene er ikke med i verktøyenes sitemap. Den opprinnelige geografisidens metadata, canonical og plass i sitemap er uendret. Dette beskriver nettstedets konfigurasjon. Faktisk status i søkemotorenes indeks er ikke kontrollert.

En eventuell endring av indekseringspolicy eller sitemap bør besluttes separat. Denne integrasjonen ber ikke om indeksering.
