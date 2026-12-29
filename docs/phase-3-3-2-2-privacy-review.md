# Fase 3.3.2.2 – personvern og aktiveringskontroll

Kontrollert 29. desember 2026. Analyse er deaktivert i produksjon. Dette er et teknisk beslutningsgrunnlag. Eier må bekrefte juridiske forhold før publisering.

## Vurdering

Begge personvernsidene beskriver samtykke, Google Analytics, tekniske tilkoblingsdata og lokal lagring. Oppgi også behandlingsansvarlig og kontaktpunkt, konkrete formål, mottakere, oppbevaring, overføringsgrunnlag og rettigheter. Henvisning til Googles personvernregler erstatter ikke egen informasjon. Verktøysiden beskriver dessuten quiz og toppliste, som må vurderes separat.

Samtykkeknappene har likeverdig plassering i samme grensesnitt. Avslag lagres lokalt per domene. Endring skjer via Personvern. Kontroller at informasjon om tilbaketrekking og behandlingsansvarlig er synlig når samtykke innhentes. Dokumenter versjon av samtykketekst og hvordan samtykke kan påvises uten unødvendig sporing. Vurder om quiz-browser-kapselen er strengt nødvendig for den uttrykkelig ønskede tjenesten og om ett års varighet er forholdsmessig.

## Forslag til tekst – fyll inn etter eiers bekreftelse

### Besøksanalyse

Behandlingsansvarlig for [domener] er [juridisk navn]. Du kan kontakte oss på [kontaktadresse]. Med ditt samtykke bruker vi Google Analytics til å måle sidevisninger og utvalgte handlinger for å forbedre [konkret formål]. Vi sender målehendelser med faste navn, sideinformasjon og tekniske identifikatorer. Vi sender ikke økonomitall eller fritekst fra verktøyene som målehendelser. Google mottar tekniske tilkoblingsopplysninger. Analysen bruker informasjonskapsler for nettleserøkten.

Du kan avslå uten at det påvirker bruken av nettstedet. Du kan når som helst trekke samtykket tilbake via «Endre analysevalg» under Personvern på det aktuelle domenet. Tilbaketrekking påvirker ikke lovligheten av behandling før tilbaketrekkingen.

Vi har satt oppbevaring av bruker- og hendelsesdata i Analytics til to måneder, uten automatisk fornyelse ved ny aktivitet. Aggregerte rapporter kan beholdes lenger. [Oppgi bekreftet mottaker, overføringsland og gjeldende overføringsgrunnlag og lenke til garantier der det er relevant.] Se også [Googles personvernregler](https://policies.google.com/privacy).

Du kan be om innsyn, retting eller sletting og utøve andre rettigheter etter personvernregelverket ved å kontakte [kontaktadresse]. Du kan klage til [Datatilsynet](https://www.datatilsynet.no/).

### Samtykkebanner

[Behandlingsansvarlig] ønsker ditt samtykke til Google Analytics for [formål]. Google bruker informasjonskapsler og tekniske identifikatorer. Du kan endre valget under Personvern når som helst. Les mer i personvernerklæringen. Vis «Avslå analyse» og «Tillat analyse» like tydelig.

## Eierens kontroll

- Bekreft juridisk behandlingsansvarlig, kontaktadresse, faktiske formål og mottakere på begge domener.
- Kontroller gjeldende Google-vilkår og at relevante databehandlervilkår er innarbeidet for kontoen. Google opplyser at vilkårene er innarbeidet for relevante Standard-kunder etablert i EØS. Ikke godta nye avtaler uten egen vurdering.
- Kontroller faktisk overføringsgrunnlag og mottaker, eventuell gyldig adekvansbeslutning og sertifisering eller standard personvernbestemmelser med nødvendige tilleggstiltak. Oppdater teksten ut fra faktisk løsning. Vurder også Googles datadelingsinnstillinger.
- Bekreft oppbevaring, rettighetsrutiner og separat grunnlag for quiz/toppliste.

## Kilder

- [Datatilsynet om samtykke](https://www.datatilsynet.no/personvern-pa-ulike-omrader/internett-og-apper/bruk-av-informasjonskapsler-og-andre-sporingsteknologier/)
- [EDPB om behandlingsgrunnlag](https://www.edpb.europa.eu/sme/be-compliant/process-personal-data-lawfully_en)
- [Googles databehandlingsvilkår](https://support.google.com/analytics/answer/3379636)
- [Googles oppbevaring](https://support.google.com/analytics/answer/7667196)
- [Googles veiledning om personopplysninger](https://support.google.com/analytics/answer/6366371)
- [Googles sidevisninger](https://developers.google.com/analytics/devguides/collection/ga4/views)

## Aktivering

Hold NEXT_PUBLIC_ANALYTICS_ENABLED=false i Production og udefinert i Preview/Development. Behold samme målings-ID i Production. Verifiser strømmenes forbedrede måling, test samtykke og nettverk med syntetiske data og avklar avvik før eier eventuelt godkjenner aktivering. Ingen sammenslåing eller aktivering inngår i denne fasen.
