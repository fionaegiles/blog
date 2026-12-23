// Makes the web-sized photo copies that the site is built from (and that go into git).
//
//   node scripts/make-web-photos.mjs        (or: npm run photos)
//
// Reads the full-size originals in originals/ (kept on this PC only, never committed) and writes
// src/images/ with the same folder layout and file names:
//   - JPEGs: at most 2000px wide, EXIF rotation applied, camera metadata (incl. GPS) removed, quality 85.
//   - PNG / GIF: copied unchanged (there are only a few, and GIFs may be animated).
// Safe to re-run: a copy is only (re)made when it is missing or older than its original.
// The build then makes the 800px and 2000px WebP/JPEG versions the pages use from these copies.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGINALS = path.join(ROOT, "originals");
const WEB = path.join(ROOT, "src", "images");
const MAX_WIDTH = 2000;

async function* walk(dir) {
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const stat = (p) => fs.stat(p).catch(() => null);

if (!(await stat(ORIGINALS))) {
  console.log("No originals/ folder here (normal on GitHub): using the web copies already in src/images/.");
  process.exit(0);
}

const counts = { made: 0, copied: 0, upToDate: 0, failed: 0 };
const failures = [];
const jobs = [];
for await (const file of walk(ORIGINALS)) jobs.push(file);

let i = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (i < jobs.length) {
    const src = jobs[i++];
    const rel = path.relative(ORIGINALS, src);
    const dest = path.join(WEB, rel);
    const [s, d] = await Promise.all([stat(src), stat(dest)]);
    if (d && d.mtimeMs >= s.mtimeMs) { counts.upToDate++; continue; }
    await fs.mkdir(path.dirname(dest), { recursive: true });
    try {
      if (/\.jpe?g$/i.test(src)) {
        await sharp(src)
          .rotate() // apply EXIF orientation; metadata is not copied
          .resize({ width: MAX_WIDTH, withoutEnlargement: true })
          .jpeg({ quality: 85, mozjpeg: true })
          .toFile(dest);
        counts.made++;
      } else {
        await fs.copyFile(src, dest);
        counts.copied++;
      }
    } catch (e) {
      counts.failed++;
      failures.push(`${rel}: ${e.message}`);
    }
  }
}));

console.log(JSON.stringify({ originals: jobs.length, ...counts, failures }, null, 2));
if (counts.failed) process.exit(1);
