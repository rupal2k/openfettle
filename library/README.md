# OpenFettle Librarybox (Cloudflare Pages + D1)

This folder's `wrangler.toml` is **OpenFettle's own** library and admin (owner only). To run your
own library and admin for your organisation, see [HOSTING.md](HOSTING.md): `node setup.mjs` makes a
separate copy in your Cloudflare account.

The videos and articles behind the app's **Library → Videos** and **Articles** tabs (specs:
`docs/specs/2026-11-30-video-library.md`, `docs/specs/2026-12-11-library-articles-quizzes.md`). The app fetches
`library.json` from `https://openfettle-library.pages.dev/`; pictures come from the same site, so the app never
contacts YouTube or Google just to show the list.

## The admin

Open **https://library.openfettle.dpdns.org/admin/** and sign in (Cloudflare Access, owner's email only).
Changes on the `pages.dev` address are always refused. Tabs:

- **Videos**: paste a YouTube or Vimeo link, a video file's https link, or a magnet link (with its licence), press
  **Look up**, check the details, then **Add to the library**. Each row can move to another section (choose, then
  **Move**), be featured, get a quiz, be unpublished back to a draft, or be deleted. Tick **Save as a draft** to
  add one that only the admin sees until you press **Publish**.
- **Articles**: write an article with a live preview, or add a link to a page or podcast elsewhere (the app opens
  it in its browser window; give it the minutes to read or listen). Both take an optional byline, an optional
  picture (any photo: cropped to 16:9 and resized to 500 KB at most) and can be saved as a draft.
- **Featured**: up to 10 items shown first in the app, in order.
- **Sections**: add, rename, reorder or remove sections, then **Save sections**.
- **Settings**: the library's name (leave empty for the public library).

Published changes are live at once (drafts never reach the app or the public pages); phones pick them up within about an hour. The app accepts at most 200 videos, so the
admin refuses more. Rules for what belongs: `docs/specs/2026-11-30-video-library-curation.md`.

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
