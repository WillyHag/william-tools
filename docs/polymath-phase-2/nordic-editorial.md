# Nordic Editorial · fase 2.1E

Concept G er den godkjente visuelle retningen. Polymath er fortsatt et internt arbeidsnavn. Spillmotoren, progresjonen og lagringsformatene følger fase 2.1C. Se også [grunnlaget](foundation.md).

## Design og avgrensning

`app/spill/platform.css` samler farger, typografi, avstand, kanter, kontrollflater, tallbrikker og bevegelse under `.game-platform`. De samme reglene gjelder de isolerte demonstrasjonene. Økonomiverktøyene og offentlige sider bruker sine eksisterende stiler.

| Token | Lyst | Mørkt |
| --- | --- | --- |
| Papir | #F5EEDC | #252C23 |
| Flate | #FBF4E3 | #30382B |
| Sekundær flate | #E9DFC6 | #394231 |
| Tekst | #293C30 | #F5EACE |
| Sekundær tekst | #505B49 | #C9C2A7 |
| Skillelinje | #B7AD91 | #60664F |
| Handling | #31533E | #D5C18B |
| Terrakotta | #88432E | #ECA985 |
| Fokus | #315F76 | #A6CCDC |
| Tallbrikke | #EEE3C7 | #424B35 |

Noto Serif Display og Noto Sans gjenbrukes fra nettstedets lokale skrifter. Ordmerket, tittelformene og tallene bruker serif. Kontroller og brødtekst bruker sans serif. Dekorative bilder har tom alternativtekst når tittelen allerede forklarer innholdet. Fokus har en synlig ring. Kontroller kan brukes med tastatur og berøring.

## Illustrasjoner og bevegelse

Spillomslagene kommer fra den godkjente prototypen i fase 2.1D.1. Numerix bruker originalens SVG. Land for land er gjengitt til et komprimert WebP-bilde. Kartgrunnlagets lisens ligger i `public/game-platform/nordic/licenses/`.

Elefanten og papirfuglen er plattformmaskoter. Stillbildet og de korte WebP-sekvensene er gjengitt fra prototypens originale lag og ledd. Landingen og ørebevegelsen startes ved aktivering. Fullført dagsoversikt, rekord og nivåøkning kan vise en kort feiring. Maskotene vises ikke under aktiv problemløsning. Redusert bevegelse viser stillbildet og demper effektene. Animasjonsfilene hentes først når de brukes.

## Data og spill

Dagens Numerix-status kommer fra spillerens faktiske resultater. Geografistatus leses bare fra eksisterende historikk med samtykke. En delvis runde merkes som registrert, og 100 prosent merkes fullført. Uten lagret historikk vises ingen antatt fullføring. Den direkte geografilenken åpner det eksisterende spillet med dagens valg. Spillmotor, tidtaking, hint, XP og lagring er uendret.

Profilens rekorder beregnes fra kvalifiserte klassiske resultater per vanskelighetsgrad. Demonstrasjonene har egne syntetiske data som ikke lagres eller overføres til profilen.

## Visuell gjennomgang

Bildene sammenligner godkjent Concept G med den faktiske lokale forhåndsvisningen. Venstre side viser prototypen. Høyre side viser implementasjonen. Desktop bruker 1425 × 900 synlige piksler, med 1440 × 900 for Arkade. Mobil bruker 375 × 844. De seks påkrevde breddene 320, 390, 430, 768, 1024 og 1440 er kontrollert separat i begge temaer.

| Visning | Lys desktop | Mørk desktop | Lys mobil | Mørk mobil |
| --- | --- | --- | --- | --- |
| I dag | [Sammenligning](screenshots/nordic-editorial/sammenligning/today-light-desktop.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/today-dark-desktop.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/today-light-mobile.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/today-dark-mobile.webp) |
| Arkade | [Sammenligning](screenshots/nordic-editorial/sammenligning/arcade-light-desktop.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/arcade-dark-desktop.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/arcade-light-mobile.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/arcade-dark-mobile.webp) |
| Numerix | [Sammenligning](screenshots/nordic-editorial/sammenligning/numerix-light-desktop.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/numerix-dark-desktop.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/numerix-light-mobile.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/numerix-dark-mobile.webp) |
| Min profil | [Sammenligning](screenshots/nordic-editorial/sammenligning/profile-light-desktop.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/profile-dark-desktop.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/profile-light-mobile.webp) | [Sammenligning](screenshots/nordic-editorial/sammenligning/profile-dark-mobile.webp) |

