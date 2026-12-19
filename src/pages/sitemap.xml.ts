/**
 * sitemap.xml: the six public pages, in canonical form and nothing else.
 *
 * The list is written here, not crawled, so a review page or an experiment that
 * happens to be in the build cannot leak into it. A preview build ships an
 * empty urlset: a sitemap that advertises pages a preview refuses to index would
 * be telling search engines two different things.
 */
import type { APIRoute } from "astro";

import { isPreview, SITE_ORIGIN } from "../lib/release";

/*
 * The public pages. The long-form article is listed too: it still has its own
 * canonical, it is indexable in production, and a reader arriving from search
 * should find it. The 404 is not listed.
 */
const ROUTES = [
  "/",
  "/about/",
  "/work/",
  "/challenges/",
  "/writing/",
  "/outside/",
  "/writing/tcp1p-international-2024/",
];

export const GET: APIRoute = ({ site }) => {
  const root = site ?? new URL(SITE_ORIGIN);
  const urls = isPreview
    ? ""
    : ROUTES.map((p) => `  <url><loc>${new URL(p, root).href}</loc></url>`).join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}${urls ? "\n" : ""}</urlset>\n`;
  return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8" } });
};
