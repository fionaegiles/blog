// Imports the public content of https://fionagiles.wordpress.com into this site.
// Read-only: it only calls the public WordPress.com REST API and downloads public images.
//
//   node scripts/import-wordpress.mjs
//
// Output:
//   wordpress-export/*.json   raw API responses (a backup of the original HTML)
//   src/posts/*.md            one Markdown file per post
//   src/about.md              the About page
//   originals/...             every WordPress-hosted image used by the posts (full size; not in git)
//                             then run "npm run photos" to make the web copies in src/images/
//   scripts/import-report.json  counts and anything that failed
//
// Re-running overwrites the generated posts; images already downloaded are skipped.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import domino from "@mixmark-io/domino";
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";

const SITE = "fionagiles.wordpress.com";
const API = `https://public-api.wordpress.com/rest/v1.1/sites/${SITE}`;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src");
const IMG_DIR = path.join(ROOT, "originals"); // full-size originals, kept locally, not in git

const report = { posts: 0, pages: 0, images: { downloaded: 0, skipped_existing: 0, failed: [] }, external_images_left_as_links: [] };

// ---------- helpers ----------
async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };
function decodeEntities(s) {
  return String(s)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);
}

const yaml = (v) => JSON.stringify(v); // JSON strings/arrays are valid YAML

