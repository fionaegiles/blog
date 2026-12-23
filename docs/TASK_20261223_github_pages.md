Status: In Progress

# Publish both looks on GitHub Pages, without the original photos

## Asked (Clive, 2026-12-23)
"I've accepted the invitation. I'd like to see both versions of the blog in the repo (without the very large
photos?) and visible on the github.io before the domain is ready. https://github.com/fionaegiles/blog.git"

## Found
- Repository fionaegiles/blog: public, empty (no commits), GitHub Pages not switched on (API `/pages` → 404).
- Clive is a collaborator, not the owner, so the Pages setting is Fiona's to change.
- Local history (5 commits) contained the 743 originals (1,019 MB) in `src/images/`. Nothing had been pushed.
- 691 of the 739 original JPEGs carry EXIF data (camera, date, often GPS location).

## Changed
| Before | After |
|---|---|
| Originals in `src/images/` (1,019 MB), committed | Moved to `originals/` (same 743 files), in `.gitignore`, never committed |
| Build resized straight from the originals | `npm run photos` (`scripts/make-web-photos.mjs`) makes `src/images/` web copies: JPEG max 2000px, q85, rotated, EXIF/GPS removed; PNG/GIF copied. 743 files, 174 MB, committed |
| `/og-blog/` and the site address hard-coded | `PATH_PREFIX`, `SITE_URL`, `ALT_LOOK_URL` environment variables; defaults unchanged |
| No link between looks | Footer link to the other look when `ALT_LOOK_URL` is set (only on GitHub Pages) |
| `check-site.mjs` fixed to /og-blog/, always exit 0 | Uses `PATH_PREFIX`/`SITE_URL`; exits 1 when files are missing (stops a bad deploy) |
| Importer saved to `src/images/` | Importer saves to `originals/`; then run `npm run photos` |
| No deploy | `.github/workflows/pages.yml`: builds both looks, current at `/blog/`, classic at `/blog/classic/`, photos stored once, deploys with actions/deploy-pages |
| `sharp` only indirect | `sharp` 0.35.6 a direct dependency (same version eleventy-img uses) |

Local history was rewritten so no commit contains the originals (see below).

## How to reverse
- Git backup of the old history (with originals): `C:\Users\micro\fiona-blog-git-backup-20261223\.git` (outside OneDrive).
- Originals: move `originals\` back to `src\images\` (after removing the web copies there).
- Previous builds set aside: `_site.old-20261223-before-github`, `_site-classic.old-20261223-before-github` (generated; safe to delete).

## Left
- (filled in as the push and deploy go)
