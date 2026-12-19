import { expect, test } from "@playwright/test";

/**
 * The long-form article and the 404 still run on the old shell.
 *
 * They are the two pages the five-page candidate did not replace, so the parts
 * of the retired suite that describe THEM are still true and are kept here,
 * rewritten against the routes that exist (this article has no index card
 * listing; it has five chapters and its own cover).
 */
const WRITEUP = "/writing/tcp1p-international-2024/";

test.describe("the old article, kept", () => {
  test("reads as one investigation with five chapters", async ({ page }) => {
    const res = await page.goto(WRITEUP);
    expect(res?.status()).toBe(200);
    await expect(page.locator("#article-heading")).toHaveCount(1);
    await expect(page.locator(".n-chapters .n-chapter")).toHaveCount(5);
    await expect(page.locator(".article-cover")).toHaveCount(1);
  });

  test("keeps the shell's four routes and the way home", async ({ page }) => {
    await page.goto(WRITEUP);
    await expect(page.locator(".n-nav a")).toHaveCount(4);
    await expect(page.locator(".n-brand")).toHaveAttribute("href", "/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  /*
   * Restored from the retired suite (portfolio.spec.ts:277 and :290). Both
   * behaviours still exist in this shell — `nightMotion.ts` drives the reading
   * line from [data-night-progress] and marks the current chapter link from
   * [data-chapter-link]/[data-chapter-id] — so the assertions describe the
   * live page, not the retired design. Only the selectors that still exist are
   * named: the old `.n-chapters .n-chapter` wrapper is the same one test 1 uses.
   */
  test("advances the reading line as the article is read", async ({ page }) => {
    await page.goto(WRITEUP);
    const bar = page.locator("[data-night-progress]");
    const scale = () => bar.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a);
    await expect.poll(scale).toBeLessThan(0.05);
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect.poll(scale).toBeGreaterThan(0.5);
    // the line is a full-width sweep: it starts empty and ends near complete
    await expect.poll(scale).toBeGreaterThan(0.9);
  });

  test("marks the chapter being read in the rail", async ({ page }) => {
    await page.goto(WRITEUP);
    await expect(page.locator(".n-chapter-nav a[data-chapter-link]")).toHaveCount(5);
    const marked = page.locator('.n-chapter-nav a[aria-current="true"]');
    // exactly one chapter is current once the reader is inside a chapter
    await page.locator("#wannaflag").scrollIntoViewIfNeeded();
    await expect(marked).toHaveCount(1);
    await expect(marked).toHaveAttribute("data-chapter-link", "wannaflag");
  });
});
