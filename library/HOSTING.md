# Hosting your own library

An organisation running OpenFettle for its people (a company, a gym, a clinic) can publish its own
videos, articles and quizzes. Its app shows them first, with its name on each item, and
OpenFettle's public library underneath. You run your own copy: OpenFettle never stores or serves
your content.

## What you need

- A Cloudflare account (the free plan is enough) and a domain on it
- Node.js 20+ and this repository
- Your own build of the app (the library address is set when the app is built)

## 1. Create the library

From `library/` in this repository:

```sh
npx wrangler d1 create my-library            # note the database_id it prints
```

In `wrangler.toml`, set `name` to your Pages project name and `database_id` to the new id. Then:

```sh
npx wrangler d1 execute my-library --remote --file schema.sql
npx wrangler pages project create my-library --production-branch main
npx wrangler pages deploy --branch main
```

`schema.sql` starts you with the five standard sections and no items.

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

```sh
cd frontend
VITE_HOST_LIBRARY_BASE=https://library.example.org/ npm run build
```

The build adds your library's address to the app's content security policy. To show only your
own content and not OpenFettle's public library, also set `VITE_LIBRARY_BASE=` (empty).

Then build the Android or iOS app as usual. Phones fetch the list at most once an hour and keep the
last good copy for offline use; if your library is down, the public one still shows, and the other
way round.

## Licence

OpenFettle is AGPL-3.0. If you change the app or the library code and give the app to others, you
must offer them the changed source.
