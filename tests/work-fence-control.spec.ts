import { expect, test } from "@playwright/test";

// Run with the configured Playwright baseURL. Phase 4 uses the same origin convention
// and an explicit route prefix. Limit that run to this file.
// PLAYWRIGHT_BASE_URL=http://127.0.0.1:4472 FENCE_EXPECT=phase4 npx playwright test tests/work-fence-control.spec.ts --project=chromium
const KIND = process.env.FENCE_EXPECT ?? "production";
if (KIND !== "production" && KIND !== "phase4") throw new Error("Invalid FENCE_EXPECT");
const prefix = KIND === "phase4" ? "/x2c" : "";
const route = (path: string) => prefix + path;

const TITLES: Record<string, string> = {
  "/": "Fikri Muhammad Abdillah — TypeScript, CTF challenges",
  "/about/": "About — Fikri Muhammad Abdillah",
  "/work/": "Selected work — Fikri Muhammad Abdillah",
  "/challenges/": "CTF challenges — Fikri Muhammad Abdillah",
  "/writing/": "CTF writeups — Fikri Muhammad Abdillah",
};
const PAGES = ["/", "/about/", "/work/", "/challenges/", "/writing/"];

async function identify(page: import("@playwright/test").Page, path: string) {
  const res = await page.goto(route(path), { waitUntil: "load" });
  /*
   * The second viewport pass revisits the same five URLs, so Firefox and WebKit
   * revalidate from cache and report 304 instead of 200. A 304 means the server
   * confirmed the cached page is current — the page did load, and the title and
   * pathname checks below prove it is the right one. Any other status (404, 5xx,
   * a wrong build) still fails here.
   */
  const status = res?.status();
  expect([200, 304], `${route(path)} status`).toContain(status);
  expect(await page.title(), `${route(path)} title`).toBe(TITLES[path]);
  expect(new URL(page.url()).pathname, `${route(path)} landed`).toBe(route(path));
}

test.describe(`work fence · ${KIND} build`, () => {
  test("raw HTML has no delimiter between <!DOCTYPE html> and <html>", async ({ request, baseURL }) => {
    console.log("raw HTML", { baseURL, prefix });
    for (const path of PAGES) {
      const res = await request.get(route(path));
      expect(res.status(), path).toBe(200);
      expect(new URL(res.url()).pathname, path).toBe(route(path));
      const html = await res.text();
      const head = html.slice(0, 120).toLowerCase();
      expect(head.startsWith("<!doctype html>"), `${path} starts with the doctype`).toBe(true);
      // the exact bytes that leaked in Phase 4: doctype, then ---, then <html>
      expect(head, `${path} raw head`).not.toMatch(/^<!doctype html>\s*---/);
    }
  });

  test("the bar keeps Home's position on every page", async ({ page, baseURL }) => {
    console.log("layout", { baseURL, prefix });
    for (const [w, h] of [[390, 844], [1440, 900]] as const) {
      await page.setViewportSize({ width: w, height: h });
      const seen: { path: string; top: number; bottom: number }[] = [];
      for (const path of PAGES) {
        await identify(page, path);
        await page.evaluate(() => document.fonts.ready);
        const box = await page.locator("#x2-bar").evaluate((el) => {
          const r = el.getBoundingClientRect();
          return { top: r.top + scrollY, bottom: r.bottom + scrollY };
        });
        seen.push({ path, ...box });
      }
      console.log(`${w}: ` + seen.map((s) => `${s.path} ${s.top}/${s.bottom}`).join("  "));
      const home = seen[0];
      expect(home.top, `Home bar top at ${w}`).toBeLessThanOrEqual(1);
      for (const s of seen.slice(1)) {
        expect.soft(Math.abs(s.top - home.top), `${s.path} bar top vs Home at ${w}`).toBeLessThanOrEqual(1);
        expect.soft(Math.abs(s.bottom - home.bottom), `${s.path} bar bottom vs Home at ${w}`).toBeLessThanOrEqual(1);
      }
    }
  });
});
