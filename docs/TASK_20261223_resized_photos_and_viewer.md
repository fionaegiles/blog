Status: Done

# Resized photos and full-screen viewer (2026-12-23)

## Asked
Clive: keep the large photos, show shrunk versions on the site, and open a full-screen viewer with < > arrows
when a picture is selected. Then revised: **for now publish only the smaller photos**, keep the large originals
in this project folder, and republish the local :8080 preview. No online publishing, no push.

## Found
- 743 downloaded photos in `src/images/` (739 JPEG, 2 PNG, 2 GIF), about 1 GB; 156 over 2 MB, largest 23 MB.
- 636 of 699 Markdown images were already wrapped in a link to the original; 63 were not. 32 more are raw HTML
  `<img>` in tables, all wrapped in links.
- `@11ty/eleventy-img` 7.1.1 removed `statsSync` (used async `statsOnly` instead for the feed).
- eleventy-img rotates by EXIF orientation when needed (`needsRotation` in src/image.js), so no extra step.

## Changed
- `package.json`: added `@11ty/eleventy-img` (brings `sharp`).
- `eleventy.config.mjs`:
  - removed `addPassthroughCopy("src/images")` — originals no longer go into `_site/`;
  - added `src/js` passthrough;
  - posthtml step before resizing: `eleventy:ignore` on images not under `/images/`, default `sizes`;
  - `eleventyImageTransformPlugin`: widths 800 and 2000, WebP + JPEG, output `_site/img/`, JPEG q82 mozjpeg,
    WebP q80, animated GIFs kept, `transformOnRequest: false`;
  - posthtml step after resizing: links to `/images/...` repointed to the 2000px JPEG; unlinked post photos wrapped in a link;
  - `feedImages` filter so the Atom feed points at the resized copies; `firstImage` filter for home thumbnails.
- `src/js/lightbox.js` (new): the viewer.
- `src/css/style.css`: thumbnail and viewer styles appended.
- `src/_includes/post.njk`, `page.njk`: `data-lightbox` on the post body, viewer script.
- `src/_includes/post-list.njk`: thumbnail of the first photo on the home page list.
- `src/feed.njk`: uses `feedImages`.
- `.gitignore`: `_site.old-*/`.
- The previous build output `_site/` (1,020 MB, 828 files, all generated, included a full copy of the originals)
  was renamed to `_site.old-20261223/`, not deleted. It can be deleted once the new build is accepted.

## To reverse
`git revert` the commit for this task, then rename `_site.old-20261223` back to `_site` if wanted.

- Also changed while testing: `src/css/style.css` home-list grid uses `minmax(0, 1fr)` (page was wider than a
  phone), and old WordPress tables in posts scroll inside the post (`2015/02/01/begin-again` was 517px wide on a 375px phone).
- `scripts/check-site.mjs` (new): read-only check of `_site/`.
- `README.md`: photo instructions updated.

## Bugs found along the way (all fixed)
1. `statsSync` no longer exists in eleventy-img 7 — the feed filter uses async `statsOnly`.
2. Thumbnail finder matched `/images/...` inside another site's URL (dvdverdict.com) and the build failed — now
   only matches paths that start a link/src and whose file exists.
3. I had replaced eleventy-img's `htmlOptions`, so the `<img>` fallback was the 800px copy; links now take the
   largest entry from `srcset` instead.
4. Old WordPress `srcset`/`data-*` attributes survived on raw-HTML images, so 65 photo links pointed back to
   wordpress.com — those attributes are now stripped before resizing.
5. 9 links pointed at originals: 7 empty WordPress image links (unwrapped now) and 2 animated GIFs (they come out
   as a lone WebP `<img>`, now handled).
6. The first `--serve` start never listened on 8080 (no error logged); stopping it and starting again worked in 20s.

## Results (checked 2026-12-23)
| | Before | After |
|---|---|---|
| `_site/` | 1,020 MB, 828 files (included all originals) | 326 MB, 2,485 files |
| Photos in `_site/` | 1,019 MB originals | 325 MB resized: 242 MB 2000px-class, 83 MB 800px-class (JPEG 173 MB, WebP 152 MB) |
| Originals | `src/images/` 1,019 MB, 743 files | unchanged, not published |

`node scripts/check-site.mjs`: 83 pages, 0 missing files, 0 links to originals, no `_site/images/`, all 2,399
resized files referenced, every post photo is a link to its large copy. Feed: 812 resized-image links, 0 to originals.

Browser tests (built-in browser, http://localhost:8080/og-blog/):
- Japan post, desktop: click opens viewer at "1 / 53", → goes to 2 / 53 (loaded 2000×1125 WebP), ← ← wraps to 53 / 53,
  Tab cycles only the three buttons, Esc closes and focus returns to the photo link, filename-style captions hidden.
- Phone width (375px): viewer fits, buttons at the bottom; simulated swipe left → 2 / 53, swipe right → 1 / 53.
- All 75 pages at 375px: none wider than the screen (after the two CSS fixes). 71 pages have the viewer, 743 photos in it.
- Not tested: a real touch device, Safari/Firefox (only the built-in Chromium browser), and JavaScript switched off
  (the fallback is a plain link to the 2000px JPEG, which the check above confirms exists).

## Left
- `_site.old-20261223/` (1,020 MB, old build output) can be deleted when Clive is happy.
- Publishing originals later is a one-line change (see DECISIONS.md).
