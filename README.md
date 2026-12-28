<div align="center">

<img src="assets/banner.png" alt="OpenFettle: training, body weight and nutrition, self-hosted" width="720">

<h1>OpenFettle</h1>

<sub>Called OPENFIT until November 2026. Same app, same data, new name.</sub>

**Self-hosted training, body-weight and nutrition tracking that you own.**

Plan routines, run guided workouts with automatic progressive overload, log meals by search, barcode or photo, track body weight, and read your blood-test reports on your own device. Use it as an app on your Android phone or iPhone with no account, or run it on your own server.

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-a3e635?style=flat-square)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/rupal2k/openfettle?style=flat-square&label=release&color=22d3ee)](https://github.com/rupal2k/openfettle/releases/latest)
[![CI](https://img.shields.io/github/actions/workflow/status/rupal2k/openfettle/ci.yml?branch=main&style=flat-square&label=tests)](https://github.com/rupal2k/openfettle/actions/workflows/ci.yml)
![Self-hosted](https://img.shields.io/badge/self--hosted-docker-22d3ee?style=flat-square&logo=docker&logoColor=white)

[![Visit the website](https://img.shields.io/badge/Visit-the%20website-a3e635?style=for-the-badge)](https://openfettle.dpdns.org/)
[![Download APK](https://img.shields.io/badge/Download-Android%20APK-3ddc84?style=for-the-badge&logo=android&logoColor=white)](https://github.com/rupal2k/openfettle/releases/latest/download/app-release.apk)
[![Get it on Obtainium](https://img.shields.io/badge/Get%20it%20on-Obtainium-6650a4?style=for-the-badge&logo=android&logoColor=white)](https://openfettle.dpdns.org/#obtainium)
[![Watch the video tour](https://img.shields.io/badge/Watch-12--episode%20tour-ff0000?style=for-the-badge&logoColor=white)](https://openfettle.dpdns.org/#episodes)

<br>

<img src="assets/screenshots/openfettle-carousel.gif" alt="OpenFettle App Walkthrough Carousel" width="360" style="max-width: 100%; height: auto; border-radius: 12px;">

</div>

---

## Website

**[openfettle.dpdns.org](https://openfettle.dpdns.org/)** is the marketing site: what the app does, the episode films, and the latest Android and iPhone downloads in one place.

## Video tour

A short trailer on YouTube and twelve comic-style episodes on the website, about a minute and a half each.

<a href="https://www.youtube.com/watch?v=ed6TI6u1NXc"><img src="https://i.ytimg.com/vi/ed6TI6u1NXc/hqdefault.jpg" alt="Watch the OpenFettle trailer on YouTube" width="480"></a>

[Trailer](https://www.youtube.com/watch?v=ed6TI6u1NXc) · [1. Today](https://openfettle.dpdns.org/#today) · [2. Guided workouts](https://openfettle.dpdns.org/#workouts) · [3. My Plan](https://openfettle.dpdns.org/#plan) · [4. My Meals](https://openfettle.dpdns.org/#meals) · [5. My Stats](https://openfettle.dpdns.org/#stats) · [6. Exercise library](https://openfettle.dpdns.org/#library) · [7. Settings & backups](https://openfettle.dpdns.org/#data) · [8. Blood tests](https://openfettle.dpdns.org/#blood-tests) · [9. Wind down](https://openfettle.dpdns.org/#winddown) · [10. End-of-day check-in](https://openfettle.dpdns.org/#checkin) · [11. Videos](https://openfettle.dpdns.org/#videos) · [12. Count reps](https://openfettle.dpdns.org/#count-reps)

## Why OpenFettle

Fitness apps tend to put your own training history behind a subscription, or lose it when the company changes direction. OpenFettle keeps the data with you:

- **Your phone or your server:** a standalone app with no account, or one Docker Compose stack on your server or home lab, with no external database.
- **One app:** workouts, progressive overload, body weight, nutrition, blood tests and wellbeing checks live in one place.
- **Private by default:** passkey sign-in, no ads, no telemetry, and plain JSON files on disk. Fonts and the OCR model ship with the app, so opening it or reading a blood test sends nothing to Google or anyone else. The one exception is Ask OpenFettle's AI answers: opt-in, and they send only what you type, the app language, a random counting code, the app version and the mode to Cloudflare's AI. The chat and your IP address are not stored, only a daily message count keyed by a random code, which backups can keep for up to 30 days (see PRIVACY.md).
- **Works where you train:** an installable PWA, an Android app and an iPhone app, with offline caching and wake-lock during sessions.
- **No lock-in:** one-tap JSON backups, plus CSV and JSON import and export.

## Features

### Training
| | |
|---|---|
| **Exercise library** | 1,300+ exercises, searchable by name, muscle or equipment, each with an animated demo. |
| **Guided workouts** | Weights pre-filled from your last session, rest timers, supersets and PR detection. |
| **Progressive overload** | Linear, Greyskull LP, double progression and time progression. Each target explains why it was chosen. |
| **Effort tracking** | Optional RIR or RPE column, estimated 1RM, and per-exercise progress curves. |
| **Timed workouts** | Tabata, EMOM, AMRAP and circuits that time themselves. |
| **Count reps with the camera (beta)** | On 27 common exercises, the front camera counts your reps on the device after a one-time 24 MB download. The video is never recorded or sent. English only for now. |
| **Videos and articles** | Hand-picked teaching videos, short reads and healthy recipes in the Library. Nothing is sent to YouTube until you tap a video. |
| **Insights** | 12-month activity heatmap, and a front/back muscle-balance map that highlights neglected muscles. |

### Nutrition
| | |
|---|---|
| **Daily diary** | Breakfast, lunch, dinner and snacks, with live calorie and macro totals. |
| **Food search** | Open Food Facts search through a cached server-side proxy. |
| **Barcode scanner** | Native camera scanning with HD capture, tap-to-focus, zoom and torch. Manual code entry as a fallback. |
| **Photo logging (on-device AI)** | Snap a dish and OpenFettle recognises it (101 common dishes) with a small Hugging Face model (~120 MB incl. runtime, downloaded once and verified) that runs on your device. Nutrition and the typical portion come from USDA data. Photos are never uploaded, and it works offline. |
| **Flexible portions** | Log by serving, grams, kilograms, ounces or millilitres. Product serving sizes are detected automatically. |
| **More than macros** | Fibre, sugars, saturated fat and sodium with guide lines, favourite foods, and copying a meal from the last 7 days. |
| **Fasting timer (opt-in)** | Presets from 12 to 20 hours, with an alert when you reach the goal. Not offered while breastfeeding or under 18. |
| **Science-based targets** | IOM 2005 energy equations with a lifter-focused protein target of 1.6 g/kg. |
| **History stays accurate** | Each entry snapshots the food's nutrition values, so later database edits never rewrite old logs. |

### Blood tests
| | |
|---|---|
| **Lab report import** | Import a lab report PDF and OpenFettle reads it on your device in about a second, with no AI model and nothing uploaded (68 of 68 results on the [getbased](https://github.com/elkimek/get-based) reference report). The sample date is filled in when the report shows it. Check every value, unit and range before you save; Save stays on screen however long the list is. Files up to 25 MB, text PDFs up to 30 pages. |
| **Photos and scans** | Photograph a printed report or import a scanned PDF: on-device OCR (Tesseract, bundled in the app, works offline) reads it, puts back decimal points OCR drops and flags every value it changed or was unsure of. Flagged rows start unticked, and OpenFettle asks for the sample date when the report has none. Photos up to 120 megapixels. |
| **Trends** | Every marker gets a chart over time, with High and Low against the lab's own range, in SI or US units. |
| **Published scores** | HOMA-IR, TG/HDL, ApoB/ApoA1, FIB-4, non-HDL cholesterol, homocysteine and Omega-3 Index, plus a PhenoAge biological-age estimate, each with its formula and source. Scores use each marker's latest value from the last 120 days, so a partial follow-up report keeps them. Information, not medical advice. |
| **Private by design** | Only the birth year and the import type (PDF, scan or photo) are stored with a report, never the file name or the full date of birth. On Android, your data is left out of Google's cloud backup. |

### Wellbeing
| | |
|---|---|
| **Self-checks** | Published questionnaires such as WHO-5, PHQ-9, GAD-7 and AUDIT-C, named in plain words and shown by region. They can point to something worth checking; they can't diagnose. |
| **Things that can help** | Up to three activity suggestions under a result, each with its reason and source. After a severe low-mood result, support comes first. |
| **End-of-day check-in** | Breathe for a minute, note how you feel and what weighed on you, and pick one thing for tonight. Every step can be skipped. |
| **Wind down** | Mix noise, fire, water and night sounds made on your device, with a sleep timer that fades out. |
| **Thought record** | A CBT exercise: write down an upsetting thought, spot thinking traps and find a balanced view. |
| **Postpartum support (opt-in)** | The Edinburgh Postnatal Depression Scale, grounding exercises, affirmations and support lines. English only for now. |

### Finding your way
| | |
|---|---|
| **Ask OpenFettle** | Type what you want to do and it points you to the right screen. It never reads or changes your data. Choose keyword-only, which sends nothing, or opt-in AI answers. |

### Planning & data
| | |
|---|---|
| **Weekly planner** | Assign routines to days, reschedule, or start from built-in templates. |
| **Spreadsheet import** | Build plans in Excel or Google Sheets and import them as CSV or JSON. Sample plans are in [`samples/`](samples). |
| **History import** | Bring in past workouts from FitNotes, Strong and Hevy, and body-weight history from Apple Health. |
| **Printable plans** | Clean one-page workout cards for the gym binder. |
| **Multi-user** | Profiles sync across devices, with an optional admin dashboard and invite-only sign-up. |
| **12 languages** | The full interface is localised, with matching exercise instructions. |

## Tech stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite 8, Zustand 5, JavaScript (ESM), offline PWA |
| **Mobile** | Capacitor 9: Android 8 or later, iOS 16 or later |
| **Backend** | Node.js 22, WebAuthn passkeys, nginx proxy |
| **On-device AI** | transformers.js 4.3, ONNX Runtime (WASM), WebAssembly on the CPU |
| **Data** | Open Food Facts (ODbL), USDA FNDDS, JSON files on disk |
| **Ops & tests** | Docker Compose, Vitest 4 |

## Architecture

One React codebase ships two ways: a **self-hosted web app** (nginx + a small Node.js API, data as JSON files) and a **standalone phone app** for Android and iPhone (Capacitor, no server).

> [!TIP]
> **Interactive architecture diagram:** download [`docs/architecture.html`](docs/architecture.html) and open it in a browser (GitHub shows only its source) to explore subsystem filters (Self-Hosted Web, Standalone Android, On-Device AI Vision, Food Search Proxy), inspect components, and trace data-flow paths.

```mermaid
flowchart LR
    subgraph CLIENTS["Clients (Offline-First)"]
        direction TB
        BROWSER["Browser / installed PWA<br/>React 19 + Service Worker"]
        ANDROID["Android and iPhone apps<br/>Capacitor 9 WebView shell"]
        STORE[("App local storage<br/>openfit-state.json")]
        ONNX["On-device AI<br/>ONNX WASM (CPU)"]
        ANDROID --> STORE
        STORE --> ONNX
    end

    subgraph SERVER["Self-hosted server · Docker Compose"]
        direction TB
        WEBC["Nginx web edge<br/>static React & reverse proxy"]
        APIC["Node.js 22 API<br/>pure stdlib HTTP server"]
        VOL[("Volumes<br/>./data · ./media")]
        WEBC -->|"/img"| VOL
        WEBC -->|"/api/*"| APIC
        APIC --> VOL
    end

    subgraph EXT["External & Model Hub"]
        direction TB
        OFF["Open Food Facts<br/>global barcode & food API"]
        HF["Hugging Face Hub<br/>~120MB food model"]
        PUSH["Web Push Service<br/>VAPID notifications"]
    end

    BROWSER -->|HTTPS :443| WEBC
    APIC -->|"food search (10-min cache)"| OFF
    APIC -.->|"push reminders"| PUSH
    ONNX -.->|"one-time model fetch"| HF
```

The web request path, the code layers (presentation / state / domain / adapters) and a mapping to Android Clean Architecture are in **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Deploy

> **Self-hosting is the recommended path** — two long-running services (web and API) plus a one-time media download, all started with one command. Cloud options are listed under [Cloud deploy](#cloud-deploy) but are untested.

### Self-hosted with Docker Compose (recommended)

**Requirements:** [Docker](https://docs.docker.com/get-docker/) with Compose.

```bash
git clone https://github.com/rupal2k/openfettle.git
cd openfettle
cp .env.example .env
# edit .env — set RP_ID and ORIGIN at minimum
docker compose up -d --build
```

Open <http://localhost:8080>, choose **Create profile** and register a passkey. On first run the stack downloads and caches the exercise media (~140 MB).

**Minimum `.env` for a public instance:**
```env
RP_ID=yourdomain.com
ORIGIN=https://yourdomain.com
TRUST_PROXY=2
```

The session signing key and web-push keys are generated on first start and stored in `./data` (see [Backups](#backups)); there is nothing to set for them.

> **TLS note:** browsers require HTTPS for passkeys (except on `localhost`). Put OpenFettle behind Caddy, Traefik, or Cloudflare Tunnel, set `RP_ID`/`ORIGIN` to your public domain, and set `TRUST_PROXY=2` so rate limiting sees each visitor's real IP.

---

## Configuration & backups

### Configuration

| Variable | Purpose | Default |
|---|---|---|
| `RP_ID` | Hostname that passkeys are bound to | `localhost` |
| `ORIGIN` | Full public origin of the instance | `http://localhost:8080` |
| `WEB_PORT` | Host port for the web service | `8080` |
| `RP_NAME` | Name shown in passkey prompts | `OpenFettle` |
| `ADMIN_UIDS` | Comma-separated user IDs with admin access | — |
| `INVITE_ONLY` | `1` requires an invite code to register | `0` |
| `TRUST_PROXY` | Proxies in front of the API: `1` = bundled nginx only, `2` = also behind Caddy, Traefik or Cloudflare Tunnel | `1` |
| `RATE_LIMIT_MAX` | Max sign-in requests per IP per minute | `20` |

All variables, with risk notes, are in [`docs/VARIABLES.md`](docs/VARIABLES.md).

### Backups

All state lives in `./data`:

| File | Contents |
|---|---|
| `db.json` | Accounts and public passkey credentials |
| `state-<uid>.json` | Workouts, routines, body weight and food diary |
| `secret` | Session signing key |
| `vapid.json` | Web-push keys |

```bash
# Manual backup
tar -czf openfettle-backup.tar.gz data/

# Daily scheduled backup (add to crontab: crontab -e)
0 3 * * * cd /path/to/openfettle && tar -czf ~/backups/openfettle-$(date +\%F).tar.gz data/
```

## Cloud deploy

> [!WARNING]
> **Untested.** None of these cloud paths has been verified end to end, and some are known not to work as written (for example, the Render blueprint uses the free plan, which has no persistent disk). Use [Self-hosted with Docker Compose](#self-hosted-with-docker-compose-recommended) for a supported install. Fixes and reports are welcome.

These options are for managed hosting without a VPS.

### Render

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/rupal2k/openfettle)

Deploys two services (API + web) from the `render.yaml` in this repo:

1. Click **Deploy to Render** above and connect your GitHub account.
2. After the deploy finishes, open the **openfettle-api** service → **Environment** and set:
   - `RP_ID` → your Render web domain, e.g. `openfettle-web.onrender.com`
   - `ORIGIN` → `https://openfettle-web.onrender.com`
3. Redeploy the API service to apply the changes.

> **Note on persistence:** The API service uses a 1 GB managed disk (`./data`). Render's free tier does not include persistent disks — you'll need the Starter plan ($7/month) or above. Without a disk, data resets on every deploy.

---

### Railway

Railway can import the `docker-compose.yml` directly:

```bash
# One-time setup
npm install -g @railway/cli
railway login
railway init            # creates a new project
railway up              # deploys both services from docker-compose.yml
```

Set `RP_ID` and `ORIGIN` in the Railway dashboard to your project's domain, then redeploy.

---

### Fly.io

```bash
fly auth login
fly launch --name openfettle --region iad   # detects Dockerfile, prompts for config
fly volumes create openfettle_data --size 1  # persistent data volume
fly deploy
```

Set `RP_ID` and `ORIGIN` as secrets:

```bash
fly secrets set RP_ID=openfettle.fly.dev ORIGIN=https://openfettle.fly.dev
```

---

### Coolify / Portainer (home lab)

Paste the repo URL into Coolify's **New Resource → Docker Compose** flow. Copy `.env.example` to `.env`, set `RP_ID` and `ORIGIN` to your domain, and deploy. Coolify handles TLS via Let's Encrypt automatically.

---

**After any cloud deploy**, complete the [`docs/VARIABLES.md`](docs/VARIABLES.md) pre-go-live checklist — especially setting `ADMIN_UIDS` and configuring rate limiting.

## Android app

**[⬇ Download the latest APK](https://github.com/rupal2k/openfettle/releases/latest/download/app-release.apk)** for Android 8 or later (sideload: allow "Install unknown apps" for your browser or file manager). All releases: [Releases](https://github.com/rupal2k/openfettle/releases).

The Android build is a standalone Capacitor app. Data stays on the device, and food search calls Open Food Facts directly. Your data is left out of Google's cloud backup: moving to a new phone (Android 12 or later) copies it across, and **Settings → Export backup** works on any version.

Updates: turn on **Settings → Tell me about new versions** (off by default; it only asks GitHub for the latest version number) or tap **Check for updates**. Privacy: see [PRIVACY.md](PRIVACY.md). Translations are machine-written and not yet reviewed by native speakers: **Settings → Report a translation error**.

```bash
cd frontend
npm install
npm run build:mobile                 # web bundle + cap sync
cd android && ./gradlew assembleDebug  # APK in app/build/outputs/apk/debug/
```

## iPhone app (sideload)

**[⬇ Download the latest iPhone build](https://github.com/rupal2k/openfettle/releases/latest/download/OpenFettle-ios-unsigned.ipa)** (`OpenFettle-ios-unsigned.ipa`, attached to each release from 1.11 on). It isn't on the App Store: you sign it with your own Apple ID when you install it. iPhone with iOS 16 or later; there is no iPad build.

1. Install it with [Sideloadly](https://sideloadly.io) (Windows or Mac, iPhone on a cable) or [SideStore](https://sidestore.io) / [AltStore](https://altstore.io), signing in with your Apple ID.
2. On the iPhone, turn on **Settings → Privacy & Security → Developer Mode** (the phone restarts), then open **Settings → General → VPN & Device Management** → your Apple ID → **Trust**.
3. With a free Apple ID the app stops opening after **7 days** until you install it again (SideStore and AltStore can refresh it for you), and a free ID can keep 3 sideloaded apps at a time.
4. Updating: install the new `.ipa` the same way with the same Apple ID. Do **Settings → Export backup** first, in case the installer gives the app a new identity (then it starts empty and you import the backup).

Same app as on Android: data stays on the phone and is left out of iCloud backups, so use **Settings → Export backup** to move it to a new phone.

One difference: Android blocks screenshots while Blood tests or self-check results are on screen; iOS doesn't let an app do that, so the iPhone app only hides them in the app switcher. Text follows **Settings → Accessibility → Display & Text Size → Larger Text**, up to 130%. The app runs in portrait only.

Like the Android app, the iPhone app is free software under the [AGPL-3.0](LICENSE): every `.ipa` is built by `.github/workflows/ios.yml` from the tagged source in this repository, so you can check it or build it yourself. The simulator regression is `frontend/e2e/ios`.

## Development

```bash
cd frontend
npm install
npm run dev        # Vite dev server
npx vitest run     # unit tests
npm run build      # production bundle
```

To regenerate every icon, splash screen and the banner from `assets/icon-source.png`, run `node scripts/generate-brand.mjs`.

## Acknowledgements

OpenFettle builds on these open-source projects:

- **[openGym](https://github.com/DuarteSantos8/openGym)** by Duarte Santos: the upstream tracker this project forks (AGPL-3.0).
- **[OpenNutriTracker](https://github.com/simonoppowa/OpenNutriTracker)** by Simon Oppowa: energy and macro equations (GPL-3.0).
- **[Open Food Facts](https://world.openfoodfacts.org)**: open food database (ODbL).
- **[MuscleMap](https://github.com/melihcolpan/MuscleMap)** by Melih Colpan: anatomical outlines (MIT).
- **[exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset)** by hasaneyldrm: exercise catalogue and animations.
- **[getbased](https://github.com/elkimek/get-based)** by elkimek: blood-test markers, unit factors and the synthetic reference report used in tests (AGPL-3.0).
- **[Tesseract.js](https://github.com/naptha/tesseract.js)** and **[pdf.js](https://github.com/mozilla/pdf.js)**: on-device OCR and PDF reading (Apache-2.0).
- **[Anticyclone](https://longdesigns.gumroad.com/l/anticyclone)** by Long Nguyen: the interface font and the OpenFettle wordmark, bundled with the app ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)).
- **[Poppins](https://github.com/itfoundry/Poppins)**: Hindi text and fixed-width numbers, bundled with the app (SIL OFL 1.1).
- **[HS Luna Obscura](https://headspaceagency.gumroad.com/l/HS_LunaObscura)** by Headspace Agency: headings on the [website](https://openfettle.dpdns.org) (SIL OFL 1.1).

Full notices are in [`NOTICE.md`](NOTICE.md).

## License

[GNU Affero General Public License v3.0 or later](LICENSE).
