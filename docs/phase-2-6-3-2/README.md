# Fase 2.6.3.2 · Safari-felt

Variant C er valgt. I grunnleggerens iPhone-test fjernet C og D kontaktlinjen og foreslo Kuwait. C bruker vanlig tekstfelt med nøytral etikett og plassholder, uten skjematilknytning eller feltnavn. Det gir naturlig teksttastatur og enkel tilgjengelig navngivning uten søkefeltets ekstra semantikk.

Mobilfeltet har id `game-entry`, etiketten «Svar i geografispillet», plassholderen «Skriv svar», `type=text`, `inputmode=text`, `lang=nb`, `autocomplete=off`, `autocorrect=on` og `spellcheck=true`. Endringer og komposisjon håndteres som før. Enter håndteres direkte i feltet. Desktop beholder sitt eksisterende skjema og felt.

Tastaturtesten forblir tilgjengelig i Preview på `/spill/land-for-land/tastaturtest`. Grunnleggeren må kontrollere den integrerte spillflaten på fysisk iPhone før produksjonsvurdering. Safari styrer egne AutoFill-forslag, så utfallet kan variere mellom enheter.
