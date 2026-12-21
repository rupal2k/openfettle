# Hosting your own library

An organisation running OpenFettle for its people (a company, a gym, a clinic) can publish its own
videos, articles and quizzes. Its app shows them first, with its name on each item, and
OpenFettle's public library underneath. You run your own copy: OpenFettle never stores or serves
your content.

## What you need

- A Cloudflare account (the free plan is enough) and a domain on it
- Node.js 20+ and this repository
- Your own build of the app (the library address is set when the app is built)

## 1. Create the library (guided)

Sign in to Cloudflare once with `npx wrangler login`, then from `library/` in this repository:

```sh
node setup.mjs
```

It asks for a project name, a folder and the admin email address(es), then:

- copies the library code to **your own folder** with its own `wrangler.toml` (this repository's
  `library/wrangler.toml` belongs to OpenFettle's own library: leave it alone);
- creates your D1 database and loads `schema.sql` (the five standard sections, no items);
- creates your Pages project, stores the admin emails as a secret and deploys;
- walks you through step 2 below and stores the sign-in settings for you.

`node setup.mjs --dry-run` shows every command without running any. If a step fails, fix the
problem it shows and finish the rest by hand with the commands below.

<details><summary>The same by hand</summary>

```sh
npx wrangler d1 create my-library            # note the database_id it prints
```

In your copy's `wrangler.toml`, set `name` and `database_id`. Then:

```sh
npx wrangler d1 execute my-library --remote --file schema.sql
npx wrangler pages project create my-library --production-branch main
npx wrangler pages deploy --branch main
```

</details>

## 2. Put the admin behind sign-in

1. In Pages → your project → Custom domains, add a subdomain such as `library.example.org`.
2. In Zero Trust → Access controls → Applications, create a self-hosted application with two
   public hostnames: subdomain `library`, your domain, path `admin`; and the same with path `api`.
   In the Subdomain box type only the subdomain (`library`), not the whole address.
3. Add an Allow policy with the email addresses of the people who may edit.
4. Set three secrets (team name from Zero Trust → Settings; AUD tag from the application's
   Additional settings):

```sh
npx wrangler pages secret put ACCESS_TEAM      # e.g. acme (from acme.cloudflareaccess.com)
npx wrangler pages secret put ACCESS_AUD
npx wrangler pages secret put ADMIN_EMAILS     # comma-separated
npx wrangler pages deploy --branch main
```

Until all three are set, the admin can read nothing and change nothing. Changes made through the
`*.pages.dev` address are always refused, because Access can't protect paths there.

## 3. Fill it

Open `https://library.example.org/admin/`, sign in, and in **Settings** give the library your
organisation's name (it is shown on your items in the app). Then add videos, write articles, attach
quizzes and choose up to 10 **Featured** items.

## 4. Build the app with your library

Add one line to `frontend/.env.mobile` (it works in cmd, PowerShell and bash alike), then build the
phone app the usual way:

```sh
# frontend/.env.mobile
VITE_HOST_LIBRARY_BASE=https://library.example.org/
```

```sh
cd frontend
npm run build:mobile
```

The build adds your library's address to the app's content security policy. To show only your
own content and not OpenFettle's public library, also add `VITE_LIBRARY_BASE=` (empty). Without
your own library the app always shows OpenFettle's, even if that is set. Check it worked: the
`<meta http-equiv="Content-Security-Policy">` in `dist/index.html` lists your library's address.

Then open the Android or iOS project as usual. Phones fetch the list at most once an hour and keep the
last good copy for offline use; if your library is down, the public one still shows, and the other
way round.

## Updating to a newer version

Copy the new `functions/`, `public/`, `src/` and `migrations/` from this repository over your folder
(keep your own `wrangler.toml`). Run any migration you have not run yet, in number order, then deploy:

```sh
npx wrangler d1 execute my-library --remote --file migrations/0002-articles-quizzes-featured.sql
npx wrangler d1 execute my-library --remote --file migrations/0003-article-thumbs.sql
npx wrangler d1 execute my-library --remote --file migrations/0004-video-links.sql
npx wrangler d1 execute my-library --remote --file migrations/0005-drafts-links-bylines.sql
npx wrangler pages deploy --branch main
```

A library created with `setup.mjs` already has everything up to the version it was made from.

## Video links

The admin takes a YouTube or Vimeo link (details and thumbnail filled in), any other https link such as a
file on your R2 bucket (you type the creator and add a picture; the length is read from the file), or a
magnet link. A magnet video plays inside the app over WebTorrent, so the people sharing it can see the
phone's connection address while it loads; the app says so before the first one and leaves the swarm as
soon as the file is loaded. Only add magnet links for videos you may share, and fill in the licence. In the
app a magnet only reaches peers over WebRTC (wss:// trackers); its web seeds (ws=) load only from hosts in
the app's content security policy (`*.r2.dev` is there; add your own domain in `frontend/index.html`).
Apps before 1.14 skip Vimeo, link and magnet videos.

## Drafts, link items and bylines

Anything can be saved as a draft: it shows in the admin with a Draft tag and nowhere else (not in
`library.json`, the public page or the article and quiz files) until you press **Publish**. An article can
instead be a link to a page or podcast on another site, which the app opens in its browser window. Apps before
1.14 don't show articles at all; 1.14 shows bylines and opens link items.

## Ask OpenFettle (optional)

The app's Ask OpenFettle guide uses a separate small service. To host your own, or to switch the guide off in your build, see `guide/README.md` (setup, `VITE_GUIDE_BASE`, privacy wording).

## Licence

OpenFettle is AGPL-3.0. If you change the app or the library code and give the app to others, you
must offer them the changed source.