// Is this URL an image stored on WordPress.com for this blog?
// Returns { original, local } or null.
function wpImage(rawUrl) {
  let u;
  try { u = new URL(rawUrl, `https://${SITE}/`); } catch { return null; }
  let host = u.hostname;
  let p = u.pathname;
  // Photon CDN: https://i0.wp.com/<host>/<path>?resize=...
  if (/^i\d\.wp\.com$/.test(host)) {
    const parts = p.replace(/^\//, "").split("/");
    host = parts.shift();
    p = "/" + parts.join("/");
  }
  if (!/\.(jpe?g|png|gif|webp|bmp|svg)$/i.test(p)) return null;
  let rel;
  if (host === SITE && p.startsWith("/wp-content/uploads/")) rel = p.slice("/wp-content/uploads/".length);
  else if (host === "fionagiles.files.wordpress.com") rel = p.slice(1);
  else if (host === SITE) return null;
  else if (host.endsWith(".files.wordpress.com") || host.endsWith(".wordpress.com")) rel = `other/${host.split(".")[0]}${p.replace("/wp-content/uploads", "")}`;
  else if (u.hostname.match(/^i\d\.wp\.com$/)) rel = `external/${host}${p}`;
  else return null;
  rel = decodeURIComponent(rel);
  return { original: `https://${host}${p}`, local: `/images/${rel}` };
}

// Links to other posts on the old blog -> local URLs (the site keeps the same paths).
function internalLink(href) {
  try {
    const u = new URL(href);
    if (u.hostname !== SITE) return null;
    if (/^\/\d{4}\/\d{2}\/\d{2}\/[^/]+\/?$/.test(u.pathname)) return u.pathname.replace(/\/?$/, "/") + u.hash;
    if (u.pathname === "/about/" || u.pathname === "/about") return "/about/";
    if (u.pathname === "/" ) return "/";
  } catch {}
  return null;
}

const imageQueue = new Map(); // local -> original

function processHtml(html) {
  const doc = domino.createDocument(`<div id="root">${html}</div>`);
  const root = doc.getElementById("root");

  for (const img of Array.from(root.querySelectorAll("img"))) {
    const src = img.getAttribute("data-orig-file") || img.getAttribute("src") || "";
    const hit = wpImage(src) || wpImage(img.getAttribute("src") || "");
    if (hit) {
      imageQueue.set(hit.local, hit.original);
      img.setAttribute("src", hit.local);
      // A linked image (to the file or its attachment page) should open the local full-size copy.
      let a = img.parentNode; while (a && a.nodeName !== "A" && a !== root) a = a.parentNode; if (a === root) a = null;
      if (a) a.setAttribute("href", hit.local);
    } else if (src) {
      report.external_images_left_as_links.push(src);
    }
    if (!img.getAttribute("alt")) { const t = img.getAttribute("data-image-title") || ""; img.setAttribute("alt", / /.test(t) ? t : ""); } // titles without spaces are just file names
  }
  for (const a of Array.from(root.querySelectorAll("a[href]"))) {
    const href = a.getAttribute("href");
    if (href.startsWith("/images/")) continue; // already rewritten above
    const img = wpImage(href);
    if (img) { imageQueue.set(img.local, img.original); a.setAttribute("href", img.local); continue; }
    const local = internalLink(href);
    if (local) a.setAttribute("href", local);
  }
  // Remove WordPress sharing/like widgets if present.
  for (const el of Array.from(root.querySelectorAll(".sharedaddy, .jp-relatedposts, script, style"))) el.remove();
  return root;
}

const td = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-", emDelimiter: "*" });
td.use(gfm);
td.keep(["iframe", "video", "audio", "embed", "object"]);
// Keep captions as a simple italic line under the image.
td.addRule("caption", {
  filter: (n) => n.nodeName === "FIGCAPTION" || (n.classList && n.classList.contains("wp-caption-text")),
  replacement: (c) => (c.trim() ? `\n\n*${c.trim()}*\n\n` : ""),
});

function toMarkdown(html) {
  const root = processHtml(html);
  return td.turndown(root).replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

function excerptOf(html, words = 45) {
  const text = decodeEntities(String(html).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  const w = text.split(" ");
  return w.length > words ? w.slice(0, words).join(" ") + "…" : text;
}

async function download(local, original) {
  // "/images/2015/08/x.jpg" -> originals/2015/08/x.jpg (then: npm run photos -> src/images/2015/08/x.jpg)
  const dest = path.join(IMG_DIR, ...local.replace(/^\/images\//, "").split("/").filter(Boolean));
  try { await fs.access(dest); report.images.skipped_existing++; return; } catch {}
  await fs.mkdir(path.dirname(dest), { recursive: true });
  // If the original host is gone, WordPress's image CDN (i0.wp.com) often still has a copy.
  const candidates = [original, `https://i0.wp.com/${original.replace(/^https?:\/\//, "")}`];
  let lastError;
  for (const url of candidates) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const type = res.headers.get("content-type") || "";
      if (!type.startsWith("image/")) throw new Error(`not an image (${type})`);
      await fs.writeFile(dest, Buffer.from(await res.arrayBuffer()));
      report.images.downloaded++;
      return;
    } catch (e) {
      lastError = e;
    }
  }
  report.images.failed.push({ url: original, local, error: lastError.message });
}

// ---------- main ----------
await fs.mkdir(path.join(ROOT, "wordpress-export"), { recursive: true });
await fs.mkdir(path.join(SRC, "posts"), { recursive: true });

const site = await getJson(`${API}?fields=name,description,URL`);
const postsResp = await getJson(`${API}/posts?number=100&status=publish&order=ASC`);
const pagesResp = await getJson(`${API}/posts?type=page&number=100&status=publish`);
if (postsResp.found > postsResp.posts.length) throw new Error(`API has ${postsResp.found} posts but returned ${postsResp.posts.length}: add paging`);

await fs.writeFile(path.join(ROOT, "wordpress-export", "site.json"), JSON.stringify(site, null, 2));
await fs.writeFile(path.join(ROOT, "wordpress-export", "posts.json"), JSON.stringify(postsResp, null, 2));
await fs.writeFile(path.join(ROOT, "wordpress-export", "pages.json"), JSON.stringify(pagesResp, null, 2));

for (const post of postsResp.posts) {
  const permalink = new URL(post.URL).pathname.replace(/\/?$/, "/");
  const [, y, m, d] = permalink.match(/^\/(\d{4})\/(\d{2})\/(\d{2})\//) || [];
  const tags = Object.values(post.tags || {}).map((t) => decodeEntities(t.name));
  const categories = Object.values(post.categories || {}).map((c) => decodeEntities(c.name));
  let featured = "";
  if (post.featured_image) {
    const hit = wpImage(post.featured_image);
    if (hit) { imageQueue.set(hit.local, hit.original); featured = hit.local; }
  }
  const body = toMarkdown(post.content);
  const fm = [
    "---",
    `title: ${yaml(decodeEntities(post.title) || "Untitled")}`,
    `date: ${post.date}`,
    `slug: ${yaml(post.slug)}`,
    `permalink: ${yaml(permalink)}`,
    `tags: ${yaml(tags)}`,
    `categories: ${yaml(categories)}`,
    featured ? `featured_image: ${yaml(featured)}` : null,
    `excerpt: ${yaml(excerptOf(post.content))}`,
    `original_url: ${yaml(post.URL)}`,
    "---",
    "",
  ].filter((l) => l !== null).join("\n");
  await fs.writeFile(path.join(SRC, "posts", `${y}-${m}-${d}-${post.slug}.md`), fm + body);
  report.posts++;
}

for (const page of pagesResp.posts) {
  const permalink = new URL(page.URL).pathname.replace(/\/?$/, "/");
  const fm = [
    "---",
    `title: ${yaml(decodeEntities(page.title))}`,
    `permalink: ${yaml(permalink)}`,
    `layout: page.njk`,
    `original_url: ${yaml(page.URL)}`,
    "---",
    "",
  ].join("\n");
  await fs.writeFile(path.join(SRC, `${page.slug}.md`), fm + toMarkdown(page.content));
  report.pages++;
}

// Download images, a few at a time.
const jobs = [...imageQueue.entries()];
let i = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (i < jobs.length) { const [local, original] = jobs[i++]; await download(local, original); }
}));
report.images.total_referenced = jobs.length;

// Images that could not be downloaded (the original site is gone) keep pointing at their old address,
// so no post links to a local file that does not exist.
if (report.images.failed.length) {
  const dir = path.join(SRC, "posts");
  for (const file of [...(await fs.readdir(dir)).map((f) => path.join(dir, f)), path.join(SRC, "about.md")]) {
    let text = await fs.readFile(file, "utf8").catch(() => null);
    if (text === null) continue;
    const before = text;
    for (const { local, url } of report.images.failed) text = text.split(`(<${local}>`).join(`(${url}`).split(`(${local}`).join(`(${url}`).split(`"${local}"`).join(`"${url}"`);
    if (text !== before) await fs.writeFile(file, text);
  }
}
report.external_images_left_as_links = [...new Set(report.external_images_left_as_links)];
report.site = { name: decodeEntities(site.name), description: decodeEntities(site.description) };

await fs.writeFile(path.join(ROOT, "scripts", "import-report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ...report, external_images_left_as_links: report.external_images_left_as_links.length }, null, 2));
