// Builds the "classic" look (like the old WordPress Freshy theme) into _site-classic/.
//   npx @11ty/eleventy --config=eleventy.classic.config.mjs [--serve --port=8081]
import { makeConfig } from "./eleventy.config.mjs";

export default makeConfig("classic");
