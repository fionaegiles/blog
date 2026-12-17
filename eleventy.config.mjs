import { HtmlBasePlugin } from "@11ty/eleventy";
import pluginRss from "@11ty/eleventy-plugin-rss";

// The site is served from https://yourdomain.com/og-blog/ — change PATH_PREFIX if that moves.
const PATH_PREFIX = "/og-blog/";

export default function (eleventyConfig) {
  // Rewrites every root-relative link ("/2015/01/02/post/", "/images/...") to include the path prefix.
  eleventyConfig.addPlugin(HtmlBasePlugin);
  eleventyConfig.addPlugin(pluginRss);

  eleventyConfig.addPassthroughCopy("src/images");
  eleventyConfig.addPassthroughCopy("src/css");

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

  eleventyConfig.addFilter("slugifyTag", (t) => eleventyConfig.getFilter("slugify")(t));
  eleventyConfig.addFilter("head", (arr, n) => (n < 0 ? arr.slice(n) : arr.slice(0, n)));

  // For the feed: make root-relative links absolute (https://yourdomain.com/og-blog/...).
  eleventyConfig.addFilter("absoluteLinks", (html, siteUrl) =>
    String(html).replace(/(href|src)="\/(?!\/)/g, `$1="${siteUrl.replace(/\/$/, "")}${PATH_PREFIX}`)
  );

  return {
    pathPrefix: PATH_PREFIX,
    dir: { input: "src", includes: "_includes", data: "_data", output: "_site" },
    // Posts are plain Markdown: "{{" in a post is shown as written, not treated as template code.
    markdownTemplateEngine: false,
    htmlTemplateEngine: "njk",
  };
}
