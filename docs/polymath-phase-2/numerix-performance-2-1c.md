# Numerix – personlig ytelse, fase 2.1C

## Definisjoner

- **Startet** betyr at oppgaven er åpnet og spillbar. Aktive ID-er gjør at en uferdig klassisk oppgave kan finnes igjen etter lokal lagring. **Fullført** betyr at alle brikkene er brukt og måltallet er nådd. Hver oppgave-ID registreres én gang.
- **Uten konkret hjelp** betyr fullført uten konkret hint eller vist løsning. Strategitips er generell hjelp og gir full XP og rett til rekord. Nye resultater registrerer strategitips separat. Eldre resultater kan mangle denne opplysningen.
- **Med konkret hjelp** gir 0 XP og ingen tidsrekord. Vist løsning telles også som konkret hjelp. Et avbrutt forsøk kan gi XP ved fullføring uten konkret hjelp, men gir ingen tidsrekord eller kvalifisert trendmåling.
- **Kvalifisert rekord** er en raskere, uavbrutt klassisk fullføring uten konkret hjelp på samme vanskelighetsgrad. Første kvalifiserte tid etablerer referansen. Dagsoppgaver holdes separat og gir ingen klassisk rekord.
- **Rekke** øker ved en kvalifisert fullføring og nullstilles ved fullføring med konkret hjelp eller avbrudd. Gjentatt innsending av samme resultat gir ingen ny hendelse. Profilens rekke følger alle Numerix-resultater i rekkefølge. Spillflaten viser øktens rekke.
- **Avbrutt/forlatt** betyr et startet forsøk som ikke fullføres i samme åpne økt. Vi kan ikke fastslå sluttid for et forlatt forsøk. Ved gjenåpning etter omlasting utelukkes forsøket fra tidsrekorder. Total målt tid summerer fullførte forsøk med pålitelig tid, også fullføringer med hjelp.

## Sammenligning og diagram

Diagrammet bruker bare kvalifiserte tider, filtrert på både modus og vanskelighetsgrad. Linjen for snitt bruker opptil fem siste punkter i det viste utvalget. Rekordmarkører i klassisk modus tar hensyn til tidligere tider utenfor utvalget. Skyveknappen og tekstoversikten gir tilgang med tastatur. Perioder på ti oppgaver sammenlignes først når minst tjue kvalifiserte oppgaver finnes. Periodene overlapper ikke. Resultatene beskriver spillhistorikk, og oppgavenes faktiske vanskelighetsgrad kan variere.

## Lagring

Den eksisterende versjon 1-profilen utvides med valgfrie felt for strategitips og skjult tid. Gamle resultater og XP beholdes. Manglende felt får ingen oppdiktede hendelser. Eldre tider uten avbruddsmarkering beholdes etter tidligere regler og kan være målt med en eldre klokke. Strategitips som ble brukt før en omlasting, kan mangle i historikken. Lagret historikk er valgfri og bruker bare de to eksisterende nøklene i spillplattformen. Sletting berører bare disse. Ved utilgjengelig lagring beholdes øktdata i minnet. Lagring avvises over 10 000 resultater eller hjelpe-/aktive ID-er, og nettleserens kvote kan nås tidligere. Den tidligere lokale kopien beholdes ved mislykket lagring.

En representativ JSON-prøve med 100 resultater var omtrent 23 kB i UTF-8, eller 46 kB regnet som UTF-16. Faktisk nettleserkvote varierer. Diagrammet avledes fra de samme resultatene og lagrer ingen ekstra historikk. Beregning og tegning skalerer omtrent lineært med antall viste punkter. Ingen nye diagramavhengigheter er lagt til. En lokal Chromium-måling av hele rutens innlastede JavaScript ga omtrent 167 KiB komprimert for Numerix og 144 KiB for profil. Dette er totaler for rutene, ikke isolert merforbruk fra denne fasen.

## Demonstrasjon og videre arbeid

/numerix-statistikk-demo viser 168 fiktive forsøk i forhåndsvisning og utvikling. Demonstrasjonen bruker ingen spillerlagring og er stengt i produksjon. Den er adskilt fra ekte profil. Personlige tidsmål er utsatt som lavere prioritert arbeid. Fremtidig spillstatistikk kan bruke egne målinger, mens felles progresjon fortsatt bygger på eksisterende XP-modell. Ingen offentlig rangering eller ny spillmodus er innført.
