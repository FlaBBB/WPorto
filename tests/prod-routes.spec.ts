import { expect, test } from "@playwright/test";

/**
 * Production routes · the five pages at the site root.
 *
 * These hold the things the candidate design must never regress:
 * - no stray text before the navigation (the `---` Astro fence that leaked into
 *   Work and pushed its bar down by one line);
 * - the bar sits at the same place on every page, within 1 CSS px;
 * - the shell is standards mode with a complete head;
 * - the five routes, their ids and their deep links resolve.
 */
const PAGES = ["/", "/about/", "/work/", "/challenges/", "/writing/"];

test.describe("stray text and the bar", () => {
  test("no page prints text before its navigation", async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path, { waitUntil: "load" });
      // Text nodes outside <main>, above the bar: a stray fence, a leak, a
      // print statement. The skip link is a link, not text, so it does not count.
      const stray = await page.evaluate(() => {
        const bar = document.querySelector("#x2-bar");
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const found: string[] = [];
        while (walker.nextNode()) {
          const n = walker.currentNode;
          if (!n.textContent?.trim()) continue;
          const el = n.parentElement;
          if (!el || el.closest("main, footer, #x2-bar, .x2-skip, script, style, .visually-hidden, .pc-cover")) continue;
          if (bar && n.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING) found.push(n.textContent.trim().slice(0, 40));
        }
        // Check the parsed body here. The fence control also checks raw response bytes.
        return found;
      });
      expect(stray, `${path} prints text above the bar`).toEqual([]);
    }
  });

  test("the bar is at the same place on every page", async ({ page }) => {
    for (const [w, h] of [[390, 844], [1440, 900]]) {
      await page.setViewportSize({ width: w, height: h });
      const boxes: { path: string; top: number; bottom: number }[] = [];
      for (const path of PAGES) {
        await page.goto(path, { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        const box = await page.locator("#x2-bar").evaluate((el) => {
          const r = el.getBoundingClientRect();
          return { top: r.top + scrollY, bottom: r.bottom + scrollY };
        });
        boxes.push({ path, ...box });
      }
      const home = boxes[0];
      for (const b of boxes.slice(1)) {
        expect(Math.abs(b.top - home.top), `${b.path} bar top at ${w}`).toBeLessThanOrEqual(1);
        expect(Math.abs(b.bottom - home.bottom), `${b.path} bar bottom at ${w}`).toBeLessThanOrEqual(1);
      }
      // and the bar is at the very top of the document, not pushed down
      expect(home.top, `home bar top at ${w}`).toBeLessThanOrEqual(1);
    }
  });

  test("every page is standards mode with a complete head", async ({ page }) => {
    for (const path of PAGES) {
      await page.goto(path, { waitUntil: "load" });
      expect(await page.evaluate(() => document.compatMode), path).toBe("CSS1Compat");
      const head = await page.evaluate(() => ({
        title: document.title,
        charset: !!document.head.querySelector("meta[charset]"),
        viewport: !!document.head.querySelector('meta[name="viewport"]'),
        canonical: document.head.querySelector('link[rel="canonical"]')?.getAttribute("href"),
        og: ["og:title", "og:description", "og:url", "og:image"].every((p) => !!document.head.querySelector(`meta[property="${p}"]`)),
      }));
      expect(head.title.length, path).toBeGreaterThan(10);
      expect(head.charset, path).toBe(true);
      expect(head.viewport, path).toBe(true);
      expect(head.canonical, path).toMatch(/^https:\/\/flab\.my\.id\//);
      expect(head.og, path).toBe(true);
    }
  });
});

test.describe("routes and anchors", () => {
  test("the five routes answer and carry one h1 and one current link", async ({ page }) => {
    for (const path of PAGES) {
      const res = await page.goto(path, { waitUntil: "load" });
      expect(res?.status(), path).toBe(200);
      await expect(page.locator("h1"), path).toHaveCount(1);
      await expect(page.locator('[aria-current="page"]'), path).toHaveCount(1);
    }
  });

  test("the required ids exist once per page", async ({ page }) => {
    const ids: Record<string, string[]> = {
      "/": ["main", "contact"],
      "/about/": ["main", "contact", "name", "team", "agents", "outside"],
      "/work/": ["main", "contact", "bingung", "wordychain", "translator", "jmc"],
      "/challenges/": ["main", "contact"],
      "/writing/": ["main", "contact"],
    };
    for (const [path, list] of Object.entries(ids)) {
      await page.goto(path, { waitUntil: "load" });
      for (const id of list) expect(await page.locator(`#${id}`).count(), `${path}#${id}`).toBe(1);
    }
  });

  test("the Home and About calls to action land on /work/#bingung", async ({ page }) => {
    for (const path of ["/", "/about/"]) {
      await page.goto(path, { waitUntil: "load" });
      const href = await page.locator('a[href="/work/#bingung"]').first().getAttribute("href");
      expect(href, path).toBe("/work/#bingung");
      await page.goto("/work/#bingung", { waitUntil: "load" });
      /*
        8C geometry, restored with the layout: the chapter's own top edge lands
        at the top of the viewport, exactly as it did before the gallery.
      */
      const top = await page.locator("#bingung").evaluate((el) => el.getBoundingClientRect().top);
      expect(Math.abs(top - 12), "deep link lands at the chapter head").toBeLessThanOrEqual(40);
    }
  });

  test("the old writeup article still renders under its own route", async ({ page }) => {
    const res = await page.goto("/writing/tcp1p-international-2024/", { waitUntil: "load" });
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
  });
});
