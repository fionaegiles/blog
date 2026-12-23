# Decisions

## 2026-12-17 — Static site with Eleventy, served under /og-blog/
- Eleventy (11ty) v3 with Nunjucks layouts and Markdown posts: simple, no database, output is plain files any host can serve.
- `pathPrefix` is `/og-blog/` so the site can live at yourdomain.com/og-blog/.
- Post URLs keep the WordPress shape `/YYYY/MM/DD/slug/`, so redirects from the old blog are a simple prefix change.
- Posts are plain Markdown (`markdownTemplateEngine: false`) so text like `{{` in a post can never break the build.

## 2026-12-23 — Photos: originals kept locally, only resized copies published
- Clive's call: keep the full-size originals in this folder, but for now publish only smaller copies.
- Originals stay in `src/images/` (same YYYY/MM layout as WordPress) and are **not** copied to `_site/`.
- `@11ty/eleventy-img` (official Eleventy plugin, uses sharp) resizes every `<img src="/images/...">` at build
  time into 800px and 2000px wide WebP + JPEG copies in `_site/img/`, with `width`/`height`, `loading="lazy"`, `srcset`/`sizes`.
  Chosen over a separate resize script because it also writes the responsive HTML and skips images already done.
- EXIF orientation is applied by eleventy-img (it rotates when the orientation tag needs it).
- GIFs keep their animation (`sharpOptions.animated`).
- Each photo is a link to its 2000px JPEG. A small home-made viewer (`src/js/lightbox.js`, no library) opens it
  full screen with ‹ › buttons, arrow keys, swipe, Esc/×, a "3 / 12" counter and a loading spinner; it prefers the
  2000px WebP when the browser supports it. Without JavaScript the link simply opens the 2000px JPEG.
- Pictures still hosted on other sites (17 that could not be downloaded) are skipped by the resizer (`eleventy:ignore`).
- To publish originals later: add `eleventyConfig.addPassthroughCopy("src/images")` and point the viewer/links at `/images/...`.

## 2026-12-23 — Second "classic" look recreating the WordPress Freshy theme
- Clive wants to keep the old blog's styling as an alternative while the current look stays as-is.
- One codebase, two builds: `makeConfig("current" | "classic")` chooses layouts (`src/_includes` vs
  `src/_includes-classic`), assets and output folder (`_site` vs `_site-classic`). Content, photos, viewer, feed
  and URLs are shared, so the two can't drift apart.
- A separate config file (`eleventy.classic.config.mjs`) instead of an environment variable: works the same in
  PowerShell and other shells, no extra package.
- The look is recreated in my own CSS from measurements; the theme's files and images are not copied. The header
  photo is Fiona's own upload.
- Classic sidebar shows Archives and Subscribe (the original was empty) so readers can find older posts.

## 2026-12-23 — Online repository lives under Fiona's GitHub account
- Clive: the GitHub repository will not be under his account; Fiona will create it with hers.
- Nothing is pushed until that repository exists and Clive or Fiona says to push. No remote is set yet.

## 2026-12-23 — GitHub Pages: web copies in git, originals local only
- Originals (1 GB, many with GPS location in EXIF) stay in `originals/`, ignored by git. Keeps the public repo small and avoids publishing location data.
- `src/images/` holds 2000px web copies made by `npm run photos`; the build makes the 800/2000px WebP+JPEG versions from those. Re-encoding a 2000px copy loses a little quality, judged invisible on screen.
- History was rewritten before the first push so no commit holds originals (a public repo's history is public forever).
- One workflow builds both looks into one Pages site: current at `/blog/`, classic at `/blog/classic/`, photos stored once. Address settings are environment variables, so the future domain (`/og-blog/`) needs no code change.
