import { defineConfig } from "astro/config";
import svelte from "@astrojs/svelte";

export default defineConfig({
  integrations: [svelte()],
  site: "https://flab.my.id",
  /*
    The dev toolbar floats over the bottom of the viewport, which sits on top of
    the opening's caption and reads as a stray element in the design. It is a
    development affordance, not part of the site, so it stays off.
  */
  devToolbar: { enabled: false },
});
