# Ask OpenFettle: a conversational guide (design)

Date: 2026-12-21. Status: reviewed, awaiting approval.

## Intent

People open OpenFettle and don't know where things are, or that a feature exists at all. "Ask OpenFettle"
is a chat guide: a person says in their own words what they're after, the guide talks it through and
points them to the right part of the app. On the website, the same guide tells visitors what the app can
do. It answers "how do I…" support questions in the same breath.

## Goals

- **App:** a card on the Home screen opens a full chat screen, laid out like the Library screen. Replies
  carry buttons that jump straight to a screen or sheet in the app.
- **Website** (openfettle.dpdns.org): a chat panel that explains features and ends with "Get the app".
  No jump buttons there.
- A real conversation (follow-ups, rephrasing), not a fixed FAQ menu.
- Replies in the user's language (app language in the app, the visitor's language on the site).
- Free: Cloudflare Workers **Free plan** only. Expected use is under 200 people a day for now.

## Non-goals

- No coaching, no plans, no health, food or medical advice. The guide only says *where* in OpenFettle
  something is and what it does.
- No accounts, no chat history kept anywhere, no analytics of conversations.
- No live human chat.

## Anti-goals (failure even if it "works")

- The guide asks personal questions (health, body, age, history, mood) or digs into ones the user
  volunteers.
- It invents a screen, a button or a feature that doesn't exist, or a jump button goes somewhere
  unexpected.
- It sends anything from the user's app data (workouts, labs, meals, check-ins) to the server. Only the
  text typed into the chat leaves the phone.
- A user sees a raw error. When the AI is unavailable the guide still works, just more plainly.

## Constraints

- **Earlier rule** (2026-11-05): no online AI services, only on-device or Docker models. The user has
  made an **exception for this guide only**: an open-weight model run on Cloudflare Workers AI. The rule
  still holds for everything else (blood tests, food photos, etc.).
- **Workers AI Free plan:** 10,000 neurons a day per account, shared by app and site; reset at 00:00 UTC.
  Past it, calls fail with an error (no billing on Free). At ~1,500 input + 150 output tokens a message
  that's ~870 messages/day on `@cf/qwen/qwen3-30b-a3b-fp8` (Cloudflare pricing page, 2026-12-14).
  **Measured 2026-12-21:** that Qwen3 model was deprecated on Workers AI on 2026-11-20 (error 5028). The
  real prompt with all 20 places is ~810–880 input tokens; with reasoning kept low the output is ~30–45.
  `@cf/openai/gpt-oss-20b` (Apache-2.0, $0.20/$0.30 per M = 18,182/27,273 neurons per M): ~17 neurons a
  message, **~540 messages/day** (owner-confirmed figure; the site cap is 30% of it, 162); eval 20/20. `@cf/zai-org/glm-4.7-flash` (MIT,
  $0.0605/$0.40): ~6 neurons, ~1,770/day; eval 18/20. The worker uses gpt-oss-20b (pending the owner's OK).
- **App:** Capacitor 9, React, react-router (`frontend/src/App.jsx` routes: /home /plan /workout /stats
  /history /labs /library /nutrition /settings). Sheets open through `useUI.openSheet(render)`; only a
  few have exported launchers today (`openCheckin`). 11 locales in `frontend/src/locales/`. App CSP is
  a meta tag in `frontend/index.html`.
- **Site:** static Worker (openfit-site repo), strict CSP in `public/_headers`
  (`connect-src 'self' https://cloudflareinsights.com`, `script-src 'self' …`, no inline styles).
  Built by `build.py` from `index.src.html`.
- **Self-hosting:** organisations build their own app. The guide must be pointable at their own worker
  or switchable off by a build variable, like `VITE_LIBRARY_BASE` / `VITE_HOST_LIBRARY_BASE`.
- Licence AGPL; the model must be open-weight. Qwen3 is Apache-2.0.
- Release gates for the app stay as they are (full S21 regression before any build; next vc >= 33).
  Site changes: preview locally, deploy only on approval.

## Approaches considered

Where the model runs:
1. **Open model on Cloudflare Workers AI — chosen.** Works on any phone and browser, free allowance,
   sits next to the existing library server. Trade-off: typed text is processed by Cloudflare, and the
   daily allowance caps total use.
2. Model in the user's browser (WebLLM): fully private, but ~1 GB download, needs WebGPU, weak small
   models. Rejected.
3. Self-hosted Ollama via a tunnel: private, but only up while a machine is on, few users at once.
   Rejected.

Where the app chat lives:
- **A. A screen inside the app — chosen.** Jump buttons call the app's own navigation; no deep links.
- B. A web page in the browser: would need new Android/iOS deep links and a clumsy round trip. Rejected.

Website: **same guide, feature-explaining mode — chosen** over "app only for now".

## Design

### The pieces

```
App (Home card → /ask screen) ──┐
                                 ├──► guide worker (Cloudflare, new) ──► Workers AI (Qwen3-30B)
Site (chat panel)  ──────────────┘          │
                                            └── daily counters (no chat text)
```

1. **Places list** (`places`): the single source of truth for where the guide may point. Each entry:
   `id`, short name, one-or-two-line plain description of what's there and what it's for, keywords, and
   how to open it in the app (a route, or a named launcher for a sheet). Lives in the app repo and is
   copied into the worker at build time, so app and worker can't disagree. It is written from the
   app's real screens and sheets (Plan, Workout, Stats, History, Labs/blood tests, Library, Nutrition,
   Settings, check-ins, self-checks, postpartum, fasting timer, rep camera, backup/export, …).
   Descriptions are English; the model answers in the user's language.
