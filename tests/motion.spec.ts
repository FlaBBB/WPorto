import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * The night pages' motion contract.
 *
 * Content is visible before JavaScript runs; the entrance only ever moves it.
 * These tests hold that on every route, under reduced motion, without
 * JavaScript, and when the preference changes after load.
 */

const ROUTES = [
  "/about/",
  "/work/",
  "/challenges/",
  "/writing/",
  "/writing/tcp1p-international-2024/",
];

const motionState = (locator: Locator) =>
  locator.evaluate((element) => {
    const style = getComputedStyle(element);
    const matrix = style.transform === "none" ? null : new DOMMatrix(style.transform);
    return {
      opacity: Number(style.opacity),
      x: matrix?.m41 ?? 0,
      y: matrix?.m42 ?? 0,
    };
  });

const unsettled = (page: Page) =>
  page.locator("[data-in], [data-line]").evaluateAll((elements) =>
    elements
      .filter((element) => {
        const style = getComputedStyle(element);
        const matrix = style.transform === "none" ? null : new DOMMatrix(style.transform);
        return (
          Number(style.opacity) < 0.98 ||
          Math.abs(matrix?.m41 ?? 0) > 0.5 ||
          Math.abs(matrix?.m42 ?? 0) > 0.5
        );
      })
      .map((element) => (element.textContent ?? "").trim().slice(0, 40)),
  );

test("settles the entrance on every document route", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const route of ROUTES) {
    await page.goto(route);
    const targets = await page.locator("[data-in], [data-line]").count();
    expect(targets, route).toBeGreaterThan(0);
    await expect
      .poll(async () => unsettled(page), { timeout: 10_000, message: route })
      .toEqual([]);
  }
});

test("keeps the headline readable from the first frame", async ({ page }) => {
  await page.goto("/about/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "systems that explain themselves",
  );
  await expect(page.locator(".cover-lede").first()).toBeVisible();
});

test("advances the night progress with the scroll position", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/work/");
  const scale = () =>
    page
      .locator("[data-night-progress]")
      .evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a);
  expect(await scale()).toBeLessThan(0.05);
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect.poll(scale).toBeGreaterThan(0.9);
});

test("shows a complete still page under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/about/");
  await expect(page.locator("html")).toHaveClass(/night/);
  await expect(page.locator("html")).not.toHaveClass(/night-motion/);
  expect(await unsettled(page)).toEqual([]);
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator(".n-portal-links a")).toHaveCount(3);
});

test("keeps content in place when the preference changes live", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/writing/");
  await expect(page.locator("html")).toHaveClass(/night-motion/);
  await expect.poll(async () => unsettled(page), { timeout: 10_000 }).toEqual([]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await unsettled(page)).toEqual([]);
  await expect(page.locator("h1")).toBeVisible();
});

test("rests the entrance target under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/about/");
  const headline = page.locator("[data-line]").first();
  const state = await motionState(headline);
  expect(state.opacity).toBe(1);
  expect(Math.abs(state.y)).toBeLessThan(0.5);
});

test.describe("motion without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("serves every entrance target visible and unshifted", async ({ page }) => {
    for (const route of ["/about/", "/writing/"]) {
      await page.goto(route);
      await expect(page.locator("html")).not.toHaveClass(/night-motion/);
      const targets = page.locator("[data-in], [data-line]");
      const count = await targets.count();
      expect(count, route).toBeGreaterThan(0);
      for (let index = 0; index < count; index += 1) {
        const state = await motionState(targets.nth(index));
        expect(state.opacity, `${route} target ${index}`).toBe(1);
        expect(Math.abs(state.y), `${route} target ${index}`).toBeLessThan(0.5);
      }
    }
  });
});
