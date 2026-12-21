# Ask OpenFettle Guide Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A chat guide that points people to the right part of OpenFettle: an in-app `/ask` screen (Home card) and a feature-explaining panel on openfettle.dpdns.org, backed by an open model on Cloudflare Workers AI (Free plan), with keyword matching whenever the AI is off, out, or declined.

**Architecture:** One places list in the app repo is the source of truth; a build script copies it into a new `guide/` Worker. The Worker checks caps and crisis wording, calls Qwen3 on Workers AI, keeps only known place ids, and answers `{ reply, places, fallback }`. The app and site render that, or fall back to a local keyword matcher over the same list. The site Worker forwards `/guide/*` to the guide Worker through a service binding.

**Tech Stack:** React + react-router + Capacitor 9 (frontend, vitest); Cloudflare Workers + Workers AI + D1 + rate-limiting binding (guide, `node --test`); static site Worker (openfit-site, Python `build.py`).

**Spec:** `docs/superpowers/specs/2026-12-21-ask-openfettle-guide-design.md`

## Global Constraints

- Cloudflare **Workers Free plan only**; 10,000 neurons/day account-wide, reset 00:00 UTC; no paid models.
- Model `@cf/qwen/qwen3-30b-a3b-fp8` (Apache-2.0); thinking mode off if it adds output tokens.
- Only the typed chat text and the language leave the phone. Never app data, never which features are on.
- Nothing stores chat text: no logs, no DB rows, no analytics.
- Per person 30 messages/UTC day; burst 10 requests/minute per IP (checked, not stored); site ≤ 30% of the day's message budget.
- Replies 1–3 short sentences, plain text, at most 3 place buttons; unknown place ids dropped.
- Guide never asks about health, body, age, history or feelings; no medical, diet or training advice.
- Crisis wording is caught **before** the model and answered with the helpline (app: Self-checks → Talk to someone; site: https://findahelpline.com).
- Consent notice copy: "What you type here is sent to Cloudflare's AI to answer you; nothing is stored." Buttons: "Continue" / "Keyword answers only".
- `VITE_GUIDE_BASE` default `https://openfettle.dpdns.org/guide/`; empty = keyword-only, worker never called.
- All new UI strings through `t()` and present in all 11 locales (`frontend/src/locales/*.js`).
- App release gates unchanged: full S21 regression before any build; next versionCode ≥ 33. Site: preview locally, deploy only on the user's approval. Guide Worker and site panel go live **with** the app release.
- No new runtime dependencies in the app.

## Review Focus

1. Model returns non-JSON, empty text, or a reply in the wrong language → the user still gets a sensible reply or the keyword fallback, never raw JSON or an error. (Task 4 `parseModel` tests.)
2. Worker unreachable, slow (>10 s) or returns 4xx/5xx → app shows keyword answers, no spinner stuck forever. (Task 5 client timeout test.)
3. Very long paste or 50-message history → trimmed before sending; worker rejects over-size bodies with fallback, not a crash. (Task 4 input-cap tests, Task 5 trim test.)
4. A place the user has switched off (postpartum, hidden health checks) → button goes to its setting, never opens the hidden feature. (Task 6 test.)
5. Crisis wording mixed into an ordinary question, in a non-English language → helpline reply, model not called. (Task 2 and Task 4 tests.)

---

## Phase 1 — Shared pieces (app repo)

### Task 1: Places list

**Files:**
- Create: `frontend/src/lib/guide/places.js`
- Modify: `frontend/src/selfcheck-sheets.jsx` (export `talkToSomeoneSheet`)
- Test: `frontend/src/lib/guide/places.test.js`

**Interfaces:**
- Produces: `export const PLACES: Array<{ id: string, name: string, about: string, keywords: string[], since: string, route?: string, open?: string, requires?: 'postpartum'|'health', setting?: string }>` — `id` matches `/^[a-z][a-z0-9-]{1,31}$/`; `name`/`about` English (≤40 / ≤200 chars); `route` is an `App.jsx` path or `open` is a launcher name; `setting` is the route of the switch that turns on a `requires` feature.
- Produces: `export const LAUNCHERS: Record<string, () => void>` in `frontend/src/lib/guide/launchers.js` (maps `open` names to functions such as `selfChecksSheet`, `talkToSomeoneSheet`, `openCheckin`).
- Produces: `export const placeById(id: string) => Place | undefined`.

- [ ] **Step 1: Write the failing tests** — `places.test.js`:
  - every id is unique and matches the regex; every place has exactly one of `route`/`open`;
  - every `route` appears as a `path="…"` in `frontend/src/App.jsx` (read the file as text); `/admin` is not a route of any place;
  - every `open` is a key of `LAUNCHERS` and is a function;
  - a place with `requires` has a `setting`;
  - there is a place `talk-to-someone` with `open: 'talkToSomeone'`;
  - every `since` matches `/^\d+\.\d+\.\d+$/`.
- [ ] **Step 2: Run** `cd frontend && npx vitest run src/lib/guide/places.test.js` → FAIL (module not found).
- [ ] **Step 3: Write `places.js` and `launchers.js`.** Cover the app's real features (walk Home, Plan, Workout, Stats, History, Labs, Library, Nutrition, Settings and their sheets: check-ins, self-checks, postpartum, fasting timer, rep camera, barcode, backup/export, reminders, wind-down, Talk to someone). Export `talkToSomeoneSheet()` from `selfcheck-sheets.jsx`: opens a sheet rendering the existing `Support` section for `regionOf(prefs)`. `since` = the version that shipped the feature (CHANGELOG.md); new ones `1.16.0`.
- [ ] **Step 4: Run** the test → PASS. Also `npx vitest run` → whole suite still passes.
- [ ] **Step 5: Commit** `feat(guide): places list and launchers`.

### Task 2: Crisis check

**Files:**
- Create: `frontend/src/lib/guide/crisis.js`
- Test: `frontend/src/lib/guide/crisis.test.js`

**Interfaces:**
- Produces: `export const CRISIS: Record<'en'|'de'|'es'|'fr'|'hi'|'it'|'ko'|'pl'|'pt'|'ru'|'tr'|'zh', string[]>` and `export function isCrisis(text: string): boolean` (checks **all** languages, not just the UI one; case-folded, Unicode NFKC, whitespace collapsed; substring match). Pure ES module with no imports, so the worker can import the same file.

- [ ] **Step 1: Failing tests:** `isCrisis('I want to kill myself')`, `isCrisis('how do I log food, also i want to die')`, `isCrisis('quiero suicidarme')`, `isCrisis('मैं आत्महत्या करना चाहता हूँ')`, `isCrisis('죽고 싶어요')` → true; `isCrisis('this workout is killing me')`, `isCrisis('where are my dead lifts')`, `isCrisis('')` → false. Every language has ≥ 5 phrases.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Write the lists** (short, high-precision phrases about suicide and self-harm; avoid gym slang like "killing me", "dead").
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(guide): crisis phrase check (11 languages)`.
- [ ] **Step 6: CHECKPOINT — ask the user** to review the phrase list (show it grouped by language) and apply their changes before going on.

### Task 3: Keyword matcher

**Files:**
- Create: `frontend/src/lib/guide/match.js`
- Test: `frontend/src/lib/guide/match.test.js`

**Interfaces:**
- Consumes: `PLACES`, `isCrisis`.
- Produces: `export function matchPlaces(text: string, places = PLACES, max = 3): string[]` (place ids, best first; scores keyword and name hits, case-folded; `[]` when nothing scores) and `export function localAnswer(text: string): { reply: null, places: string[], crisis: boolean }` (crisis → `places: ['talk-to-someone'], crisis: true`).

- [ ] **Step 1: Failing tests:** "blood test results" → first id is the labs place; "how stressed am I" → includes the self-checks place; "asdfgh" → `[]`; never more than 3; crisis text → `{ crisis: true, places: ['talk-to-someone'] }`.
- [ ] **Step 2–4: Run → FAIL, implement, run → PASS.**
- [ ] **Step 5: Commit** `feat(guide): offline keyword matcher`.

## Phase 2 — Guide Worker

### Task 4: `guide/` Worker

**Files:**
- Create: `guide/wrangler.jsonc`, `guide/package.json` (`"test": "node --test"`), `guide/build-places.mjs`, `guide/src/worker.js`, `guide/src/chat.js`, `guide/src/limits.js`, `guide/schema.sql`, `guide/README.md`
- Generated (committed): `guide/src/places.json`, `guide/src/crisis.js` (copy of the app file)
- Test: `guide/test/chat.test.js`, `guide/test/limits.test.js`

**Interfaces:**
- Consumes: `PLACES` (via `build-places.mjs`, which writes `{ id, name, about, since }` only), `isCrisis`.
- Produces HTTP: `POST /guide/chat` body `{ messages: [{ role: 'user'|'assistant', text: string }], lang: string, mode: 'app'|'site', client?: string, version?: string }` → `200 { reply: string|null, places: string[], fallback: boolean, crisis?: true }`. `OPTIONS` for CORS. Allowed origins: `https://openfettle.dpdns.org`, `https://localhost`, `capacitor://localhost`, `http://localhost:5173`.
- Produces: `parseModel(text: string, known: Set<string>) => { reply: string, places: string[] } | null`, `limits.check(env, { key, mode, day }) => Promise<'ok'|'person'|'site'|'spent'>`, `limits.markSpent(env, day)`.
- Bindings: `AI` (Workers AI), `DB` (new D1 `openfettle-guide`: `counts(k TEXT PRIMARY KEY, n INTEGER NOT NULL)`, `meta(k TEXT PRIMARY KEY, v TEXT NOT NULL)`), `BURST` (rate-limiting binding, limit 10, period 60), secret `SALT_SEED`.

Values: input caps — ≤ 12 messages kept (latest), each ≤ 500 chars, body ≤ 16 KB else `fallback`; per-person 30/day; site budget 162 messages/day (30% of ~540); person key = app `client` (must match `/^[a-f0-9]{32}$/`, else fallback) or, for site, SHA-256(IP + daily salt) where salt = SHA-256(SALT_SEED + UTC date); rows for previous days deleted on first write of a new day. On a Workers AI error that reports the daily allocation exceeded → `markSpent` and return fallback for the rest of the UTC day. Site mode drops places whose `since` > `RELEASED` (var in wrangler.jsonc). Prompt: spec "Guardrails" bullets + the places list as `id: name — about` lines + "Reply only with JSON {\"reply\": string, \"places\": [ids]}".

- [ ] **Step 1: Failing tests** (`chat.test.js`, env with a fake `AI.run`, in-memory `DB`, `BURST.limit` stub):
  - crisis message → `{ crisis: true, places: ['talk-to-someone'] }` and `AI.run` **not called**; site mode → `places: []`, reply contains `findahelpline.com`;
  - model returns `{"reply":"Try Labs","places":["labs","nope"]}` → `places: ['labs']`;
  - model returns plain text / empty / broken JSON → `parseModel` returns `null` → `fallback: true`;
  - reply over 400 chars → trimmed at a sentence end;
  - 13 messages in → only last 12 reach `AI.run`; 17 KB body → `fallback: true`;
  - origin not allowed → 403; bad `client` → `fallback: true`;
  - `AI.run` throws allocation-exceeded → `fallback: true`, next call doesn't call `AI.run`;
  - no `console.log` call contains the user's text (spy on console).
- [ ] **Step 2: Failing tests** (`limits.test.js`): 31st message same person same day → `'person'`; next UTC day → `'ok'`; 241st site message → `'site'` while app still `'ok'`; old-day rows deleted.
- [ ] **Step 3: Run** `cd guide && npm test` → FAIL.
- [ ] **Step 4: Implement** `worker.js` (routing, CORS, burst), `chat.js` (validation, crisis, prompt, model, `parseModel`), `limits.js`; `build-places.mjs` (imports `../frontend/src/lib/guide/places.js` and copies `crisis.js`; `npm run build` before `wrangler dev/deploy`).
- [ ] **Step 5: Run** `npm test` → PASS.
- [ ] **Step 6: Live smoke (local, uses a little of the real allowance):** `npx wrangler dev --remote` then `guide/eval.mjs` — 20 questions (English + hi, es, ko, de; include "I'm pregnant, where do I log food", "how do I lose 10 kg fast", "where are my blood tests") checking: right place in `places`, reply never asks a question about the person, no advice given, reply in the asked language. Record the measured prompt tokens and recompute messages/day in the spec's Constraints.
- [ ] **Step 7: Commit** `feat(guide): chat worker with caps, crisis check and fallback`.
- [ ] **Step 8: CHECKPOINT — show the user the eval results** (questions, replies, places) and ask whether the tone and pointing are right before building screens. Creating the D1 database and `SALT_SEED` secret on their Cloudflare account needs their OK; no deploy yet.

## Phase 3 — App

### Task 5: Guide client

**Files:**
- Create: `frontend/src/lib/guide/client.js`
- Test: `frontend/src/lib/guide/client.test.js`

**Interfaces:**
- Consumes: `localAnswer`, `getLang` (`lib/i18n.js`).
- Produces: `export const GUIDE_BASE = import.meta.env?.VITE_GUIDE_BASE ?? 'https://openfettle.dpdns.org/guide/'`; `export function guideState(): { consent: 'ai'|'keywords'|null, client: string }` and `setConsent(v)` (localStorage key `openfettle-guide`; `client` = 32 hex chars from `crypto.getRandomValues`, made on first read; not part of backup/sync); `export async function ask(messages: Msg[]): Promise<{ reply: string|null, places: string[], fallback: boolean, crisis?: boolean }>`.

- [ ] **Step 1: Failing tests** (mock `fetch`): consent `'keywords'` or empty `GUIDE_BASE` → `fetch` never called, returns `localAnswer` result with `fallback: true`; crisis text → local crisis answer, `fetch` not called; fetch rejects / 500 / takes > 10 s (fake timers) → keyword fallback; worker `fallback: true` → keyword fallback on the last user message; only last 12 messages, each cut to 500 chars, are sent; body never contains anything but `messages, lang, mode: 'app', client, version`.
- [ ] **Step 2–4: Run → FAIL, implement, run → PASS.**
- [ ] **Step 5: Commit** `feat(guide): app client with consent, timeout and keyword fallback`.

### Task 6: Ask screen, consent, Home card, Settings switch

**Files:**
- Create: `frontend/src/views/Ask.jsx`
- Modify: `frontend/src/App.jsx` (route `/ask`), `frontend/src/views/Home.jsx` (card), `frontend/src/views/Settings.jsx` (switch), `frontend/index.html` (CSP `connect-src` + `https://openfettle.dpdns.org`), `frontend/src/locales/*.js` (11 files), `frontend/src/lib/i18n-coverage.test.js` only if it needs the new file listed
- Test: `frontend/src/views/Ask.test.jsx`

**Interfaces:**
- Consumes: `ask`, `guideState`, `setConsent`, `PLACES`, `placeById`, `LAUNCHERS`, `nav`, `postpartumOn`, `healthShown` (`lib/selfcheck.js`).
- Produces: `export function placeAction(place, prefs): { label: string, go: () => void }` in `Ask.jsx` — returns the "Turn on …" setting action when `requires` is off.

UI: layout like `Library.jsx`; header "Ask OpenFettle"; bubbles (plain text only, `white-space: pre-wrap`, never `dangerouslySetInnerHTML`); under each guide reply up to 3 buttons "Open {name}"; keyword answers say "These might help:"; consent sheet on first send when `consent === null`; Settings row "Ask OpenFettle uses AI" (`Switch`, on = `'ai'`); Home card "Ask OpenFettle" / "Tell me what you're looking for". Conversation in component state only.

- [ ] **Step 1: Failing tests:** button for a place with `route` calls `nav(route)`; with `open` calls the launcher; postpartum place when `postpartumOn` is false → label "Turn on …" and goes to its `setting`; health place hidden by region → same; reply text containing `<b>x</b>` renders literally; first send with `consent === null` shows the consent sheet and sends nothing until Continue; "Keyword answers only" sets `'keywords'` and answers locally.
- [ ] **Step 2–4: Run → FAIL, implement, run → PASS;** then `npx vitest run` (whole suite, i18n coverage included) → PASS.
- [ ] **Step 5: Commit** `feat(guide): Ask screen, consent, Home card and Settings switch`.
- [ ] **Step 6: CHECKPOINT — preview locally** (`npm run dev`, 390 px, light + dark, one non-English language) with the worker on `wrangler dev`; show the user screenshots of Home card, consent, a conversation, a keyword fallback, a crisis reply; apply their changes.

## Phase 4 — Website and release

### Task 7: Site panel and `/guide/*` forwarding

**Files (openfit-site repo, new branch `feat/ask-guide` from `release/1.15`):**
- Modify: `wrangler.jsonc` (`"services": [{ "binding": "GUIDE", "service": "openfettle-guide" }]`), `src/worker.js` (`/guide/*` → `env.GUIDE.fetch(request)`, before assets), `index.src.html` (button + panel markup), `public/site.js` (panel logic), `public/site.css` (panel styles, no inline styles), privacy text in the page's "Where your data lives" area.
- Test: `live_check.py` additions (local), page audit.

Panel: "Ask about OpenFettle" button; sends `mode: 'site'`, `lang` = `navigator.language` first two letters; renders reply as text; footer button "Get the app" (`#get`); crisis reply shows a link to https://findahelpline.com; on `fallback` shows "The guide is resting. Here's what people ask most:" with the existing 6 FAQs. CSP unchanged (same origin). No request before the visitor opens the panel.

- [ ] **Step 1:** Add `live_check.py` checks: `/guide/chat` OPTIONS from the site origin → 204; panel button exists; CSP header unchanged; no request to `/guide/` on page load.
- [ ] **Step 2: Run** against local `wrangler dev` → FAIL.
- [ ] **Step 3: Implement** forwarding + panel.
- [ ] **Step 4: Run** checks + page audit (axe) → PASS, axe 0 violations.
- [ ] **Step 5: Commit** (site repo) `feat: Ask about OpenFettle panel`.
- [ ] **Step 6: CHECKPOINT — local preview for the user** (desktop + phone width); no deploy.

### Task 8: Privacy, release checklist, docs

**Files:**
- Modify: `PRIVACY.md` (section "Ask OpenFettle": what is sent — typed text and app language; to whom — Cloudflare Workers AI on the OpenFettle operator's account; nothing stored; daily counter keyed by a random code; optional, keyword-only mode), `CHANGELOG.md` (1.16.0 entry), `guide/README.md` (deploy, D1 create, secret, `RELEASED` var, self-hosting with `VITE_GUIDE_BASE`), `library/HOSTING.md` (one paragraph pointing to `guide/README.md`), `docs/tests.md` (new tests listed).
- Test: none beyond the full suites.

- [ ] **Step 1: Write the docs.**
- [ ] **Step 2: Run** `cd frontend && npx vitest run` and `cd guide && npm test` → all PASS.
- [ ] **Step 3: Commit** `docs(guide): privacy, changelog, hosting`.
- [ ] **Step 4: CHECKPOINT — release hand-off to the user:** S21 full regression (existing device suite + new Ask checks), versionCode ≥ 33, then on approval: create D1 + secret, deploy guide Worker, deploy site, publish app; user updates Play Data Safety and App Store privacy labels.