2. **Guide worker** (new folder `guide/` in the app repo, deployed to the user's personal Cloudflare
   account like the library). One endpoint, `POST /chat`, taking `{ messages, lang, mode: "app"|"site",
   client }`. It:
   - checks input size (message count and length caps) and the per-person daily cap;
   - sends a fixed system prompt + the places list + the last few messages to the model;
   - gets back a short reply text plus up to 3 place ids (structured output), drops any id not in the
     list, and returns `{ reply, places: [id…], fallback: false }`;
   - on cap reached, model error, or daily allowance gone: returns `{ fallback: true }` so the client
     uses keyword matching instead.
   - logs nothing that contains chat text.
3. **App screen** `/ask`: chat bubbles, a text box, and under each guide reply up to 3 buttons
   ("Open Self-checks"). A button calls `nav(route)` or the sheet launcher. A Home card opens it. Offline
   or `fallback: true` → the same screen answers from local keyword matching over the places list
   ("These might help:" + buttons). Conversation is kept in memory only and is gone when the screen
   closes.
4. **Site panel**: a small self-hosted script + chat panel (a "Ask about OpenFettle" button). Same
   worker with `mode: "site"`: the reply describes the feature in words and the panel shows a "Get the
   app" button instead of jump buttons. Site CSP gains the worker's origin in `connect-src` only.

### Guardrails (system prompt + code)

- The prompt says: you only help people find things in OpenFettle; describe what's there; never ask
  about health, body, age, history or feelings; if the user shares such things, don't comment on them,
  just point to the relevant place; no medical, diet or training advice; if something isn't in the
  list, say OpenFettle doesn't have it; keep replies to 1–3 short sentences; answer in `lang`.
- Code enforces what the prompt can't: unknown place ids are dropped; reply length is capped; the
  client renders reply text as plain text (no HTML/markdown links).
### Decided by the user (2026-12-21)

- **Features switched off for this user** (postpartum is opt-in, `postpartumOn`; health screeners hidden
  by default in NA/EU, `healthShown`/`HEALTH_DEFAULT` in `lib/selfcheck.js`; `/admin` admin-only): each
  place may carry a `requires` check that runs **on the phone**. If it fails, the app replaces the jump
  button with a button to the setting that turns the feature on. Settings never leave the phone; the
  model is not told which features are on. Admin is not a place.
