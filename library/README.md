# OpenFettle video library (Cloudflare Pages)

The list behind the app's **Exercises → Videos** section (spec: `docs/specs/2026-11-30-video-library.md`).
The app fetches `library.json` from `https://openfettle-library.pages.dev/` and opens each video on YouTube.

## Adding or removing a video

1. The owner approves it first (record it in `docs/specs/2026-11-30-video-library-curation.md`).
2. Add it to `videos.json`: `id` (11-character YouTube id), `title`, `creator`, `channel` (https://www.youtube.com/… URL),
   `seconds`, `section` (`form` · `workouts` · `mobility` · `calm` · `food`), `lang` (`en` or `hi`), `approved` (date).
   The build refuses an entry without an approval date.

## Build and deploy

```sh
uv run --no-project --with pillow --with pytest pytest library -q   # tests
uv run --no-project --with pillow python library/build.py           # thumbs + library.json + index.html into public/
npx wrangler pages deploy library/public --project-name openfettle-library
```

Thumbnails are downloaded from YouTube once, at build time, and served from Pages, so the app never contacts
YouTube or Google just to show the list. Build output is not committed.
