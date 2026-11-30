# Video library

Status: **approved and built 2026-11-30** (branch `feat/video-library`). Decisions taken 2026-11-30: the list is shown inside the app (approach A below); videos play on YouTube, not inside OpenFettle.

## 1. What and why

A "Videos" section in OpenFettle: a hand-picked list of free teaching videos from well-known creators (form and technique, follow-along workouts, mobility and yoga, mindfulness, food), grouped by topic. The list lives on a small Cloudflare Pages site so it can grow or change without an app release. The app shows it in its own screens; tapping a video opens it on YouTube.

Who it is for: OpenFettle's users, mostly beginners, who want to see how a movement or a session is done by a person rather than an animation.

Source material: the 60-video scan in `openfit-video/l/fitness_app_teaching_videos.json` (20 creators). It is a starting pool, not the list (see 4).

## 2. Goals, non-goals, anti-goals

- **Goals:** browse by topic, see title, creator, length and a thumbnail; one tap opens the video on YouTube (the YouTube app when installed); the last list works offline; the list is updated by deploying the Pages site.
- **Non-goals:** playing videos inside OpenFettle; hosting video files; accounts, likes, watch history, progress tracking; creator uploads; search beyond a simple filter.
- **Anti-goals (a failure even if it works):**
  - Any request to YouTube or Google just from opening the list. Only a tap on a video may reach YouTube.
  - A video that sells a health claim ("lose face fat in 15 days, guaranteed"), or one off topic for a training app, in the list.
  - The privacy page saying less than the app does.

## 3. Approaches considered

| | How | Trade-off | Decision |
|---|---|---|---|
| **A** | The Pages site publishes `library.json` + self-hosted thumbnails; the app fetches it, renders it with its own components, caches it, and opens YouTube for playback | Matches the app, works offline, translatable chrome; one new CSP peer (the Pages origin) | **Chosen** |
| B | The app frames the Pages HTML page in a sheet | Less app code, but looks foreign, no offline or languages, and links in a frame often don't hand over to the YouTube app on Android | Rejected |
| C | Open the Pages page in the phone's browser | No CSP change, but not "inside the app" | Rejected by the owner |

## 4. Content and curation

- **Owner approves every video** before it is published; the Pages build fails if an entry has no `approved` date.
- Proposed first cut from the 60: drop entries that are off topic for a training app (dating, gambling, general psychology essays), personal vlogs ("Chest Day + …"), and anything with a guaranteed or miracle health claim; fix categories by hand (the scan's categories are automatic and often wrong). Target 25–35 videos.
- **Sections** (first cut): Form and technique · Follow-along workouts · Warm-up, mobility and yoga · Breathing and calm · Food basics. Mental-health videos stay in "Breathing and calm" only if they teach a practice (a breathing or grounding exercise), not commentary.
- Each entry: `id` (YouTube id), `title`, `creator`, `channel` URL, `seconds`, `section`, `lang` (en / hi / …), `approved` (date). No view counts (they go stale).
- **Language:** video titles stay as the creators wrote them. Section names and the screen's own text go through `t()` in all 12 packs. Hindi videos are tagged so a later filter can show them first to Hindi users (not in v1).
- A note on the screen: "Videos by independent creators on YouTube. OpenFettle isn't affiliated with them and doesn't check every claim."

## 5. The Pages site (`openfettle-library`)

- New repo folder `library/` in this repo (or its own private repo; builder's call) with `videos.json` (the source list), `build.py` (validates entries, downloads each thumbnail once from `i.ytimg.com` at build time into `public/thumbs/<id>.webp` at 320 px, writes `public/library.json` and a plain shareable `public/index.html`).
- Deployed to Cloudflare Pages project `openfettle-library` (`https://openfettle-library.pages.dev`; a custom domain later).
- `library.json` shape: `{ "v": 1, "updated": "2026-11-30", "sections": [{ "id": "form", "name": "Form and technique" }], "videos": [ … ] }`. `v` lets a future app reject a shape it can't read.
- Headers: `Cache-Control: max-age=3600` on `library.json`, long cache on thumbs; `Access-Control-Allow-Origin: *` on `library.json` (public data, no cookies; on Android CapacitorHttp fetches natively and needs no CORS, but self-hosted web builds fetch it cross-origin).

## 6. In the app

- **Where:** a segmented control at the top of the Exercises tab: "Exercises | Videos". (A sixth tab would crowd the bar; Home is already full.)
- **Videos screen:** section chips, then cards (thumbnail, title, creator, length). Tap → `window.open('https://www.youtube.com/watch?v=<id>', '_blank', 'noopener')`, the same path as the app's GitHub and helpline links, which hands the link to the YouTube app or the browser.
- **Fetch and cache:** `lib/library.js` fetches `library.json` on opening the screen (at most once an hour), validates it like any untrusted input (`v === 1`, string lengths capped, `id` matches `^[A-Za-z0-9_-]{11}$`, section ids known, at most 200 videos), keeps the last good copy in the Cache API, and shows it offline. Thumbnails load from the Pages origin; a missing one shows a placeholder.
- **Never** loads anything from YouTube or Google until a tap; the YouTube URL is built from a validated id, never taken as a URL from the JSON.
- **CSP:** add the Pages origin to `connect-src` and `img-src`. PRIVACY.md: a new row in "When the app uses the network" (when you open Videos: the list and thumbnails; nothing about you) and a line that playing opens YouTube under YouTube's terms. docs/PERMISSIONS.md / CLAUDE.md trust boundaries: the new peer and its validation.
- **Settings:** none in v1.

## 7. Testing

- Unit: `library.js` validation (bad shapes, long strings, bad ids, unknown sections, `v` mismatch), cache fallback, the once-an-hour rule.
- Pages: `build.py` refuses unapproved entries and duplicate ids; a live check fetches `library.json` and every thumb.
- Device section `17-videos`: the screen lists sections and cards from a fixture served via the real fetch path, offline shows the cached copy, a tap opens a YouTube intent (top activity is the YouTube app or the browser, then Back to the app), no request to youtube.com/ytimg before the tap.
- Release checklist: a "Videos" item.

## 8. Left to the builder

Folder layout of the Pages source, thumbnail size/format, exact card layout within the app's existing components, the CORS value, the empty and error states' wording (to be reviewed with the owner).

## 9. Open with the owner

1. Approve the curated list (I prepare the cut from the 60; you approve or edit).
2. Pages project name and whether a custom domain comes now or later.
