# Polymath · progresjon i fase 2.3B

## Regnskap

Global XP er summen av Numerix og Land for land. En tildeling føres én gang i sitt spill. Global og spill-XP skal aldri summeres sammen. XP beskriver aktivitet og er ingen måling av intelligens. Mestring og personlige rekorder følger sine egne regler.

Numerix gir 10, 20, 35 eller 50 XP for lett, middels, vanskelig og ekspert. Strategitips er tillatt. Konkrete hint og vist løsning gir 0. Oppgave-ID er nøkkelen for engangsbetaling. Dagens Numerix gir i tillegg 5 XP ved uavhengig fullføring på oppgavens UTC-dag.

Land for land gir 1 XP per riktig uhjulpet førstesvar per land, ferdighet og UTC-dag. Fri gjenkalling, navngivning på kart og kartfunn holdes atskilt. Tilpasset øving bruker samme grunnregel og får ingen omfangsbonus. Avbrutte runder beholder grunn-XP. Avsluttede eller tidsutløpte runder får ved minst 90 % eller 100 % henholdsvis 10/20 XP for verdensdel og 25/50 XP for verden. Minst ett land må være nybetalt den dagen. Bare differansen til dagens høyeste omfangsbonus betales. Dagens geografi gir 5 XP ved minst åtte riktige førstesvar ved avslutning eller tidsutløp på samme UTC-dag.

## Nivåer

For k fullførte økninger, q = gulv(k/5) og r = k mod 5 er samlet krav T(k) = b·k + d·[5·q·(q−1)/2 + q·r]. Nivået er 1 pluss største k med T(k) ≤ XP. Globalt brukes b = 100 og d = 25. Spill bruker b = 75 og d = 15. Binærsøk finner nivået uten fast nivågrense. Eksempelvis gir 600 global XP nivå 6 med 25 XP igjen til nivå 7.

## Prestasjoner

Første steg krever positiv XP. Begge fag krever positiv XP i begge spill. Sju aktive dager krever sju ulike UTC-dager med positiv XP. Et steg videre krever en tid på høyst 95 % av tidligere beste etter fem sammenlignbare gyldige forsøk. Kartograf og Verdensborger krever riktige uhjulpne førstesvar på alle land i henholdsvis en verdensdel og verden i én avsluttet runde og én ferdighet. Tallknuser krever 100 ulike XP-kvalifiserende Numerix-oppgaver. Genistrek krever én uavhengig ekspertoppgave. Merker gir ingen ekstra XP og beholder første opptjeningsdato.

## Lagring og migrering

Standard er minne i den åpne økten. Eksisterende samtykke for spillprofilen styrer lokal progresjonslagring. Den nye nøkkelen er `polymath:progression:v2`. Validerte Numerix-resultater fra profil v1 importeres én gang når en v2-kopi mangler. Historiske geografirekorder og mestring gir ingen importert XP. Profilens navn, hjelpestatus og eksisterende statistikk beholdes. Lagringen bruker Web Locks rundt lesing, kontroll og skriving av progresjon. Faner leser endringer gjennom lagringshendelser. Ved ukjent eller skadet innhold beholdes rådataene, og spilleren får beskjed. Uten tilgjengelig sikker lagring fungerer spillene i økten.

Sletting av spillprofilen fjerner bare profilens samtykke, profilkopi og progresjonskopi. Geografihistorikk og mestring har egne kontroller. Økonomidata berøres aldri. Ved ny aktivering etter sletting kan den åpne øktens fremdrift lagres på nytt. Nettleserdata kan forsvinne ved sletting av nettleserdata.

## Integritet og senere utfordringer

`applyEvent` er felles inngang for spillene. Numerix bruker stabil oppgave-ID, geografi bruker land og ferdighet i gjeldende UTC-dag, og dagsbonus og høyeste omfangsbonus lagres sammen med summene. Tidligere UTC-dager kan ikke rulle tilbake det aktive dedupliseringsvinduet. Oppgave-ID-er og aktive dagsnøkler begrenser historikken. En mislykket skriving overskriver ikke tidligere data. Ved konkurrerende faner kan umiddelbar visning være foreløpig til lagringshendelsen er behandlet.

Fremtidig daglig navigasjon kan bruke eksisterende daglige spill-ID-er og sende samme kvalifiserte hendelser. Kalender, streak og deling ligger utenfor denne fasen. Demonstrasjonene på `/spill/progresjon-demo` og `/spill/feiring-demo` bruker egne fiktive data og er tilgjengelige gjennom eksisterende forhåndsvisningsport.

## Kontroll og kostnader

Lokale produksjonsbygg av PR-grunnlaget og denne endringen ble målt med Chromium, tom nettleserprofil og samme ruter. Tabellen viser ekstra overførte JavaScript-byte fra ressursmålingen, med komprimering slik den ble levert av den lokale Next-serveren.

| Rute | Grunnlag | Fase 2.3B | Endring |
|---|---:|---:|---:|
| I dag | 153 416 | 158 803 | +5 387 |
| Numerix | 179 674 | 184 007 | +4 333 |
| Land for land | 174 071 | 179 688 | +5 617 |
| Min profil | 159 244 | 165 399 | +6 155 |

En syntetisk progresjonskopi med 1 000 Numerix-oppgaver og 197 land i én ferdighet brukte 37 942 UTF-8-byte som JSON. Gzip ville gitt 4 090 byte, men lokal lagring bruker den ukomprimerte teksten. Dagens Numerix-ID-er lagres som bitkart per år og regelversjon. Eksisterende profil og eventuell separat geografihistorikk kommer i tillegg.

Målingen kan gjentas med `tests/progression-costs.mjs` og to lokale servere. Nettlesertestene dekker blant annet daglig omspill, to faner, skadet lagring, øktmodus, tastatur, redusert bevegelse og berøring i emulert mobilnettleser. Skjermleser med fysisk enhet og fysisk berøring er ikke verifisert.

Skjermbilder fra det lokale produksjonsbygget med fiktive data finnes i [skjermbildemappen](polymath-screenshots/). Se særlig [Numerix-feiring](polymath-screenshots/02-numerix-prestasjon-laptop.png), [profil](polymath-screenshots/03-profil-laptop.png), [samling](polymath-screenshots/04-samling-laptop.png) og [mobilfeiring](polymath-screenshots/06-feiring-mobil.png).
