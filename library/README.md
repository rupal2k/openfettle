# OpenFettle video library (Cloudflare Pages + D1)

This folder's `wrangler.toml` is **OpenFettle's own** library and admin (owner only). To run your
own library and admin for your organisation, see [HOSTING.md](HOSTING.md): `node setup.mjs` makes a
separate copy in your Cloudflare account.

The list behind the app's **Exercises → Videos** section (spec: `docs/specs/2026-11-30-video-library.md`).
The app fetches `library.json` from `https://openfettle-library.pages.dev/` and opens each video on YouTube.
Thumbnails are served from the same site, so the app never contacts YouTube or Google just to show the list.

## Adding or deleting a video

Open **https://openfettle-library.pages.dev/admin/** and sign in (Cloudflare Access, owner's email only).
Paste a YouTube link, press **Look up**, check the title, length, section and language, then **Add to the library**.
Each row has **Delete**. Changes are live at once; phones pick them up within about an hour. The app accepts
at most 200 videos, so the admin refuses more. Rules for what belongs: `docs/specs/2026-11-30-video-library-curation.md`.

## How it is built

- D1 database `openfettle-library` (`schema.sql`): one row per video, thumbnail included. It is the source of truth.
- `functions/`: `library.json`, the public page `/`, `/thumbs/<id>.webp`, and the admin API under `/api/`.
- `public/admin/`: the admin page. `src/lib.js`: shared checks, page and sign-in verification.
- `/api/*` checks the Cloudflare Access JWT itself (team, audience, admin emails), so it stays shut if Access is
  ever misconfigured. Secrets: `ACCESS_TEAM`, `ACCESS_AUD`, `ADMIN_EMAILS` (`npx wrangler pages secret put ...`).

Run wrangler from this folder, never from the repo root.

```sh
node --test                                    # tests
npx wrangler d1 execute openfettle-library --local --file schema.sql
node seed.mjs && npx wrangler d1 execute openfettle-library --local --file seed.sql   # copy the live list
printf 'DEV_NO_AUTH=1\n' > .dev.vars           # local only: skips sign-in on localhost
npx wrangler pages dev --port 8792             # http://127.0.0.1:8792/admin/
npx wrangler pages deploy                      # site + functions (the list lives in D1, not in the deploy)
npx wrangler d1 export openfettle-library --remote --output backup.sql   # backup
```
