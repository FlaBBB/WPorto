import { expect, test } from "@playwright/test";

/**
 * A long-form writeup.
 *
 * The article now renders from the writing collection on the same x2 shell as
 * the index. These assertions cover the parts that make it a readable piece
 * rather than a list of links: its five chapters, the chapter rail, the reading
 * line, and the one-column prose.
 */
const WRITEUP = "/writing/tcp1p-international-2024/";

test.describe("the writing article", () => {
  test("reads as one investigation with five chapters", async ({ page }) => {
    const res = await page.goto(WRITEUP);
    expect(res?.status()).toBe(200);
    await expect(page.locator("#article-title")).toHaveCount(1);
    await expect(page.locator(".prose h2")).toHaveCount(5);
    await expect(page.locator(".article-cover")).toHaveCount(1);
    await expect(page.locator(".prose img").first()).toBeVisible();
  });

  test("keeps the shell routes and the way home", async ({ page }) => {
    await page.goto(WRITEUP);
    await expect(page.locator(".x2-nav a[aria-current='page']")).toHaveText("Writing");
    await expect(page.locator(".x2-mark")).toHaveAttribute("href", "/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("advances the reading line as the article is read", async ({ page }) => {
    await page.goto(WRITEUP);
    const bar = page.locator("[data-progress]");
    await expect
      .poll(() => bar.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a))
      .toBeLessThan(0.05);
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect
      .poll(() => bar.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).a))
      .toBeGreaterThan(0.9);
  });

  test("marks the chapter being read in the rail", async ({ page }) => {
    await page.goto(WRITEUP);
    await expect(page.locator(".chapter-rail a")).toHaveCount(5);
    const marked = page.locator('.chapter-rail a[aria-current="true"]');
    await page.locator("#wannaflag").scrollIntoViewIfNeeded();
    await expect(marked).toHaveCount(1);
    await expect(marked).toHaveAttribute("data-chapter-link", "wannaflag");
  });
});
