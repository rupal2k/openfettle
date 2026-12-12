# Library: articles, quizzes, featured items and host libraries (design, for the owner's approval)

Owner's choices (2026-12-11): articles are **written in the admin**; quiz answers **stay on the phone**; a quiz can go on **an article or a video**. Each quiz has **4–5 multiple-choice questions**.

## What the user sees in the app

- **Library → Videos | Articles.** The Library screen today has "Exercises | Videos"; it becomes "Exercises | Videos | Articles". Articles use the same section chips as videos (the sections managed in the admin).
- **Article list:** title, short summary, reading time ("4 min read"), and a "Quiz" tag when it has one.
- **Article screen:** title, reading time, the text (headings, paragraphs, lists, bold/italic, links), then **Take the quiz** when there is one. An article opened once stays readable offline.
- **Video quiz:** a video with a quiz shows a "Quiz" tag; tapping the tag (not the video) opens its quiz. Tapping the video still plays it.
- **Quiz:** one question at a time, 4 answer choices. After choosing: right or wrong, the right answer, and a one-line explanation if the admin wrote one. At the end: score ("4 of 5") and **Try again**. The best score is kept on the phone and shown on the item ("Best 4/5"). Nothing about answers or scores leaves the phone.

## What the admin does

- **Articles panel:** add, edit, delete. Fields: title (≤ 120 characters), summary (≤ 200), section, language (English/Hindi), text (≤ 20 000 characters) with a **Preview** that shows it as the app will. Text format: `## Heading`, blank line between paragraphs, `- ` list items, `**bold**`, `*italic*`, `[link text](https://…)`. No raw HTML, no images (v1).
- **Quiz editor** on any article or video: 4–5 questions, each with exactly 4 choices, one marked correct, optional explanation (≤ 200). Save is refused unless every question is complete. Remove quiz deletes it.

## How it works

- **D1:** new tables `articles` (id, title, summary, body, section, lang, minutes, approved, updated) and `quizzes` (item type + id, questions as JSON, updated). Reading time is worked out on save (~200 words a minute).
- **What the app downloads:**
  - `library.json` (still `v: 1`) gains `articles` (no text, just the list fields and `quiz: true/false`) and `quiz: true` on videos that have one. Apps from before this release ignore the new fields, so nothing breaks for them.
  - `/articles/<id>.json` holds one article's text and its quiz. It's fetched when opened and kept in the app's cache for offline reading.
  - `/quizzes/<videoId>.json` holds a video's quiz.
- **Safety:** the article text is rendered by a small formatter in the app that only understands the formats above. Anything else shows as plain text, so admin text can never run code or load anything. Links open in the in-app browser, like videos.
- **Limits** (checked in the admin API and again in the app, like the video list): at most 200 articles, 5 questions, 4 choices, sizes above. Articles also count toward nothing else; the 200-video cap stays as is.

## What it needs

- **Server and admin:** deployable on its own once built (old apps unaffected).
- **App:** a release (next vc ≥ 31) with the S21 full-regression gate before the build. Until then, articles and quizzes exist only on the server.
- **Tests:** formatter (tests for every format and for hostile input), quiz checks, list parsing with and without the new fields, admin API validation, a device test for article → quiz → best score.

## Featured items and host libraries

Owner's choices (2026-12-11): an organisation hosting OpenFettle (say, a company running it for its staff) runs **its own copy of the library** and its items show **on top, with OpenFettle's public library underneath**; **Featured** also exists in OpenFettle's own library.

**Featured**
- In the admin, a **Feature** toggle on any video or article, plus up/down to order the featured ones (at most 10).
- In the app, a **Featured** row of larger cards at the top of Library → Videos and → Articles (videos and articles together, in the admin's order), above the section chips. It scrolls sideways. Hidden when nothing is featured.
- `library.json` items gain `featured: 1…10` (their order). Older apps ignore it.

**Host libraries**
- **What a host does:** deploys their own copy of `library/` to their own Cloudflare account (own database, own Access sign-in, same admin), sets a **library name** in the admin (e.g. "Acme Wellness"), and builds the app with one extra setting, `VITE_HOST_LIBRARY_BASE=https://<their library>/`. A step-by-step guide goes in `library/HOSTING.md`.
- **What their users see:**
  - The Featured row shows the host's featured items first, then OpenFettle's.
  - In each section, the host's items come first, marked with the host's name, then OpenFettle's.
  - Section chips are the host's sections followed by any extra sections from OpenFettle's library.
  - Quizzes, best scores and offline copies work the same for both libraries.
- **Opting out:** a host who wants only their own content also sets `VITE_LIBRARY_BASE=` (empty), and OpenFettle's public library is not loaded at all.
- **How it works:** the app loads up to two lists, each checked and cached separately. Thumbnails, articles and quizzes always come from the library that listed them, and a broken or unreachable host library never hides OpenFettle's (and the reverse). The host's address is added to the app's allowed connections only in their build. `library.json` gains `name` (the library name).
- **Our responsibility:** we never store or serve a host's content; it lives entirely in their account.

## Not in v1

Images in articles; more than one host library per app; quizzes with other than 4 choices; timed quizzes; any score sent to the admin; translations of article text (each article is in one language).
