/**
 * sitemap.xml: the public pages, in canonical form and nothing else.
 *
 * The list is written here, not crawled, so a review page or an experiment that
 * happens to be in the build cannot leak into it. Writing routes are taken from
 * the same collection the index reads. A preview build ships an empty urlset: a
 * sitemap that advertises pages a preview refuses to index would be telling
 * search engines two different things.
 */
import type { APIRoute } from "astro";
import { getCollection, type CollectionEntry } from "astro:content";

import { isPreview, SITE_ORIGIN } from "../lib/release";

const BASE_ROUTES = ["/", "/about/", "/work/", "/challenges/", "/writing/", "/outside/"];

export const GET: APIRoute = async ({ site }) => {
  const root = site ?? new URL(SITE_ORIGIN);
  const writing: CollectionEntry<"writing">[] = await getCollection("writing");
  const routes = [...BASE_ROUTES, ...writing.map((entry) => `/writing/${entry.id}/`)];
  const urls = isPreview
    ? ""
    : routes.map((p) => `  <url><loc>${new URL(p, root).href}</loc></url>`).join("\n");
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}${urls ? "\n" : ""}</urlset>\n`;
  return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8" } });
};
