# Personvernvennlig statistikk · fase 3.3.2.4

Status 29. desember 2026. Forslag til gjennomgang. Ingen produksjonsendringer eller nye analysetjenester er aktivert.

## Anbefalt løsning

Bruk eksisterende Vercel Observability for teknisk drift og Google Search Console for organisk søk. Ingen ny nettleseragent, analyse-ID, analysecookie eller analysebasert lokal lagring. Behold GA4-arbeidet i PR #12 og #56 uendret og deaktivert. Ikke opprett egne tellere eller nye datalagre. Ingen ny løpende kostnad ved denne løsningen innenfor eksisterende avtaler.

Vercel viser forespørsler, ruter, feil og tilgjengelige ytelsesdata. Forespørsler omfatter også roboter, ressurser, hurtigbuffer og forhåndshenting. Next.js kan sende flere forespørsler per navigasjon. Dette er ikke antall sidevisninger, økter eller personer. Tilgjengelige dimensjoner avhenger av plan og periode. Runtime-logger har kort historikk. En funksjon som bare teller på applikasjonsserveren vil dessuten miste CDN-treff.

Search Console viser Google-søkeklikk, visninger, CTR, posisjon, sider og tilgjengelige søkeord. Domeneegenskapen omfatter også underdomener. Filtrer på side for å skille hovednettsted og verktøy. Søkedata er aggregert og ufullstendige, blant annet på grunn av anonymiserte søk. De viser ikke direkte trafikk, øvrige henvisninger eller faktiske brukere. Vercel-panelene var tilgjengelige for begge prosjekter, men kontrollen ga ikke lesbare måleverdier eller bekreftet abonnementsplan. Ingen innstillinger ble endret. Ved kontrollen viste Search Console siste tre måneder (28.09–27.12) 37 klikk, ca. 2 330 visninger, 1,6 % CTR og gjennomsnittsposisjon 26.

## Vurderte alternativer

| Alternativ | Pris og begrensning | Beslutning |
| --- | --- | --- |
| Vercel Observability | Inkludert med begrensninger. Oppgitt maksimal historikk for visse målinger er 12 timer på Hobby, 1 dag på Pro og 3 dager på Enterprise. Runtime-logger har egne grenser. Plus er bruksbetalt. | Bruk eksisterende visning. Kontroller plan og faktisk tilgjengelig periode i konto. |
| Vercel Web Analytics | Dokumentert 50 000 inkluderte hendelser per måned og én måneds rapportering på Hobby. Pro har bruksbaserte priser. Pro er oppgitt til USD 0,03 per 1 000 hendelser, og Plus koster USD 10 per måned per team. Nettleserskript og hash fra forespørselen brukes til besøksmåling. | Ikke aktiver. Fravær av cookies alene avklarer ikke ekomloven, og løsningen bruker en besøksrelatert hash. |
| Cloudflare Web Analytics | Oppgitt gratis, krever konto og JavaScript-beacon for nettlesermålinger. | Ikke aktiver. Ny innsamling i nettleseren krever egen vurdering etter § 3-15. |
| Google Search Console | Gratis søkeoversikt uten ny kode på nettstedet. | Bruk eksisterende egenskap. |
| Egen aggregert teller | Krever behandling av forespørsler og lagring. Serverless, CDN og lagringskvoter gjør dekning og nullkostnad usikre. | Utelat. Ikke bruk quizens Redis til analyse. |

Det er ikke etablert pålitelige produktbrukshendelser, individuelle besøksforløp, økter, fullstendige sidevisninger eller unike besøkende. Popularitet vurderes gjennom søkeklikk per side og tilgjengelige ruteforespørsler. Ikke send fritekst eller økonomidata som hendelser.

## Rettslig og teknisk vurdering

Ekomloven § 3-15 gjelder lagring og tilgang på sluttbrukerens utstyr uavhengig av om informasjonen er en personopplysning. Unntakene gjelder kommunikasjonsoverføring og det som er strengt nødvendig for en tjeneste brukeren uttrykkelig ber om. Informasjon som allerede følger med en ordinær sideforespørsel kan brukes til levering og sikkerhet. Videre bruk av personopplysninger til statistikk må vurderes etter GDPR, med formålsbegrensning, behandlingsgrunnlag, dataminimering og lagringsbegrensning. Ny nettleserinnsamling, enhetsidentifikatorer og fingeravtrykk krever egen vurdering. Hashing og fravær av cookies gir ingen automatisk fritak.

Ingen ny analyseinnsamling legges til. Vercel kan behandle IP og tekniske forespørselsdata som driftsleverandør. Avklar behandlingsgrunnlag og interesseavveining for drift og eventuell videre statistikkbruk, databehandleravtale, underleverandører, overføringer utenfor EØS og faktiske loggperioder før publisering av personvernteksten. Vurder også e-posthenvendelser og sletting. Ingen avtaler er akseptert her.

