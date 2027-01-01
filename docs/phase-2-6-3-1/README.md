# Fase 2.6.3.1 · Mobilspill og Safari

## Endringer

Mobilens aktive statusrad viser poeng, prosent, tid og pause. Innstillingshjulet er fjernet. Språkvalg og profillenke finnes under «Innstillinger og tilgjengelighet» i pausemenyen. Samme område gir kartnavigasjon med enkelttrykk eller tastatur. Vanlig pause viser tid, fortsett, verdensdeltall og handlingene start på nytt og avslutt. Nullstillingsikonet har roligere farger og beholder en berøringsflate på 44 × 44 px.

Kartets størrelse, tekstfeltets egenskaper, registrering, spillregler og skrivehjelp er beholdt. Desktopkontrollene er uendret.

## Safari og AutoFill

På den rendrerte mobilflaten fant vi ett synlig inputfelt i et skjema. Feltet har `type=text`, `inputmode=text`, `lang=nb`, `autocomplete=off`, `autocorrect=on`, `spellcheck=true`, id og navn `quiz-answer`, etiketten «Skriv et land» og plassholderen «Norge / Norway». Skjemaet har også `autocomplete=off`. Ingen kontakt-, adresse- eller passordfelt omgir det.

[Apple](https://developer.apple.com/documentation/safari-developer-tools/autofill) beskriver flere signaler fra skjema, etiketter og felttyper og opplyser at Safari ignorerer `autocomplete="off"` til fordel for brukerens AutoFill-innstillinger. [WebKits HTML-kode](https://github.com/WebKit/WebKit/blob/main/Source/WebCore/html/Autofill.cpp) tolker standardens autocomplete-verdier. Koden fastslår ikke hvorfor Safaris egen kontaktlinje vises på denne iPhonen. Etikett, plassholder, skjemakontekst og feltnavn kan påvirke nettleserens vurdering. Det er ingen dokumentert nettsideinnstilling som garanterer at kontaktlinjen skjules. Native skriveforslag beholdes i spillfeltet.

## Tastaturtest (historikk)

Den midlertidige ruten og testene ble fjernet i fase 2.6.3.4.

Den midlertidige ruten `/spill/land-for-land/tastaturtest` var tilgjengelig i forhåndsvisning og lokal utvikling. Én variant ble vist om gangen.

- A gjengir dagens feltattributter og skjemakontekst.
- B bruker tekstfelt uten skjema med samme feltnavn og etikett.
- C bruker et frittstående tekstfelt uten navn, med nøytral etikett og plassholder.
- D bruker søkefelt med samme nøytrale etikett og skrivehjelp som C.

Testfeltet har ingen lagring, analyse eller innsending av tekst. Skjemainnsending stoppes også med en rutespesifikk `form-action 'none'`-policy. Testen bruker nettleserens feltverdi direkte. Den inneholder ingen kontaktdata eller skjulte felt.

## Tidligere testprosedyre på fysisk iPhone

1. Åpne tastaturtesten i Safari fra Vercel Preview. Bruk samme tastatur og språk som i spillrunden.
2. Prøv A til D hver for seg. Skriv `kuqait`, noter om «Autofyll kontakt» vises og om «kuwait» foreslås. Trykk på forslaget og kontroller at teksten erstattes.
3. Sammenlign med selve spillet. Kontroller pause, språkvalg, dra, knip og nullstill mens tastaturet er åpent.
4. Meld tilbake hvilken variant som eventuelt fjerner linjen og samtidig beholder skriveforslagene. Ingen globale Safari-innstillinger trenger å endres.

Fysisk Safari kan ikke verifiseres fra automatisert WebKit. Tastaturtesten isolerer feltene og etterligner ikke hele spillflaten, så et resultat må også prøves i spillet.

## Skjermbilder og kontroll

[Mobilspill](screenshots/mobil-spill.png) · [Pause](screenshots/mobil-pause.png) · [Tilgjengelighet](screenshots/mobil-tilgjengelighet.png) · [Tastaturtest](screenshots/tastaturtest.png)

Bildene er tatt i lokal Chromium ved 390 × 844 med syntetiske svar. De viser ingen fysisk iOS-tastaturflate. Den lokale produksjonskontrollen ga HTTP 404 for tastaturtesten med offentlig beta aktivert.