- **Crisis text:** the worker checks the user's message for crisis wording **before** calling the model.
  On a match it skips the model and returns a fixed reply with the helpline: in the app a button to
  Self-checks → "Talk to someone" (region-aware: Tele-MANAS 14416 in India, findahelpline.com
  elsewhere; needs a new named launcher), on the site a findahelpline.com link. The app's keyword
  fallback runs the same check offline with a short phrase list in all 11 languages; **the user reviews
  that list before release.** Self-checks → "Talk to someone" is also a normal place.
- **Consent:** before the first message, a one-time notice: "What you type here is sent to Cloudflare's
  AI to answer you; your words are not stored." (owner-approved 2026-12-21) Buttons: Continue / Keyword answers only. A Settings switch
  changes the choice later. Keyword-only mode never calls the worker. New strings in all 11 languages.
  Release checklist gains: update Play Data Safety form and App Store privacy labels (manual, account
  owner).

### Limits

- **Per person: 30 messages a day** (my call). App: a random id made on first use of the guide, stored on
  the phone, not linked to any account or device id. Site: the visitor's IP hashed with a salt that
  changes daily. Counter = `(id, UTC day) → count` only.
- **Whole day:** when Workers AI reports the allowance is spent, the worker answers `fallback: true` for
  the rest of the UTC day without calling the model again.
- Counter storage is left to the builder (Workers KV, D1 or a Durable Object, all on the Free plan);
  it must not hold chat text.

### Privacy

- PRIVACY.md gains a short section: what is sent (only the typed chat text and app language), to whom
  (Cloudflare Workers AI, on the OpenFettle operator's account), that nothing is stored, and that the
  guide is optional.
- The site's privacy wording gets the same line.

### Self-hosting

- `VITE_GUIDE_BASE`: worker URL. Empty = no AI: the guide uses keyword matching only (still useful,
  fully offline). A host can run its own `guide/` worker with its own places list.

### Testing

- Worker: unit tests for input caps, per-person cap, unknown-id filtering, fallback paths, no chat text
  in logs.
- App: tests for the places list (every route exists in `App.jsx`, every launcher exists), keyword
  fallback, button rendering, plain-text rendering; i18n coverage for new UI strings.
- A small set of example questions in several languages run against the live model before release,
  checking replies point to the right places and never ask personal questions.
- Site: `live_check.py` / page audit after the panel is added; CSP still strict.

### Decided after review (my calls, open to correction)

- **Where the worker lives:** a route on the site's own domain, `openfettle.dpdns.org/guide/*`, served
  by the separate `guide` Worker (the site Worker forwards `/guide/*` to it through a service binding). The site needs no `connect-src` change; the app's CSP meta tag gains
  that origin. Default `VITE_GUIDE_BASE` = `https://openfettle.dpdns.org/guide/`. Allowed origins: the
  site, `https://localhost`, `capacitor://localhost`.
- **Abuse of the shared allowance:** a burst limit per IP using Cloudflare's built-in rate-limiting
  binding (e.g. 10 requests/minute; the IP is used for that check only and not stored), plus a
  **budget split**: the site may use at most 30% of the day's allowance, so bots on the site can't starve
  app users. The 30-a-day per-person cap stays. Accepting that a determined abuser can still drain the
  day: the keyword fallback covers it. No Turnstile (third-party script).
- **Release timing:** the worker and the site panel go live **with** the app release (vc >= 33), not
  before. Each place carries `since` (app version); the site mode only uses places in the released
  version. The app already drops ids it doesn't know.
- **Token budget:** the builder measures the real prompt size with the places list and turns off
  Qwen3's thinking mode if it adds output tokens; the per-message figure in Constraints is redone
  then.

## Left to the builder

- Counter storage choice; exact prompt wording; structured-output method (JSON mode vs function
  calling, whichever the chosen model supports on Workers AI); the keyword matcher.
- Writing the places list from the app's actual features, and adding named launchers for sheets that
  have none.
- Exact look of the Home card, chat screen and site panel, following the app's and site's existing
  styles.
- Model swap if Qwen3-30B proves poor in some languages (Gemma 4 26B is the alternative; same budget
  check applies).
