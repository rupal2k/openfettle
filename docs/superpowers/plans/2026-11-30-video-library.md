# Video Library Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Videos" section in the Exercises tab that lists the 26 approved teaching videos from a Cloudflare Pages catalogue and opens each on YouTube.

**Architecture:** `library/` in this repo is the Pages source: `videos.json` (owner-approved list) → `build.py` validates it, copies thumbnails, and writes `public/library.json` + a plain `public/index.html`. The app's `lib/library.js` fetches, validates and caches that JSON; `views/Videos.jsx` renders it with the app's own components and opens `https://www.youtube.com/watch?v=<id>` via `window.open` on tap.

**Tech Stack:** Python 3.12 (`uv run`, Pillow, pytest) for the Pages build; React 19 + Vitest for the app; Wrangler (`wrangler pages deploy`); the device suite (`frontend/e2e/device`, playwright-core over CDP).

**Spec:** `docs/specs/2026-11-30-video-library.md` (approved). The v1 list: `docs/specs/2026-11-30-video-library-curation.md`, every row with `yes` (26 videos).

## Global Constraints

- Pages project: `openfettle-library`, origin `https://openfettle-library.pages.dev`.
- Nothing reaches YouTube or Google until a tap on a video. No YouTube iframe, no `i.ytimg.com` from the app, ever.
- The YouTube URL is built from a validated id (`^[A-Za-z0-9_-]{11}$`), never taken from the JSON.
- `library.json` shape: `{ "v": 1, "updated": "YYYY-MM-DD", "sections": [{ "id", "name" }], "videos": [{ "id", "title", "creator", "channel", "seconds", "section", "lang", "approved" }] }`. No view counts.
- Sections (ids → English names): `form` Form and technique · `workouts` Follow-along workouts · `mobility` Warm-up, mobility and yoga · `calm` Breathing and calm · `food` Food basics.
- Fetch at most once an hour; keep the last good copy (Cache API) and show it offline.
- App caps: at most 200 videos; `title` ≤ 140 chars, `creator` ≤ 60, `seconds` 1–14400, `channel` must start `https://www.youtube.com/`.
- On-screen note (exact copy): "Videos by independent creators on YouTube. OpenFettle isn't affiliated with them and doesn't check every claim."
- Video titles stay as the creators wrote them; section names and screen text go through `t()` with all 11 locale packs filled (`i18n-coverage` / `i18n-dynamic` tests).
- CSP (`frontend/index.html`): add `https://openfettle-library.pages.dev` to `connect-src` and `img-src` only.
- Deploys and pushes need the owner's OK at that step.

## Review Focus

- A hostile or broken `library.json` (an `id` that is a URL, a `javascript:` channel, 10 000 entries, HTML from a Pages 404): the app keeps its last good copy and never builds a link from it — Task 2.
- First open with no network and no cache: an empty state that says so, with no crash and no spinner forever — Tasks 2 and 3.
- A thumbnail missing on Pages: a placeholder in its place, the card still opens the video — Task 3.
- Offline for days: the cached list still shows (the once-an-hour rule never discards a cache) — Task 2.
- A section id in the JSON the app doesn't know: those videos are dropped, the rest show — Task 2.

---

### Task 1: Pages source and build

**Files:**
- Create: `library/videos.json`, `library/build.py`, `library/test_build.py`, `library/public/_headers`, `library/README.md`
- Modify: `.gitignore` (add `library/public/library.json`, `library/public/index.html`, `library/public/thumbs/`)

**Interfaces:**
- Produces: `library/public/library.json` (shape in Global Constraints), `library/public/thumbs/<id>.webp` (320 px wide), `library/public/index.html`.
- `build.py` functions: `validate(entries: list[dict]) -> list[str]` (error messages, empty = ok), `build(src: Path, out: Path, fetch_thumb: Callable[[str], bytes]) -> dict` (returns the written catalogue).

- [ ] **Step 1: Write `library/videos.json`** — the 26 `yes` rows of the curation doc, each `{ id, title, creator, channel, seconds, section, lang, approved: "2026-11-30" }`. Titles, creators and seconds come from `openfit-video/l/fitness_app_teaching_videos.json` (first 14) and the second-search results (12, re-fetch with `uv run --with yt-dlp` metadata only if missing). `lang`: `hi` for #32, #34 and #35; `en` otherwise. Order within a section = curation-doc order.
- [ ] **Step 2: Write the failing tests** in `test_build.py`:
  - `test_valid_list_passes`: `validate(json.load(videos.json)) == []`
  - `test_rejects_unapproved`: an entry without `approved` → one error naming its id
  - `test_rejects_duplicate_and_bad_ids`: duplicate id, a 10-char id, an id with `/` → errors
  - `test_rejects_unknown_section_and_bad_seconds`: `section: "dance"`, `seconds: 0` → errors
  - `test_build_writes_catalogue`: `build(src, tmp, fetch_thumb=lambda i: <tiny JPEG bytes>)` writes `library.json` with `v == 1`, 5 sections in the order above, 26 videos, no `views` key, and one `.webp` per video
