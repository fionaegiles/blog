// Checks the built site in _site/: every local image/link it references exists, no originals were
// copied, and lists resized files nothing refers to.   node scripts/check-site.mjs [_site | _site-classic]
import fs from "node:fs";
import path from "node:path";

const SITE = path.resolve(process.argv[2] || "_site");
const PREFIX = process.env.PATH_PREFIX || "/og-blog/";
const SITE_URL = (process.env.SITE_URL || "https://yourdomain.com").replace(/\/$/, "");
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p) : files.push(p); } })(SITE);

const referenced = new Set();
const missing = [];
const counts = { pages: 0, pictures: 0, imgWithoutSize: 0, imgWithoutLazy: 0, photoLinksToLarge: 0, linksToOriginals: 0, postPhotosNotLinked: 0 };

for (const file of files.filter((f) => /\.(html|xml)$/.test(f))) {
  const html = fs.readFileSync(file, "utf8");
  if (file.endsWith(".html")) counts.pages++;
  const urls = [];
  for (const m of html.matchAll(/\s(?:src|href)="([^"]+)"/g)) urls.push(m[1]);
  for (const m of html.matchAll(/\ssrcset="([^"]+)"/g)) for (const part of m[1].split(",")) urls.push(part.trim().split(/\s+/)[0]);
  for (let u of urls) {
    if (process.env.ALT_LOOK_URL && u === process.env.ALT_LOOK_URL) continue; // the other look is a separate build
    if (u.startsWith(SITE_URL)) u = u.slice(SITE_URL.length);
    if (!u.startsWith(PREFIX)) continue;
    const rel = decodeURI(u.slice(PREFIX.length).split("#")[0].split("?")[0]);
    let target = path.join(SITE, rel);
    if (rel === "" || rel.endsWith("/")) target = path.join(target, "index.html");
    referenced.add(path.normalize(target));
    if (!fs.existsSync(target)) missing.push(`${path.relative(SITE, file)} -> ${u}`);
    if (u.startsWith(`${PREFIX}images/`)) counts.linksToOriginals++;
  }
  if (file.endsWith(".html")) {
    counts.pictures += (html.match(/<picture/g) || []).length;
    for (const m of html.matchAll(/<img\b[^>]*>/g)) {
      if (!/\/img\//.test(m[0])) continue;
      if (!/\swidth="/.test(m[0]) || !/\sheight="/.test(m[0])) counts.imgWithoutSize++;
      if (!/loading="lazy"/.test(m[0])) counts.imgWithoutLazy++;
    }
    const bodyMatch = html.match(/<div class="(?:entry )?post-body"[^>]*>([\s\S]*?)(?:<\/article>|<br class="clear">)/);
    if (bodyMatch) {
      const body = bodyMatch[1];
      counts.photoLinksToLarge += (body.match(new RegExp(`<a href="${PREFIX}img/[^"]+"><picture`, "g")) || []).length;
      counts.postPhotosNotLinked += (body.match(/<picture/g) || []).length - (body.match(/<a [^>]*href="[^"]*"[^>]*>\s*<picture/g) || []).length;
    }
  }
}

const imgFiles = files.filter((f) => f.startsWith(path.join(SITE, "img")));
const orphans = imgFiles.filter((f) => !referenced.has(path.normalize(f)));
console.log(JSON.stringify({
  ...counts,
  originalsFolderInSite: fs.existsSync(path.join(SITE, "images")),
  resizedFiles: imgFiles.length,
  resizedFilesNotReferenced: orphans.length,
  missingCount: missing.length,
  missing: missing.slice(0, 20),
}, null, 2));
if (missing.length) process.exitCode = 1;
