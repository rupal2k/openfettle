# OpenFettle guide (Cloudflare Worker + Workers AI + D1)

The Worker behind **Ask OpenFettle** (spec: `docs/superpowers/specs/2026-12-21-ask-openfettle-guide-design.md`).
The app and the website send a short chat; the Worker answers with a reply and up to 3 place ids from the
app's places list. Anything that goes wrong returns `fallback: true`, and the client answers with offline
keyword matching instead.

Run wrangler from this folder, never from the repo root.

## API

`POST /guide/chat` (or `/chat`), JSON body:

```json
{ "messages": [{ "role": "user", "text": "where are my blood tests" }], "lang": "en", "mode": "app", "client": "<32 hex>" }
```

Answer, always `200`: `{ "reply": string|null, "places": [ids], "fallback": boolean, "crisis"?: true }`.
`OPTIONS` answers CORS preflights. Other origins get `403`. Allowed origins: `https://openfettle.dpdns.org`,
`https://localhost`, `capacitor://localhost`, `http://localhost:5173`.

## What it checks, in order

1. Origin, path, body at most 16 KB, the latest 12 messages kept (each cut to 500 characters), last one from the user.
2. Burst: 10 requests a minute per IP (rate-limiting binding `BURST`). The IP is not stored or logged.
3. Crisis wording in the latest message (`src/crisis.js`, a copy of the app's): skips the model and returns a
   fixed helpline reply (`crisis: true`; app: place `talk-to-someone`; site: findahelpline.com).
4. Person: app `client` must be 32 lowercase hex characters; site visitors are keyed by SHA-256(IP + daily salt),
   salt = SHA-256(`SALT_SEED` + UTC date).
5. Daily caps in D1 (`src/limits.js`): 30 messages per person, 175 for the whole site (30% of the ~580 measured on gpt-oss-20b), and
   nothing more once Workers AI reports the free daily allowance used up (until 00:00 UTC). Counter rows
   hold only a key and a number; earlier days' rows are deleted on the first message of a new day.
6. Model `@cf/openai/gpt-oss-20b` (the planned Qwen3-30B was deprecated on 2026-11-20), low reasoning, 200 tokens at
   most, output constrained to the JSON schema `{"reply", "places"}` with place ids as an enum; unknown ids are dropped, the reply is cut to 400 characters at a sentence end.
   Site mode only uses places whose `since` is at most `RELEASED` (in `wrangler.jsonc`; bump it each release).

Logs never contain chat text: only error codes and token counts.

## Places list

`npm run build` runs `build-places.mjs`: it writes `src/places.json` (`id`, `name`, `about`, `since`) from
`frontend/src/lib/guide/places.js` and copies `frontend/src/lib/guide/crisis.js` to `src/crisis.js`.
Both generated files are committed. Run it after changing either app file.

## Tests

```sh
npm test            # node --test, no Cloudflare needed (D1 is faked with node:sqlite)
```

## First setup (owner, once; needs the account owner's OK)

```sh
npm i
npx wrangler d1 create openfettle-guide                  # copy the printed database_id into wrangler.jsonc
npx wrangler d1 execute openfettle-guide --remote --file schema.sql
npx wrangler secret put SALT_SEED                        # any long random string, e.g. `openssl rand -hex 32`
npm run deploy
```

The Worker has no `workers.dev` address: the site Worker forwards `openfettle.dpdns.org/guide/*` to it
through a service binding.

## Local run

```sh
echo SALT_SEED=dev-only-seed > .dev.vars                 # git-ignored
npx wrangler d1 execute openfettle-guide --local --file schema.sql
npm run dev                                              # http://localhost:8787/guide/chat
node eval.mjs                                            # 20 sample questions; uses a little of the real AI allowance
```

The AI binding always runs on Cloudflare, even in local dev, so local runs use the real daily allowance.

## Self-hosting

An organisation can deploy its own copy: change `name`, the D1 database and the allowed origins in
`src/worker.js`, then point its app build at it with `VITE_GUIDE_BASE`.
