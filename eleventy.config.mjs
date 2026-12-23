import { HtmlBasePlugin } from "@11ty/eleventy";
import pluginRss from "@11ty/eleventy-plugin-rss";
import fs from "node:fs";
import Image, { eleventyImageTransformPlugin } from "@11ty/eleventy-img";

// Where the site lives. Defaults suit the future domain (https://yourdomain.com/og-blog/); the GitHub Pages
// workflow overrides them, e.g. PATH_PREFIX=/blog/ and SITE_URL=https://fionaegiles.github.io.
//   PATH_PREFIX   folder the site is served from (must start and end with "/")
//   SITE_URL      web address for the feed (otherwise "url" in src/_data/site.json)
//   ALT_LOOK_URL  full address of the other look; when set, the footer links to it
const PATH_PREFIX = process.env.PATH_PREFIX || "/og-blog/";

// Photos: the full-size originals stay in src/images/ and are NOT copied to the site.
// The build makes web copies instead (800px and 2000px wide, WebP + JPEG) in _site/img/.
// Pages show the copy that suits the screen; clicking opens the 2000px copy in the viewer.
const BASE_IMAGE_OPTIONS = {
  widths: [800, 2000],
  formats: ["webp", "jpeg"],
  urlPath: "/img/",
  sharpOptions: { animated: true },          // keep the two GIFs animated
  sharpJpegOptions: { quality: 82, mozjpeg: true },
  sharpWebpOptions: { quality: 80 },
};

// Two looks share all content, photos, viewer, feed and URLs:
//   current — the clean theme (src/_includes, src/css), built to _site/      (eleventy.config.mjs)
//   classic — recreates the old WordPress "Freshy" look (src/_includes-classic, src/classic),
//             built to _site-classic/                                         (eleventy.classic.config.mjs)
const THEMES = {
  current: { includes: "_includes", output: "_site", assets: ["src/css", "src/js"], otherIncludes: "src/_includes-classic/**" },
  classic: { includes: "_includes-classic", output: "_site-classic", assets: ["src/classic", "src/js"], otherIncludes: "src/_includes/**" },
};

// Walk a posthtml tree, calling fn(node, ancestors) for every element.
function walk(nodes, fn, ancestors = []) {
  if (!Array.isArray(nodes)) return;
  for (const node of nodes) {
    if (node && typeof node === "object" && node.tag) {
      fn(node, ancestors);
      walk(node.content, fn, [...ancestors, node]);
    }
  }
}

