# Spillplattformen · fase 2.0

## Omfang

Fasen etablerer en lokal og Vercel-forhåndsvisbar spillflate. Polymath er arbeidsnavn. Ingen offentlig lansering, nye tjenester eller endringer i økonomiverktøyene inngår. Land for land har fått lenkevalg for dagens utfordring og retur til Arkade i forhåndsvisningen. Spillreglene er uendret.

## Struktur

- app/spill har rutene, egen layout og avgrensede Nordic Editorial-tokens.
- features/games/components har navigasjon, økttilstand, kort og profil. Økten beholdes ved klientnavigasjon innenfor spillflaten. Full sideinnlasting starter en ny økt når lokal lagring ikke er valgt.
- config samler merkevare, spillregister, UTC-dato og publiseringssperre.
- numerix har typede regneregler, brett, løser, hint og en versjonert oppgavekatalog.
- progression har versjonert profil, XP-regler, nivå og rekorder.
- storage har streng validering og avgrensede lagringsoperasjoner.
- i18n har delte tekster og dato- og tallformattering. Norsk bokmål er aktivt språk. Engelske fellesbegreper er forberedt.
- public/game-platform har originale illustrasjoner fra fase 1.2.

## Legge til et spill

Legg til en type og oppføring i det typede registeret med identifikator, tekst, illustrasjon, moduser, status og rute. Implementer spillets egne regler og send et GameCompletion til den felles progresjonsfunksjonen. Bruk egen mekanikk for hvert spill. Registrer bare støttede funksjoner og legg til tester for resultat-ID og lagring. Land for land lenker til eksisterende /verdensquiz.

## Merkevare og design

Endre navn, symbol, logo, metadata, delingsbilde og offentlig basisadresse i config/brand.ts og tilhørende originale filer ved navnebytte. Lagringsnøklene bruker produktnøytrale navn. CSS-tokenene er avgrenset til .game-platform. Det øvrige nettstedets utforming beholdes.

## Lagring og progresjon

Øktdata holdes i minnet som standard. Et eksplisitt valg lagrer kun profilen under game-platform:profile:v1 med samtykke i game-platform:consent:v1. Økonomidata leses eller endres ikke av spillflaten. Geografistatistikk leses fra eksisterende historikk når spilleren har samtykket. Den endres i det opprinnelige spillet. Sletting fjerner bare disse to nøklene. En ugyldig eller nyere profil overskrives ikke automatisk. Spilleren kan slette den lokale kopien uttrykkelig. Ved utilgjengelig lagring kan man fortsatt spille i økten. Lokal fremdrift kan gå tapt når nettleserdata slettes eller man bytter enhet.

XP uttrykker deltakelse. Prestasjoner og tidsrekorder er separate. Lett, Middels, Vanskelig og Ekspert gir henholdsvis 10, 20, 35 og 50 XP. Hint eller vist løsning gir 0 XP og ingen tidsrekord. Hintflagget knyttes til oppgave-ID og overlever angre og omstart. Samme ID belønnes bare én gang. Ingen rangering eller serverprofil er innført.

## Forhåndsvisning

Rutene svarer i lokal utviklingsmodus og når Vercel oppgir forhåndsvisningsmiljø. Produksjonsmiljø og ordinære lokale produksjonsbygg holder dem stengt. Rutene har noindex, nofollow, er utelatt fra nettstedskartet og er ikke lenket fra offentlig navigasjon. Sperren gir ingen innlogging. Tilgang til selve forhåndsvisningen avhenger av eksisterende Vercel-beskyttelse. Ingen miljøvariabler, fakturering eller beskyttelsesinnstillinger er endret.

## Visuell sammenligning

Se skjermbildene i screenshots. Referansen bruker den godkjente fase 1.2-prototypen ved samme skjermbredder. Fase 2.0 beholder kremflater, lilla typografi, originale illustrasjoner, kort, tekstur og lyst og mørkt tema. Den virkelige geografiruten åpnes separat. Dagens geografirunde vises når valgfri historikk er aktivert. Fullføring vises ved 100 prosent, mens en registrert delrunde merkes særskilt. Profilen viser kun faktiske Numerix-resultater. Fase 2.1E bruker Nordic Editorial. Se [design og sammenligning](nordic-editorial.md) for dagens visuelle valg og avvik.

## Numerix i fase 2.1

Numerix har nå 1 000 kontrollerte oppgaver per nivå. Se [motoren](numerix-engine.md) for generering, daglig versjon, hint, statistikk og videre utvidelser.

## Land for land i fase 2.2

Lenken for dagens utfordring åpner eksisterende /verdensquiz med dagens modus valgt. Spilleren starter selv runden. Ved inngang fra spillflaten vises en lenke tilbake til Arkade i forhåndsvisningen. Siden leser lenkevalgene på serveren og rendres derfor per forespørsel. En senere integrasjon kan tilby en liten, eksplisitt og samtykkestyrt resultatkontrakt fra det eksisterende spillet. Bevar kart, landdata, toppliste, personvern og historikk i det eksisterende spillet. Eksisterende samtykkestyrt historikk kan leses for profil og dagens status. Selve spillet og lagringen forblir uendret.

## Selvstendig drift

Ruter og lenker er samlet i registeret, og spillreglene er uavhengige av nettstedets økonomikode. Ved utskillelse må basisadresse, lenker tilbake til nettstedet, metadata og distribusjon tilpasses. Lokal lagring er knyttet til nettleserens opprinnelse og flyttes ikke automatisk til et nytt domene.

## Ressurser

Ingen nye betalte tjenester eller avhengigheter. Anslått ekstra månedskostnad er 0 kr innenfor eksisterende tjenester og kvoter. Faktisk brukt gründertid er ikke målt. Sett av omtrent 2–4 timer til visuell gjennomgang og spilltest. Full Numerix-generator, geografiintegrasjon og synkronisering kan øke omfanget og bør besluttes separat.