Enkeltbilder av implementasjonen finnes i [implementasjon](screenshots/nordic-editorial/implementasjon/). Skjermbildene bruker en isolert, syntetisk profil med 32 klassiske resultater og 700 XP. Numerix er startet og har ett trekk i historikken. Tid og tall følger den faktiske oppgaven. Testprofilen finnes bare i nettlesertesten.

## Synlige avvik

- Start skjuler måltall og tall til spilleren begynner. Oppgavens reelle tall, tid og resultater avviker fra prototypens eksempel.
- Dagens geografistatus avhenger av eksisterende samtykkestyrt historikk. En delvis registrert runde vises som registrert. Uten historikk kan fullføring ikke fastslås.
- Navigasjonen viser også nivå. Spillkortene beholder egne handlinger for dagens utfordring. Profilen viser flere faktiske statistikker, filtre og personvernvalg enn prototypen.
- Maskotene bruker korte, forhåndsgjengitte sekvenser fra originalens lag. Ved redusert bevegelse brukes et stillbilde. Illustrasjoner og detaljer kan derfor avvike litt fra lerretets kontinuerlige bevegelse.
- På mobil flyttes beregningshistorikken under brettet. Spillkontroller og hjelpetekst kan gi mer rulling enn i prototypen.

## Ytelse

Målingen sammenligner samme lokale produksjonsbygg med utgangspunktet for PR #61, commit `b8babe9`. Hvert unike skript og stilark fra rutens HTML ble gzip-komprimert separat. HTML, bilder og senere hentede ressurser er utelatt.

| Rute | Skript før | Skript etter | Endring |
| --- | ---: | ---: | ---: |
| /spill | 183 653 | 184 604 | +951 |
| /spill/arkade | 183 653 | 184 605 | +952 |
| /spill/numerix | 210 836 | 211 148 | +312 |
| /spill/min-profil | 188 491 | 188 658 | +167 |
| / | 176 722 | 176 631 | −91 |

Spillrutenes stilark økte fra 13 437 til 13 959 gzip-byte. Forskjellen på forsiden kan skyldes komprimering av byggeskript. Ingen spillstil eller nye skrifter er lagt til på forsiden.

Spillomslagene var 3 050 rå byte samlet i utgangspunktet. De godkjente omslagene bruker 4 546 byte SVG og 137 474 byte WebP. Den nye, statiske maskoten bruker 57 428 byte på I dag. Landings-, øre- og feiringssekvensene bruker henholdsvis 71 578, 165 456 og 372 652 byte og hentes ved bruk. Kartillustrasjonen er komprimert fra prototypens store SVG. Lokale skrifter gjenbrukes. Ingen ny animasjonsbibliotek eller tjeneste er lagt til.

## Videre arbeid

Fase 2.3 kan utforme en samlet visning av globale og spillspesifikke nivåer, med egne nivåillustrasjoner og rikere belønningsforløp. Dagens visning bruker eksisterende nivåer og XP. Full visuell integrasjon av selve geografispillet tilhører fase 2.2.

## Verifikasjon

- TypeScript, ESLint, enhetstester og produksjonsbygg bestod lokalt.
- De eksisterende spill- og statistikkprøvene bestod. De dekker blant annet start, neste oppgave, tastatur, berøring, regnetegn, hint, XP, tid, rekorder, grafer, feiringer, geografilenker og isolert lagring.
- Den nye nettleserprøven bestod ved alle seks bredder i begge temaer. Axe fant ingen brudd på de valgte WCAG 2/2.1 A/AA-reglene på de fire sidene i den syntetiske testprofilen.
- Sammenligningsbildene kan gjenskapes med `tests/nordic-editorial-browser.mjs` og `scripts/compare-nordic-editorial.sh`. Sistnevnte bruker ImageMagick og en lokal Noto Sans-skrift.