export function makeConfig(themeName = "current") {
  const theme = THEMES[themeName];
  const IMAGE_OPTIONS = { ...BASE_IMAGE_OPTIONS, outputDir: `${theme.output}/img/` };

  return function (eleventyConfig) {
  // Rewrites every root-relative link ("/2015/01/02/post/", "/img/...") to include the path prefix.
  eleventyConfig.addPlugin(HtmlBasePlugin);
  eleventyConfig.addPlugin(pluginRss);

  for (const dir of theme.assets) eleventyConfig.addPassthroughCopy(dir);
  eleventyConfig.addGlobalData("pathPrefix", PATH_PREFIX);
  eleventyConfig.addGlobalData("siteUrl", () => process.env.SITE_URL || JSON.parse(fs.readFileSync("src/_data/site.json", "utf8")).url);
  eleventyConfig.addGlobalData("altLook", process.env.ALT_LOOK_URL ? { url: process.env.ALT_LOOK_URL, name: themeName === "classic" ? "Current look" : "Classic look" } : null);
  // The other theme's layouts are not pages of this build.
  eleventyConfig.ignores.add(theme.otherIncludes);

  // 1) Before resizing (runs first, priority is descending): only our own photos get resized.
  //    Pictures still hosted elsewhere (the few that could not be downloaded) are left alone.
  eleventyConfig.htmlTransformer.addPosthtmlPlugin("html", () => (tree) => {
    walk(tree, (node) => {
      if (node.tag !== "img" || !node.attrs?.src) return;
      if (!node.attrs.src.startsWith("/images/") || !fs.existsSync(`src${decodeURI(node.attrs.src)}`)) {
        node.attrs["eleventy:ignore"] = "";
        return;
      }
      // Old WordPress HTML carries srcset and data-* attributes pointing back at wordpress.com: drop them.
      for (const name of Object.keys(node.attrs)) if (name === "srcset" || name.startsWith("data-")) delete node.attrs[name];
      if (!node.attrs.sizes) node.attrs.sizes = "(max-width: 42rem) 100vw, 40rem";
    });
    return tree;
  }, { priority: 1 });

  // 2) Resize every <img src="/images/..."> into a <picture> with 800/2000px WebP + JPEG copies.
  eleventyConfig.addPlugin(eleventyImageTransformPlugin, {
    ...IMAGE_OPTIONS,
    transformOnRequest: false, // always write the files, so --serve shows exactly what gets published
    htmlOptions: { imgAttributes: { loading: "lazy", decoding: "async" } },
  });

  // 3) After resizing: links to originals (/images/...) now point at the 2000px JPEG copy,
  //    and any photo in a post that has no link gets one. That link is what the full-screen
  //    viewer opens, and without JavaScript it simply opens the large copy.
  const largestInSrcset = (srcset) =>
    String(srcset || "").split(",").map((s) => s.trim().split(/\s+/))
      .filter(([u]) => u).sort((a, b) => (parseInt(b[1]) || 0) - (parseInt(a[1]) || 0))[0]?.[0];

  eleventyConfig.htmlTransformer.addPosthtmlPlugin("html", () => (tree) => {
    walk(tree, (node, ancestors) => {
      // A resized photo is a <picture>, or a lone <img> (animated GIFs come out as a single WebP).
      const isPicture = node.tag === "picture";
      const isLoneImg = node.tag === "img" && node.attrs?.src?.startsWith("/img/") && !ancestors.some((a) => a.tag === "picture");
      if (!isPicture && !isLoneImg) return;
      let img = isLoneImg ? node : null;
      if (isPicture) walk(node.content, (n) => { if (n.tag === "img") img = n; });
      if (!img?.attrs?.src) return;
      const large = largestInSrcset(img.attrs.srcset) || img.attrs.src; // biggest JPEG (or GIF's WebP)
      const link = [...ancestors].reverse().find((a) => a.tag === "a");
      if (link) {
        if (!link.attrs?.href || link.attrs.href.startsWith("/images/")) link.attrs = { ...link.attrs, href: large };
      } else if (ancestors.some((a) => a.attrs?.class?.split(" ").includes("post-body"))) {
        const copy = { tag: node.tag, attrs: node.attrs, content: node.content };
        node.tag = "a";
        node.attrs = { href: large };
        node.content = copy.tag === "img" ? [{ tag: "img", attrs: copy.attrs }] : [copy];
      }
    });
    // Any link still pointing at an original (a few old posts have empty image links) is unwrapped,
    // since the originals are not published.
    walk(tree, (node) => {
      if (node.tag === "a" && node.attrs?.href?.startsWith("/images/")) node.tag = false;
    });
    return tree;
  }, { priority: -1.5 });

  // The feed is not run through the steps above, so its photos are pointed at the same copies here.
  // (statsOnly works out the file names without processing; the files themselves come from step 2.)
  async function resizedUrl(src, which) {
    const stats = await Image(`src${decodeURI(src)}`, { ...IMAGE_OPTIONS, statsOnly: true });
    const jpegs = stats.jpeg || Object.values(stats)[0];
    return (which === "large" ? jpegs[jpegs.length - 1] : jpegs[0]).url;
  }
  eleventyConfig.addAsyncFilter("feedImages", async (html) => {
    let out = String(html);
    for (const [attr, which] of [["src", "small"], ["href", "large"]]) {
      const re = new RegExp(`${attr}="(/images/[^"]+)"`, "g");
      for (const m of [...out.matchAll(re)]) out = out.replace(m[0], `${attr}="${await resizedUrl(m[1], which)}"`);
    }
    return out;
  });

  // Home page thumbnail: the first of our own photos in the post, if any.
  eleventyConfig.addFilter("firstImage", (raw) =>
    [...String(raw || "").matchAll(/(?<=[("<])\/images\/[^\s)"'>]+\.(?:jpe?g|png|gif|webp)/gi)]
      .map((m) => m[0])
      .find((p) => fs.existsSync(`src${decodeURI(p)}`))
  );

  // All posts, newest first.
  eleventyConfig.addCollection("posts", (api) =>
    api.getFilteredByGlob("src/posts/**/*.md").sort((a, b) => b.date - a.date)
  );

  // Every tag used by a post (Eleventy's own internal tags left out).
  eleventyConfig.addCollection("tagList", (api) => {
    const tags = new Set();
    for (const item of api.getFilteredByGlob("src/posts/**/*.md")) {
      for (const t of item.data.tags || []) tags.add(t);
    }
    return [...tags].filter((t) => !["all", "posts"].includes(t)).sort((a, b) => a.localeCompare(b));
  });

  // Posts grouped by year: [{ year: "2022", posts: [...] }, ...]
  eleventyConfig.addCollection("postsByYear", (api) => {
    const years = new Map();
    const posts = api.getFilteredByGlob("src/posts/**/*.md").sort((a, b) => b.date - a.date);
    for (const p of posts) {
      const y = postYmd(p).year;
      if (!years.has(y)) years.set(y, []);
      years.get(y).push(p);
    }
    return [...years.entries()].map(([year, posts]) => ({ year, posts }));
  });

  // The date shown on a post. It comes from the URL (the blog's own local date), falling back to the post date.
  function postYmd(item) {
    const m = (item.url || "").match(/\/(\d{4})\/(\d{2})\/(\d{2})\//);
    if (m) return { year: m[1], month: m[2], day: m[3] };
    const d = item.date;
    return { year: String(d.getFullYear()), month: String(d.getMonth() + 1).padStart(2, "0"), day: String(d.getDate()).padStart(2, "0") };
  }
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  eleventyConfig.addFilter("postDate", (item) => {
    const { year, month, day } = postYmd(item);
    return `${+day} ${MONTHS[+month - 1]} ${year}`;
  });
  eleventyConfig.addFilter("isoDate", (item) => {
    const { year, month, day } = postYmd(item);
    return `${year}-${month}-${day}`;
  });
  // { year, month, day } for the classic theme's date block.
  eleventyConfig.addFilter("ymd", (item) => postYmd(item));

  eleventyConfig.addFilter("slugifyTag", (t) => eleventyConfig.getFilter("slugify")(t));
  eleventyConfig.addFilter("head", (arr, n) => (n < 0 ? arr.slice(n) : arr.slice(0, n)));

  // For the feed: make root-relative links absolute (https://yourdomain.com/og-blog/...).
  eleventyConfig.addFilter("absoluteLinks", (html, siteUrl) =>
    String(html).replace(/(href|src)="\/(?!\/)/g, `$1="${siteUrl.replace(/\/$/, "")}${PATH_PREFIX}`)
  );

  return {
    pathPrefix: PATH_PREFIX,
    dir: { input: "src", includes: theme.includes, data: "_data", output: theme.output },
    // Posts are plain Markdown: "{{" in a post is shown as written, not treated as template code.
    markdownTemplateEngine: false,
    htmlTemplateEngine: "njk",
  };
  };
}

export default makeConfig("current");
