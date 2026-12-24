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

Country outlines use the [World Atlas country dataset](https://github.com/topojson/world-atlas), derived from Natural Earth. The quiz fetches map outlines from jsDelivr.


## Global quiz leaderboard

The world quiz leaderboard uses Upstash Redis. Connect an Upstash Redis database to the Vercel project through the Vercel Marketplace. The route reads `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, and also supports Vercel Marketplace `KV_REST_API_URL` and `KV_REST_API_TOKEN` variables.