- [ ] **Step 3: Run** `uv run --no-project --with pillow --with pytest pytest library -q` — expect failures (module missing).
- [ ] **Step 4: Implement `build.py`.** `fetch_thumb` default downloads `https://i.ytimg.com/vi/<id>/mqdefault.jpg` (build time only; skip if `thumbs/<id>.webp` exists); Pillow resizes to 320 px wide, saves WebP q=80. `index.html`: one static page, sections as `<h2>`, each video a link to its YouTube URL with thumbnail, title, creator, length; no scripts. `_headers`: `/library.json` → `Cache-Control: public, max-age=3600` and `Access-Control-Allow-Origin: *`; `/thumbs/*` → `Cache-Control: public, max-age=31536000, immutable`. CLI: `python build.py` exits non-zero and prints the errors if `validate` fails.
- [ ] **Step 5: Run the tests** — expect `5 passed`. Then `uv run --no-project --with pillow python library/build.py` — expect 26 thumbs and `library.json` written.
- [ ] **Step 6: README** — how to add a video (owner approval first), build, deploy (`npx wrangler pages deploy library/public --project-name openfettle-library`).
- [ ] **Step 7: Commit** `feat(library): Pages source for the video library (26 approved videos)`.

### Task 2: App catalogue loader

**Files:**
- Create: `frontend/src/lib/library.js`, `frontend/src/lib/library.test.js`

**Interfaces:**
- Produces:
  - `LIB_BASE` = `import.meta.env.VITE_LIBRARY_BASE || 'https://openfettle-library.pages.dev/'`
  - `SECTIONS: Array<[id, englishName]>` (the 5 from Global Constraints, in order)
  - `parseLibrary(raw: unknown) -> { updated: string, videos: Video[] } | null` — `null` for any shape it can't trust
  - `loadLibrary({ fetchFn = fetch, now = Date.now() } = {}) -> Promise<{ updated, videos, stale: boolean } | null>` — network if the cached copy is older than an hour or missing; on any failure the cached copy (`stale: true`); `null` only with neither
  - `watchUrl(id) -> string`, `thumbUrl(id) -> string` (`LIB_BASE + 'thumbs/' + id + '.webp'`)
  - `Video = { id, title, creator, seconds, section, lang }`

- [ ] **Step 1: Write the failing tests:**
  - `parseLibrary` accepts the Task 1 output shape; returns `null` for `v: 2`, a string, HTML text, `videos` not an array, more than 200 videos
  - drops (not rejects the whole file) a video with id `https://evil.example/x`, id `abc`, `seconds: -1`, `section: 'dance'`; truncates nothing silently — over-long title → that video dropped
  - `channel` is not part of `Video` (never rendered as a link)
  - `watchUrl('j_5du-KhOu4') === 'https://www.youtube.com/watch?v=j_5du-KhOu4'`
  - `loadLibrary`: fresh cache (< 1 h) → no fetch; old cache + fetch rejects → cached copy with `stale: true`; no cache + fetch rejects → `null`; fetch returns invalid JSON → cached copy kept, cache not overwritten; valid response → cache updated
  - Use an in-memory `caches` stub (`globalThis.caches = { open: async () => ({ match, put }) }`), the pattern in `lib/vision/runtime.test.js`.
- [ ] **Step 2: Run** `cd frontend && npx vitest run src/lib/library.test.js` — expect failures.
- [ ] **Step 3: Implement `lib/library.js`.** Cache name `openfit-library-v1`, key `LIB_BASE + 'library.json'`; store the parsed catalogue plus `fetchedAt` as JSON in the cache. Validation per Global Constraints caps.
- [ ] **Step 4: Run the tests** — expect all pass; then `npx vitest run` — expect the whole suite green.
- [ ] **Step 5: Commit** `feat(library): load, validate and cache the video catalogue`.

### Task 3: Videos screen, Exercises tab switch, CSP and docs

