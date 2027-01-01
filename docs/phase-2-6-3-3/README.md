# Fase 2.6.3.4 · Endelig Safari-felt

Grunnleggerens fysiske test av de integrerte variantene viste ingen kontaktlinje og korrekt Kuwait-forslag for A–D. A og B hadde riktig typografi. A er beholdt med vanlig tekstfelt og uten dokumentisolasjon. Den midlertidige tastaturtesten, variantparameteren og iframe-løsningen er fjernet.

## Sammenligning

Før endringen i 392ffc6 lå mobilfeltet i et skjema med `name="quiz-answer"`, id `quiz-answer`, etiketten «Skriv et land» og plassholderen «Norge / Norway». I 392ffc6 ble skjemaet fjernet på mobil, navnet utelatt og id, etikett og plassholder gjort nøytrale. Feltet beholdt teksttastatur, stavekontroll og autocorrect. Variant A i 74e447e brukte samme felt og samme omgivende DOM som 392ffc6. Parameteren valgte variant og inngikk i React-nøkkelen, men A hadde ingen egen synlig struktur eller feltattributter. Den ordinære ruten bruker nå A uten parameter.

Skjemakontekst og feltsignaler kan påvirke Safari. Testene fastslår ikke hvorfor kontaktlinjen forsvant ved den siste fysiske testen. Nettleserens egne innstillinger og tilstand kan også spille inn. En ny fysisk kontroll av de ordinære rutene gjenstår.

Automatiske regresjonstester dekker feltattributter, fokus, overlappende landnavn, duplikater, syntetisk teksterstatning, pause og fjerning av diagnostikkruten. Eksisterende tester dekker kartbevegelser og mobiloppsett.
