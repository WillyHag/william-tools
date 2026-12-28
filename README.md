# William Tools

William Tools is William Hagen's workshop for useful digital helpers, experiments, and playful projects. The site is in Norwegian.

## What's here

- **Budsjettplanlegger** — plan monthly income and expenses. Entries are stored in the visitor's browser.
- **Valgkompass** — compare two alternatives against weighted criteria. Scores are calculated in the browser and not saved.

## Run locally

Install dependencies with `npm install`, then run:

```bash
npm run dev
```

Open http://localhost:3000.

## Build

```bash
npm run build
npm run start
```

The project uses Next.js App Router, React, and Tailwind CSS. Production deployments are managed through Vercel.


## Map data

Country outlines use the [World Atlas country dataset](https://github.com/topojson/world-atlas), derived from Natural Earth. The quiz serves world-atlas 2.0.2 locally from public/atlas with its ISC notice. When updating the file, review coverage of all targets, refresh the SHA-384 integrity value in world-map.tsx and update the browser fixture in CI.


## Global quiz leaderboard

The world quiz leaderboard uses Upstash Redis. Connect an Upstash Redis database to the Vercel project through the Vercel Marketplace. The route reads `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, and also supports Vercel Marketplace `KV_REST_API_URL` and `KV_REST_API_TOKEN` variables.

## Budsjett og gjenoppretting

`budget-v2` og sikkerhetskopien bruker tall i kroner. ID-er er ugjennomsiktige og unike innen hver liste. Samme ID kan finnes i begge. Ingen migrering ved åpning. Nye feltverdier har inntil to desimaler. Bruk komma eller punktum, og grupper eventuelt tusener med mellomrom (også harde og smale harde mellomrom). Punktum som tusenskille krever desimalkomma som i `12.345,50`. Både `12,345` og `12.345` avvises. Ingen automatisk avrunding ved lagring. Inntekt og oppspart beløp kan være null. Nye utgifter og mål må være positive. Negative saldoer er beregnet, ikke registrert. Oversikten avrunder til hele kroner.

JSON-tall med gammel presisjon beholdes ved import og uendret redigering. En endring følger dagens regler. Duplikatnøkler, gjentatte ID-er i samme liste, manglende obligatoriske felt og tall som ville miste sifre ved ny eksport stopper innlesing. Ta vare på rådata ved feil. Ikke slett nettleserdata. Ved lagringsvarsel, eksporter også endringene i fanen før du lukker den. Ved konflikt, sammenlign kopiene separat og velg hvilken som skal importeres. Samtidige skrivinger i to faner er ikke én atomisk transaksjon.

En tidligere feil kan ha gjort 12,345 til 12 345 kr. Ingen kan skille et slikt resultat fra et legitimt beløp bare ved å se på tallet. Sammenlign en kopi med en eldre eksport og egne bilag. Gjenopprett bare bekreftede avvik eller manglende poster. Import erstatter hele budsjettet etter bekreftelse. Eksporter først og kontroller resultatet etter omlasting. Det finnes ingen egen dupliseringskommando.