**Files:**
- Create: `frontend/src/views/Videos.jsx`
- Modify: `frontend/src/views/Library.jsx` (top of the screen), `frontend/index.html` (CSP), `frontend/src/locales/*.js` (11 packs), `frontend/src/lib/i18n-dynamic.test.js` (add `SECTIONS` names), `PRIVACY.md`, `docs/PERMISSIONS.md`, `CLAUDE.md`, `docs/RELEASE-CHECKLIST.md`

**Interfaces:**
- Consumes: `loadLibrary`, `SECTIONS`, `watchUrl`, `thumbUrl` (Task 2).
- Produces: `export default function Videos()`; the Exercises screen shows `Segmented` options `[{ value: 'ex', label: t('Exercises') }, { value: 'videos', label: t('Videos') }]` under its header; the choice is kept in `sessionStorage` key `lib-tab` (try/catch).

- [ ] **Step 1: Build `Videos.jsx`.** On mount `loadLibrary()`; states: loading (`t('Loading videos…')`), list, empty (`t('Videos need the internet the first time. Connect and try again.')` + a Try again button). Section chips (`chip` class, All + the 5); each video an `.item` row: `<img>` of `thumbUrl(id)` (`loading="lazy"`, 16:9, `onError` swaps to the `thumb-x` placeholder with the `play` icon), title, `creator · m:ss` (`fmtSec` from `lib/history.js`), `chevronRight`. Tap → `window.open(watchUrl(id), '_blank', 'noopener')`. `stale` → small dim line `t('Offline: showing the list from {0}', fmtDate(updated))`. The note copy from Global Constraints at the bottom.
- [ ] **Step 2: Wire the switch into `Library.jsx`**: header stays; `Segmented` under it; `'videos'` renders `<Videos />` instead of the search/filters/list.
- [ ] **Step 3: Strings** in all 11 packs: `Videos`, `Loading videos…`, the empty text, `Try again`, the offline line, the note, the 5 section names; add `SECTIONS.map(([, n]) => n)` to `dynamicKeys()`.
- [ ] **Step 4: CSP**: add the Pages origin to `connect-src` and `img-src`.
- [ ] **Step 5: Docs**: PRIVACY.md network table row "Cloudflare Pages (openfettle-library) | You open Videos | A request for the list and thumbnails; nothing about you" + a line under it that a tapped video opens on YouTube under YouTube's terms; PERMISSIONS.md `INTERNET` row adds the library; CLAUDE.md CSP rule lists the new peer and `parseLibrary` as its boundary; RELEASE-CHECKLIST §6 adds "Videos: list loads, chips filter, a tap opens YouTube and Back returns, offline shows the cached list, no request to youtube.com before a tap".
- [ ] **Step 6: Verify** `npx vitest run` green; dev check: `VITE_LIBRARY_BASE=http://localhost:8790/ npx vite --mode mobile` with `library/public` served on 8790 (`npx serve -l 8790 library/public` or `python -m http.server 8790 -d library/public`), Playwright at 400 px: the list renders 26 cards, chips filter, a tap calls `window.open` with the YouTube URL, and the request log shows nothing to youtube.com / ytimg.com before the tap.
- [ ] **Step 7: Commit** `feat(library): Videos section in the Exercises tab`.

### Task 4: Deploy Pages, device check

**Files:**
- Create: `frontend/e2e/device/sections/17-videos.mjs`

**Interfaces:**
- Consumes: the deployed `https://openfettle-library.pages.dev/library.json` and the debug app built from Task 3.

- [ ] **Step 1: Owner OK, then deploy**: `npx wrangler pages project create openfettle-library --production-branch main` (first time), `npx wrangler pages deploy library/public --project-name openfettle-library`. Live check: `library.json` 200 with `Access-Control-Allow-Origin: *`, 26 videos, every thumb 200.
- [ ] **Step 2: Write `17-videos.mjs`** (fixture `trained`): open Exercises → Videos; 26 cards and 5 section chips; a chip filters; the in-page request log (wrap `fetch` and watch `<img>` loads via `PerformanceObserver`) has no `youtube.com` / `ytimg.com` entry; tap the first card → `topActivity()` becomes the YouTube app or a browser (print only the package name), Back returns to the app on the Videos screen; airplane mode is not toggled here — offline is covered by unit tests.
- [ ] **Step 3: Build the debug APK** (`npm run build:mobile`, `gradlew assembleDebug`), install with `--user 0`, run `node run.mjs 17` — expect all PASS; then the full default suite — expect no new failures.
- [ ] **Step 4: Commit** `test(device): Videos section`, then ask the owner before pushing.
