# Fase 3.3.2.3 – sidevisninger og aktivering

## Funn og retting

Isolerte produksjonsbygg med ekte Google-tag viste 8 nettverkssidevisninger på hovedsiden og 7 på verktøysiden, mot 5 appkommandoer i hvert bygg. Testen fanget forespørslene før levering. Direkte taggdiagnostikk viste en sidevisning ved initialisering også med send_page_view=false. Historikkendringer kunne utløse ytterligere Google-visninger. React sendte fem kommandoer i den testede sekvensen.

Google-taggen er nå i et stabilt, skjult dokument på samme vert. Appens pageView er eneste koordinator. Første visning sendes én gang ved eksplisitt config med send_page_view=true. Senere ruteendringer sendes som page_view. Samme sammenhengende rute ignoreres, mens tilbake og frem igjen telles. Ingen tidsbasert deduplisering brukes. Google ser ingen ruteendringer i sitt dokument. Øvrige hendelser og rensede URL-er beholdes. Tilbaketrekking fjerner dokumentet, blokkerer ventende eksterne forespørsler og laster siden på nytt.

## Verifikasjon

Isolert Next.js-produksjonsbygg i GitHub Actions med syntetiske verdier, ekte Google-tag og avskjæring av alle collect-forespørsler før levering. Fem forventede og fem observerte sidevisninger per prosjekt etter rettingen. Sekvensen omfatter samtykke, intern navigasjon, tilbake, frem, gjentatt navigasjon og oppdatering. Avslag og tilbaketrekking kontrolleres, inkludert navigasjon etterpå. Ingen syntetiske sensitive markører ble funnet i URL, referanse eller nyttelast. Dette er en isolert nettverkstest, ingen data er levert til GA4.

## Eierbeslutninger før eventuell aktivering

| Beslutning | Anbefaling og begrunnelse | Manuelt |
| --- | --- | --- |
| Formål og samtykketekst | Bekreft måling av sidevisninger og utvalgte handlinger for forbedring av innhold og verktøy. Det gir et avgrenset formål. | Ja |
| Behandlingsansvarlig | William H. Breivik, kontakt@williamhagen.no, oppgitt av eier og innarbeidet. | Ingen ny avklaring |
| Google-vilkår og overføring | Kontroller innarbeidede databehandlervilkår, mottaker og faktisk overføringsgrunnlag. Bekreft eventuell avtale før aksept. | Ja |
| Datadeling og lagring | Anbefal minst mulig datadeling og to måneder uten fornyelse. Bekreft valgene i Analytics. | Ja |
| Produksjonsaktivering | Behold flagget false til særskilt godkjenning. Aktivering krever endring og ny produksjonsbygging for begge prosjekter. | Ja |

Ingen PR er slått sammen. Ingen produksjonsflaggs-, avtale- eller faktureringsendringer inngår.
