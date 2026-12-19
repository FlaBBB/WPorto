/**
 * robots.txt, rendered at build time so it can follow the preview flag.
 *
 * Production allows crawling and points at the sitemap. A preview build (the
 * one used for local review, `npm run build:preview`) refuses everything, matching the
 * `noindex` the shell writes into its HTML: the two answers must not disagree.
 */
import type { APIRoute } from "astro";

import { isPreview, SITE_ORIGIN } from "../lib/release";

export const GET: APIRoute = ({ site }) => {
  const body = isPreview
    ? "User-agent: *\nDisallow: /\n"
    : `User-agent: *\nAllow: /\n\nSitemap: ${new URL("/sitemap.xml", site ?? SITE_ORIGIN).href}\n`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
};
