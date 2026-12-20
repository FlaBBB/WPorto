import { defineConfig } from "astro/config";
import svelte from "@astrojs/svelte";
import { satteri } from "@astrojs/markdown-satteri";
import { writingMdast } from "./src/lib/writing/mdast.mjs";
import { writingCode } from "./src/lib/writing/code.mjs";
import { writingComponents } from "./src/lib/writing/components.mjs";

export default defineConfig({
  integrations: [svelte()],
  site: "https://flab.my.id",
  markdown: {
    syntaxHighlight: false,
    /*
      The writing format is part of the content, not a client-side plugin:
      directives, raw HTML and syntax highlighting all run in the Astro build.
      Sätteri's native processor is the default in Astro 7; its mdast pass still
      has the fence info string, which is why highlighting lives there.
    */
    processor: satteri({
      features: {
        directive: true,
        rawHtml: true,
      },
      mdastPlugins: writingMdast,
      hastPlugins: [...writingCode, ...writingComponents],
    }),
  },
  /*
    The dev toolbar floats over the bottom of the viewport, which sits on top of
    the opening's caption and reads as a stray element in the design. It is a
    development affordance, not part of the site, so it stays off.
  */
  devToolbar: { enabled: false },
});
