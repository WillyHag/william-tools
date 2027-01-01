# Spill og søk

De offentlige landingssidene er `/spill`, `/spill/arkade`, `/spill/numerix` og
`/spill/land-for-land`. Metadata og sitemap bruker samme register i
`features/games/config/seo.ts`. Sitemap annonserer sidene bare når
`publicBetaEnabled` er sann. Forhåndsvisninger beholder `noindex`.

Personlige sider, øving, mestring og demoer følger fortsatt layoutens
`noindex, nofollow`. Dagens spill bruker en spørringsparameter med den
vanlige spilladressen som kanonisk URL. Ingen spilleregler eller
lagringsvalg endres av søkemetadataene.

Spillflaten rendres på serveren med standardverdier. Nettleseren leser
fortsatt valgfrie lokale data etter hydrering. Korte spillforklaringer og
vanlige lenker følger etter spillflaten.

`/verdensquiz` beholdes som selvstendig inngang til den eldre quizen med
toppliste. Land for land i Spill har samme quizkjerne og knytter øving til
plattformens fremdrift. Følg med på overlapp i Search Console før eventuell
samordning. En permanent omdirigering krever en egen beslutning.

Delingsbildene er statiske PNG-filer i `public/game-platform/seo`.
`scripts/generate-spill-social.mjs` kan gjenskape dem fra godkjent kunst med
ImageMagick og rsvg-convert. Personlige resultatkort bruker en egen løsning.

Kjør `node --test tests/seo.test.mjs tests/spill-seo.test.mjs` for metadata og
sitemap. Kontroller også et lokalt produksjonsbygg med spillporten både av
og på, og med `VERCEL_ENV=preview`.
