/**
 * One release flag for the whole build.
 *
 * The build is either a LOCAL PREVIEW (review only: noindex everywhere, robots
 * refuse everything, an empty sitemap) or PRODUCTION (indexable, robots allow,
 * sitemap lists the public pages).
 *
 * The flag is set by the build command, not by anything at runtime:
 *
 *   production : npm run build              (or: astro build)
 *   preview    : npm run build:preview      (PREVIEW=1 astro build)
 *
 * `import.meta.env.PREVIEW` is inlined by Vite at build time, so every file
 * that imports `isPreview` reads the same constant — there is no second switch,
 * no query parameter and no host check.
 */
export const isPreview: boolean = import.meta.env.PREVIEW === "1";

/** Where the site is published. The one place an absolute origin is written. */
export const SITE_ORIGIN = "https://flab.my.id";

/** A real, loadable image from this site, used as the social preview. */
export const OG_IMAGE = "/art/x/garden-wide.webp";
