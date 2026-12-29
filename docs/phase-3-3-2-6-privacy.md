# Personvern · fase 3.3.2.6

## Dagens utfordring

Bare uttrykkelig start av dagens utfordring setter `quiz-browser`. Kapselen inneholder en tilfeldig nettleser-ID og UTC-dato, utløper ved neste UTC-midnatt og brukes kun til å skille første tellende forsøk fra senere øving. Forsøksnøkkelen hos Upstash utløper etter 48 timer. Vanlig spill setter ingen slik kapsel. Sletting av kapselen kan omgå begrensningen.

Ekomloven § 3-15 vurderes separat fra personvernforordningen. For den uttrykkelig bestilte, konkurransebaserte dagsfunksjonen vurderes dags-ID-en som strengt nødvendig for å håndheve ett tellende forsøk per nettleser og døgn. Dette er en snever vurdering som forutsetter tydelig informasjon før start og at ID-en ikke brukes til andre formål. Unntaket er ikke en myndighetsgodkjenning. Grunnlaget for personopplysninger i forsøksdata vurderes som berettiget interesse etter artikkel 6 nr. 1 bokstav f, med rettferdig konkurranse og misbruksvern som formål. Begrenset levetid og bruk reduserer inngrepet. Hvis nødvendigheten ikke kan forsvares, må tellende dagsfunksjon erstattes med øving uten kapsel og uten tellende toppliste.

## Toppliste og migrering

Offentlig visning skjer etter frivillig samtykke ved innsending. Hvert resultat får egen absolutt utløpstid 12 kalendermåneder etter innsending. Indeksen inneholder bare ugjennomsiktige resultat-ID-er og utløpstider. Sletting kan utføres av eier med Upstash-tilgang. Tilbaketrekking skjer via kontakt@williamhagen.no. IP-avledet misbruksbegrensning varer 15 sekunder.

Eksisterende resultater ligger i eldre sorterte mengder uten utløp. Før produksjonssetting må eier planlegge en kontrollert migrering. Bruk kun betrodd administrasjonsmiljø med Upstash-miljøvariabler. Kommandoene under er manuelle, og ingen er kjørt mot produksjon i denne fasen.

1. Kjør `node --experimental-strip-types scripts/leaderboard-retention.mjs` for en skrivebeskyttet opptelling. Avklar ugyldige eller udaterte poster manuelt. Kontroller også behandlingsgrunnlaget for eldre offentlige resultater før de beholdes. Kontroller sikkerhetskopi og leverandørens sikkerhetskopi-/slettefrister.
2. Avtal et vedlikeholdsvindu som hindrer nye innsendelser til gammel lagring. Etter egen godkjenning kjør `node --experimental-strip-types scripts/leaderboard-retention.mjs --apply --confirm-migration`. Dette flytter gyldige poster til individuell TTL og sletter utløpte poster fra gammel lagring. Skriptet fjerner migrerte poster fra gammel lagring. Ugyldige poster blir urørt.
3. Kjør forhåndskontrollen på nytt til ingen eldre poster gjenstår. Redis SCAN kan hoppe over poster under endringer. Avklar eventuelle rester før ny kode aktiveres. Rull ut ny kode og åpne innsending først når migreringen er bekreftet. Ingen automatisk produksjonsmigrering utføres.
4. Eier kan finne ID med `node --experimental-strip-types scripts/leaderboard-retention.mjs --list --mode=World` og slette én post med `--delete --confirm-delete --mode=World --id=ID`. Listen viser opptil 100 poster. Resten kan finnes med ZRANGE i Upstash og GET på resultatnøkkelen. Unngå å dele navn og resultater i logger.

Lesing sorterer aktive resultater etter antall land, tid og tidligste innsending. Den stopper ved 10 000 aktive resultater per modus for å begrense ressursbruk. Vurder kapasitet før lansering. Leverandørens sikkerhetskopier kan ha egne slettefrister.

## Leverandører

[Vercels databehandleravtale](https://vercel.com/legal/dpa) angir Pro og Enterprise. [Tjenestevilkårene](https://vercel.com/legal/terms) viser til avtalen. [Underleverandører og lokasjoner](https://security.vercel.com) oppgis i Vercels sikkerhetssenter. Avtalen omtaler overføringsmekanismer og underleverandører. Vercel viser Hobby for teamet i kontrollpanelet. Den publiserte DPA-en angir Pro og Enterprise, så eier må få bekreftet databehandleravtale for Hobby med Vercel før produksjon. [Vercels dokumentasjon om logger](https://vercel.com/docs/logs) beskriver tilgjengelighet etter plan.

[Upstashs personvernerklæring](https://upstash.com/trust/privacy) viser til [databehandleravtalen](https://upstash.com/static/trust/dpa.pdf) som del av vilkårene. [Underleverandører og lokasjoner](https://upstash.com/static/trust/subprocessors.pdf) publiseres separat. Listen omfatter blant annet AWS og Google. Listen viser leverandørens samlede bruk, og bekrefter ikke hvilke som behandler denne databasens data. Avtalen omtaler sikkerhetskopier og overføringer, med standard personvernbestemmelser når påkrevd. [Regioner](https://upstash.com/docs/redis/features/globaldatabase) omfatter en primærregion og eventuelle lesereplikaer. Faktisk oppsett er ikke verifisert. Eier må kontrollere faktisk region, replikering, sikkerhetskopier og avtalens overføringsgrunnlag i kontoen. Ingen avtale er akseptert eller region endret her.

Kilder for vurderingen er [Nkom](https://nkom.no/internett/informasjonskapsler-cookies) og [Datatilsynet](https://www.datatilsynet.no/personvern-pa-ulike-omrader/internett-og-apper/bruk-av-informasjonskapsler-og-andre-sporingsteknologier/innledning/). Behandlingsansvarlig er William H. Breivik, kontakt@williamhagen.no.
