# Fase 2.2B.1 · Spilling og kartnavigasjon

## Endringer

Spillflaten viser land, tid og kart med mindre avstand under en runde. På mobil skjules den overordnede navigasjonen mens runden pågår. Innstillinger åpnes med tannhjulet. Lagringsvalg, forklaringer og sletting ligger i Min profil under Innstillinger.

Verdensrunder har kartutsnitt for verden og de seks kontinentene. Utsnittet endrer bare kameraet. Landlisten, klokken og poengene følger fortsatt den valgte spillrunden. Tallene bruker samme kontinentregler som spillet, også for land som inngår i flere regioner. Manuell zoom og panorering er fortsatt tilgjengelig. Oseania bruker den eksisterende stillehavsprojeksjonen. Ved redusert bevegelse bytter kartet utsnitt direkte.

De tre lagringsvalgene for spillprofil, eldre quizrekorder og detaljert geografihistorikk er fortsatt uavhengige. Ingen ny forespørsel om lagring vises under spill. Sletting bruker de eksisterende, avgrensede lagringsfunksjonene.

## Bilder og kontroll

Før- og etterbilder viser samme tre syntetiske svar i en aktiv verdensrunde. Bildene er tatt i lokal forhåndsvisning ved 1280 × 800 og 390 × 844. Se `screenshots/geography-2-2b1/`.

`tests/geography-navigation-browser.mjs` kontrollerer kartutsnitt, landtall, fullført Oseania, inputfokus, tid, panorering og separate slettevalg. Testen bruker simulert toppliste. Den kjøres med `TEST_ORIGIN`, `PLAYWRIGHT_PATH` og `CHROME_PATH` mot et lokalt bygg med forhåndsvisning aktivert.

Mobiltestene bruker Chromium med berøringssimulering. Det faktiske skjermtastaturet på fysiske enheter er ikke verifisert. Fase 2.2C og 2.3 er ikke påbegynt.
