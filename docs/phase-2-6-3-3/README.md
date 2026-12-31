# Fase 2.6.3.3 · Safari-sammenligning

## Observasjoner

I lokal Chromium med mobilvisning hadde både Land for land og Verdensquiz ett inputfelt og ingen skjemaer under aktiv spilling. Feltet hadde id `game-entry`, etiketten «Svar i geografispillet», plassholderen «Skriv svar», ingen name og vanlig tekst med stavekontroll. Diagnostikken hadde samme relevante attributter, men synlig etikett, en enkel div under section og ingen automatisk fokus. Spillfeltet hadde en lengre kjede gjennom HUD, spillbrett og plattform, en skjermleseretikett, en knapp for tømming og React-styrt verdi. Spillet fokuserer feltet ved start og fortsettelse.

Disse forskjellene gir mulige forklaringer. Den konkrete klassifiseringen i Safari kan ikke fastslås med Chromium eller WebKit-testing alene.

## Varianter

- A · Gjeldende integrerte tekstfelt.
- B · Integrert søkefelt med ellers samme etikett og skrivehjelp.
- C · Tekstfelt i eget dokument via en iframe og React-portal. Feltet har ingen skjematilknytning. Spillhendelser og fokus kobles til samme spilllogikk.
- D · Søkefelt i samme isolerte dokument som C. Sammenligningen med B og C skiller dokumentkontekst fra felttype.

Alle bruker samme spillflate. C og D har egen dokumentkontekst, men beholder styrt React-verdi og fokus ved spillstart. Det avviker fra den frittstående diagnostikken. Varianten kan derfor fortsatt gi en annen Safari-opplevelse. Ingen variant er fysisk bekreftet i spillet.

## Bruk

Åpne hver lenke på samme iPhone, start en runde og skriv `kuqait`. Noter kontaktlinjen og ordforlaget. Kontroller erstatning, rask skriving, kartbevegelser, pause og fortsettelse. Bruk samme tastaturinnstillinger gjennom sammenligningen.

Parameteren `inputTest` gjelder bare mobil i forhåndsvisning og lokal utvikling. Produksjon velger A uansett parameter. Desktop beholder eksisterende felt.
