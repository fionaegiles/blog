# Fiona's Australian Blog

The old WordPress blog (https://fionagiles.wordpress.com), moved to a plain static website built with [Eleventy](https://www.11ty.dev/). It is set up to live at **yourdomain.com/og-blog/**.

## What's in here

```
fiona-blog/
├─ src/
│  ├─ posts/           one Markdown file per post (YYYY-MM-DD-slug.md)
│  ├─ images/          web copies of the photos (max 2000px, no GPS/camera data) — saved in git
│  ├─ about.md         the About page
│  ├─ _data/site.json  blog title, tagline, author and web address
│  ├─ _includes/       page layouts for the current look (base, post, page, post list)
│  ├─ _includes-classic/  page layouts for the classic look (like the old WordPress blog)
│  ├─ classic/         classic look stylesheet and the blog's rooftop header photo
│  ├─ css/style.css    the look of the site
│  ├─ js/lightbox.js   the full-screen photo viewer
│  ├─ index.njk        home page (newest posts first, 10 per page)
│  ├─ archive.njk      every post, grouped by year
│  ├─ tags.njk, tag.njk  tag pages (appear once posts have tags)
│  └─ feed.njk         Atom feed at /og-blog/feed.xml
├─ originals/         the full-size original photos (this PC only: NOT in git, NOT published)
├─ scripts/make-web-photos.mjs  makes src/images/ from originals/ (npm run photos)
├─ scripts/import-wordpress.mjs   the one-off importer from WordPress
├─ scripts/check-site.mjs         checks the built site for missing files
├─ wordpress-export/   the raw data downloaded from WordPress (a backup)
├─ eleventy.config.mjs site settings (including the /og-blog/ prefix)
├─ eleventy.classic.config.mjs  settings for the classic look
├─ .github/workflows/pages.yml  builds both looks and publishes them on GitHub Pages
├─ _site/              the finished website, current look (made by the build; not saved in git)
└─ _site-classic/      the finished website, classic look (made by the build; not saved in git)
```

## First-time setup

You need [Node.js](https://nodejs.org/) (the LTS version). Then, in this folder:

```powershell
npm install
```

## Preview the site on your computer

```powershell
npx @11ty/eleventy --serve
```

(or `npm start`). Open the address it prints, usually http://localhost:8080/og-blog/. The page reloads by itself whenever you save a file. Press Ctrl+C to stop it.

## Two looks

The same posts, photos and addresses can be built in two looks:

| Look | What it is | Preview | Build (output folder) |
|---|---|---|---|
| Current | Clean, modern, readable | `npm start` → http://localhost:8080/og-blog/ | `npm run build` (`_site/`) |
| Classic | Recreates the old WordPress "Freshy" look: grey page, black title bar, rooftop photo, glossy black menu with a lime tab, date block beside each post | `npm run start:classic` → http://localhost:8081/og-blog/ | `npm run build:classic` (`_site-classic/`) |

Both previews can run at the same time. Publish whichever folder you prefer. `npm run check` checks both builds for missing files.

## Write a new post

1. Create a new file in `src/posts/`, named with the date and a short name, for example `src/posts/2027-01-15-summer-in-perth.md`.
2. Start it with this block (the "front matter"), then write the post underneath in [Markdown](https://www.markdownguide.org/basic-syntax/):

   ```markdown
   ---
   title: "Summer in Perth"
   date: 2027-01-15
   permalink: "/2027/01/15/summer-in-perth/"
   tags: ["perth", "summer"]
   excerpt: "One or two sentences shown on the home page."
   ---
   It has been hot. Very hot.

   ![The beach at sunset](/images/2027/01/beach.jpg)
   ```

3. Put any photos, full size, in `originals/` (for example `originals/2027/01/beach.jpg`), then run `npm run photos`. That makes the web copy `src/images/2027/01/beach.jpg` (at most 2000 pixels wide, turned the right way up, location and camera data removed). Use it in the post as `/images/2027/01/beach.jpg`. Only the web copy goes into git; the original stays on this PC. The build then makes the 800 and 2000-pixel versions the pages show; clicking a photo opens the 2000-pixel one full screen.
4. Preview it, then build.

`permalink` is optional; without it the post's address is made from the file name. `tags` and `excerpt` are optional too.

## Build the site for publishing

```powershell
npx @11ty/eleventy
```

(or `npm run build`). The finished website is in `_site/` (about 330 MB, mostly the resized photos). Run `node scripts/check-site.mjs` to confirm nothing is missing. Upload the **contents** of `_site/` to the `og-blog` folder on your web host.

Before the first real publish, put your real web address in `src/_data/site.json` (`"url"`); the feed uses it. If the site will live somewhere other than `/og-blog/`, change `PATH_PREFIX` in `eleventy.config.mjs`.

## Publish on GitHub Pages

The repository is https://github.com/fionaegiles/blog. Every push to `main` runs `.github/workflows/pages.yml`, which builds both looks and publishes them:

| Look | Address |
|---|---|
| Current | https://fionaegiles.github.io/blog/ |
| Classic | https://fionaegiles.github.io/blog/classic/ |

Each look has a footer link to the other. Watch a run under the repository's **Actions** tab. It needs **Settings → Pages → Source: GitHub Actions** (set once by Fiona).

The addresses are set by environment variables, so the same files build for GitHub and for the future domain:

| Variable | Default (future domain) | GitHub Pages |
|---|---|---|
| `PATH_PREFIX` | `/og-blog/` | `/blog/` and `/blog/classic/` |
| `SITE_URL` | `url` in `src/_data/site.json` | `https://fionaegiles.github.io` |
| `ALT_LOOK_URL` | not set (no link to the other look) | the other look's address |

## Post addresses

Every post keeps its old WordPress address, just under `/og-blog/`:
`https://fionagiles.wordpress.com/2015/02/01/begin-again/` → `https://yourdomain.com/og-blog/2015/02/01/begin-again/`.
That makes it simple to set up redirects from the old blog later.

## Re-running the import

`npm run import` downloads everything from the WordPress blog again (read-only: it changes nothing on WordPress). It **overwrites** the files in `src/posts/` and `src/about.md`, so don't run it after editing posts here. Its results are in `scripts/import-report.json`, including the 17 pictures from other websites that could no longer be downloaded (those sites are gone; the posts still point at the old address).
