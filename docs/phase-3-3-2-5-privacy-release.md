# Personvern og måling · fase 3.3.2.5

## Valgt løsning

Google Search Console og eksisterende Vercel Observability brukes til å forstå og forbedre nettstedet. Ingen nye analyseskript, analyseidentifikatorer, samtykkebannere eller betalte tjenester. Google Analytics forblir deaktivert. Eksisterende GA4-PR-er er uendret. Forventet ekstra månedskostnad er 0 NOK innenfor eksisterende avtaler og kvoter.

## Lokal spillhistorikk

«Husk resultatene mine» er av som standard. Først når spilleren slår det på, leses og lagres personlige rekorder, tempo, daglig serie og øvingsstatistikk. Spill og innsending til topplisten virker uavhengig av valget. Avslått lagring lar eldre historikk ligge urørt og ubenyttet. Spilleren kan slette historikken med en egen bekreftelse. Sletting omfatter bare spillhistorikk og påvirker ikke økonomidata, tema, språk eller topplisten. Lokal lagring av selve valget husker brukerens innstilling.

## Dagens utfordring

Kun en uttrykkelig start av dagens utfordring oppretter eller fornyer quiz-browser. Den brukes for å begrense tellende forsøk til første start i nettleseren samme UTC-døgn. Ny cookie utløper ved neste UTC-midnatt, og serveren godtar bare ID for gjeldende dag. En eldre cookie kan fortsatt finnes frem til opprinnelig utløp eller neste dagsstart. Ved dagsstart gjenbrukes en gyldig eldre ID bare for å bevare dagens forsøk og utløpet forkortes. Forsøksnøkler utløper etter 48 timer. ID-en brukes ikke til analyse eller annonsering.

Ekomloven § 3-15 krever samtykke med snevre unntak. Vurderingen er at en dagsavgrenset ID er nødvendig for den særskilt bestilte funksjonen «første tellende forsøk per nettleser per døgn». Dette er en teknisk vurdering, ingen myndighetsgodkjenning. Dersom eier ikke kan begrunne nødvendigheten, må tellende dagsfunksjon endres eller samtykke innhentes før lagring. Å slette cookies kan omgå begrensningen.

## Leverandører og behandling

Vercel behandler tekniske forespørselsdata for hosting og sikkerhet. Observability viser driftsdata. Search Console viser søkedata fra Google Søk uten et nytt skript på nettstedet. Google kan utelate anonymiserte søk. Brukerens økonomiplaner og eventuelle lokale sikkerhetskopier blir i nettleseren. Topplisten sender frivillig oppgitt navn, modus, resultat og tidspunkt til Upstash. Resultater har ingen automatisk utløpstid i koden. En IP-avledet verdi brukes til misbruksbegrensning i 15 sekunder. Lokal historikk sendes ikke med innsendingen.

Dokumentasjon av leverandøravtaler, faktisk region, overføringsgrunnlag og lagringstid må bekreftes av eier. Tilgjengelige standardavtaler er ikke bevis på at de gjelder for denne kontoen. Ingen avtaler er akseptert her. Eier må fastsette slettefrist for topplisten og vurdere behandlingsgrunnlag for drift, misbruksvern og offentlig visning. Kontaktadressen er kontakt@williamhagen.no, ansvarlig er William H. Breivik.

## Kilder

- [Datatilsynet om cookies og lignende teknologier](https://www.datatilsynet.no/personvern-pa-ulike-omrader/internett-og-apper/bruk-av-informasjonskapsler-og-andre-sporingsteknologier/innledning/)
- [Nkom om ekomloven § 3-15](https://nkom.no/internett/informasjonskapsler-cookies)
- [Vercel databehandleravtale](https://vercel.com/legal/dpa) og [Git-konfigurasjon](https://vercel.com/docs/project-configuration/git-configuration)
- [Upstash juridiske dokumenter](https://upstash.com/docs/common/help/legal) og [databehandleravtale](https://upstash.com/static/trust/dpa.pdf)
- [Google Search Console datagrupper](https://support.google.com/webmasters/answer/17011259)

## Utrulling

Ingen grenbegrensning for Vercel ligger i dette utkastet. Vanlige forhåndsvisninger kan bygges via eksisterende Git-integrasjon. Ingen produksjonsvariabler er endret. Før eventuell produksjonssetting må eier gjennomgå avtalene og lagringsfristene ovenfor.