## Lagring i verktøyene

- Budsjett og årsplan bruker lokal lagring. Min økonomi bruker lokal lagring, migrerings- og gjenopprettingskopier. Eksempelmodus bruker øktlagring. Opplysninger kan inneholde økonomiske data. Bevar disse funksjonene og ikke send innholdet til analyse.
- Tema og språk lagres etter brukerens valg. Quiz skriver automatisk øvingsstatistikk, personlige rekorder, tidsfordeling og daglig serie etter runder. Dette gjelder blant annet william-quiz-misses-v1 og william-world-quiz-best*-nøklene. Vanlig spill krever ikke varig lagring av disse opplysningene. Behandle slik frivillig historikk som samtykkepliktig med mindre nødvendighet kan dokumenteres for en uttrykkelig bestilt funksjon. Før publisering anbefales et separat, frivillig valg om å lagre øvingshistorikk, med enkel tilbaketrekking. Uten valg må lesing og skriving av den valgfrie historikken utelates. Eksisterende historikk må bevares til brukeren selv velger sletting. Dette er et åpent punkt i utkastet.
- Dagsutfordringen hadde en cookie med ett års levetid. Utkastet begrenser ID til det aktuelle UTC-døgnet, uten gjenbruk på tvers av døgn. Formålet er å håndheve første forsøk i nettleseren. Bekreft at denne lagringen er strengt nødvendig for den uttrykkelig valgte dagsutfordringen. Hvis ikke, må funksjonen endres eller gyldig samtykke innhentes før lagring. Gamle cookies kan finnes til neste dagsstart eller utløp.
- Topplisten sender valgt navn, modus, resultat og tidspunkt til Upstash ved innsending. IP-avledet hash brukes i 15 sekunder mot misbruk. Resultater har ingen synlig automatisk utløpstid. Avklar offentlig visning, slettemulighet, behandlingsgrunnlag og en konkret slettefrist. Dette er produktfunksjon, ikke analyse.
- Brukernavn og resultater kan være personopplysninger. Det må også avklares om andre leverandørinnstillinger setter cookies. Kontroller reell nettverkstrafikk etter eventuell separat godkent publisering.

## Konfigurasjon og kontroll

Ingen nye miljøvariabler eller scripts. Behold NEXT_PUBLIC_ANALYTICS_ENABLED deaktivert i alle miljøer. Ikke aktiver GA4 eller Vercel Web Analytics. Ingen nye tjenester, kjøp eller endringer i fakturering. Utkastets vercel.json blokkerer automatisk Vercel-deploy for grenen feat/privacy-first-analytics. Ingen produksjonsgren er endret.

- [Vercel hovedside – Observability](https://vercel.com/willyhags-projects/williamhagen/observability)
- [Vercel verktøy – Observability](https://vercel.com/willyhags-projects/william-tools/observability)
- [Search Console – søkeytelse](https://search.google.com/search-console/performance/search-analytics?resource_id=sc-domain%3Awilliamhagen.no)

Ukentlig rutine. Åpne Search Console, velg siste 28 dager mot foregående 28, filtrer på vertsnavn og noter klikk, visninger, CTR og de fem viktigste sidene. Se søkeord med mange visninger og lav CTR. Kontroller begge Vercel-prosjekter for feil og trege ruter i tilgjengelig periode. Noter perioden og sammenlignbare tall. Ikke tolk CDN-forespørsler som brukere.

## Kilder

- [Datatilsynet – analyse og sporing](https://www.datatilsynet.no/personvern-pa-ulike-omrader/internett-og-apper/rad-for-analyse-og-sporing-pa-nettsted/)
- [Nkom – informasjonskapsler og ekomloven](https://nkom.no/internett/informasjonskapsler-cookies)
- [EDPB – Guidelines 2/2023, teknisk virkeområde](https://www.edpb.europa.eu/documents/guideline/guidelines-22023-on-technical-scope-of-art-53-of-eprivacy-directive_en)
- [Vercel Observability](https://vercel.com/docs/observability) og [Plus](https://vercel.com/docs/observability/observability-plus)
- [Vercel Web Analytics pris](https://vercel.com/docs/analytics/limits-and-pricing) og [personvern](https://vercel.com/docs/analytics/privacy-policy)
- [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/about/) og [datainnsamling](https://developers.cloudflare.com/web-analytics/data-metrics/data-origin-and-collection/)
- [Google Search Console – rapporten](https://support.google.com/webmasters/answer/7576553) og [datatelling](https://support.google.com/webmasters/answer/17011364)
- [Vercel – grenstyrt deploy](https://vercel.com/docs/project-configuration/git-configuration)
