Status: Done

# Classic look based on the original WordPress design (2026-12-23)

## Asked
Clive: look at the WordPress site, which has different CSS and styling he'd like to keep. Keep the current
version as-is and create an alternative view based on the original.

## Plan (followed)
- Study the live site read-only; identify the theme; take measurements; download the blog's own header photo.
- Recreate the look with my own templates and CSS (no theme files or theme images copied).
- Build it as a second, separate build so the current look is untouched; same content, photos, viewer, feed, URLs.
- Run both previews side by side; compare with WordPress at desktop and phone width; commit locally only.

## Found
- Theme: **Freshy** (WordPress.com `pub/freshy`; body class `wp-theme-pubfreshy`).
- Measurements from the live site (1280px window): 780px centred column with a grey shadow on a #7f7f7f page;
  title bar 66px, gradient #323232→#000, 2px white bottom border, title Helvetica 27.2px white, tagline
  lime rgb(173,207,32); header photo 780×95 (`cropped-k-106-copy2.jpg`, the blog's own upload); menu band 81px,
  grey gradient with a rounded glossy black bar (theme images), lime current tab, white uppercase 10.4px labels;
  content column 550px (20px padding), sidebar 230px (empty on Fiona's blog); posts have a 20px #f5f5f5 top band,
  title #515151 bold 23.3px, date block floated right (day 28px, month 28px bold, year 13px, #c0c0c0, 1px left
  border), justified 11.66px Lucida Grande text; "Categories : …" lines in #515151 with #ff3c00 links;
  « previous / next » links under a single post; home shows 10 full posts.
- The phone-width view of WordPress could not be checked: WordPress.com showed a "Confirm you are human"
  CAPTCHA, which I did not attempt. The theme dates from 2007 and has a fixed 780px layout.

## Changed
- `eleventy.config.mjs`: wrapped in `makeConfig(theme)`; theme table picks layouts folder, output folder,
  assets and image output folder. `export default makeConfig("current")` keeps the current build identical.
  Added `ymd` filter (date block).
- `eleventy.classic.config.mjs` (new): `makeConfig("classic")` → `_site-classic/`.
- `src/_includes-classic/` (new): `base.njk`, `entry.njk`, `post.njk`, `page.njk`, `post-list.njk`.
- `src/classic/classic.css` (new) and `src/classic/header.jpg` (the blog's header photo, 780×95, 29 KB).
- `src/js/lightbox.js`: now sets up one viewer per `[data-lightbox]` block, so the classic home page (10 full
  posts) keeps each post's photos separate. A page with one post behaves exactly as before.
- `scripts/check-site.mjs`: takes the build folder as an argument.
- `package.json`: `start:classic`, `build:classic`, `check` scripts. `README.md`: "Two looks" section.
- `.gitignore`: `_site-classic/`.

## Checks
- Current look unchanged: rebuilt `_site/` and compared SHA-1 of all 86 non-image files with a snapshot taken
  before the change — only `js/lightbox.js` differs (intended); the 2,399 resized images hash the same; no
  classic files in `_site/`.
- `node scripts/check-site.mjs _site-classic`: 83 pages, 0 missing files, 0 links to originals, no originals copied.
  (2 resized files unreferenced: thumbnails only the current look's home page uses; harmless.)
- Classic at 1280px vs WordPress screenshots: title bar, header photo, menu, post band, title, date block,
  justified text, metadata line, « » links and footer placement match closely.
- Classic at 375px: all 78 pages checked, none wider than the screen; header, menu, date block and text fit.
- Viewer in classic: opens 1 / 53 on Japan; on the home page the second post's viewer shows 1 / 34 (its own photos).

## Differences from WordPress (deliberate or not matched)
- Sidebar: WordPress's is empty; mine has "Archives" (by year) and "Subscribe" (feed). Easy to remove.
- Photos fill the 510px column; on WordPress some photos showed narrower and centred (their old fixed width
  attributes were lost in the Markdown conversion).
- Menu bar and lime tab are CSS gradients approximating the theme's GIF images; close, not pixel-identical.
- No comments, "Comments RSS"/"Trackback" links or WordPress footer credit (comments weren't imported).
- Home page uses Older/Newer page links instead of WordPress's infinite scroll.
- Phones: slightly larger text (14px) and a stacked layout; WordPress's own phone view wasn't visible (CAPTCHA).
- The 2016 post's video (WordPress VideoPress) was never imported, in either look.

## To reverse
`git revert` this commit; delete `_site-classic/` (generated).

## Left
- 2026-12-23: Clive approved deleting `_site.old-20261223/` (828 generated files, 1,020 MB; its 743 photos were
  copies of `src/images`, checked by name and size). Deleted. Fiona prefers the current look as the main site;
  the classic build is kept.
