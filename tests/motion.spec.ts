import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * The document shell's motion contract.
 *
 * The rule the module is written to: content is visible before JavaScript runs,
 * and the entrance animations only ever move it. These tests hold that — every
 * target settles on every route, reduced motion and no-JS ship a complete page,
 * a live preference change never strands anything mid-animation, and the spine's
 * readout follows the page.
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

/** Every entrance target that has not come to rest. */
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

test("keeps the first line readable while the rest of the page loads", async ({
  page,
}) => {
  await page.goto("/about/");
  // The headline is in the served HTML; the entrance may still be running, but
  // the h1 and its copy are present and named from the first frame.
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "systems that explain themselves",
  );
  await expect(page.locator(".d-lede").first()).toBeVisible();
});

test("shows the spine's readout for the section being read", async ({ page }) => {
  await page.goto("/about/");
  await expect(page.locator("[data-doc-now]")).toHaveText("Statement");
  await page.locator("#contact-title").scrollIntoViewIfNeeded();
  await expect(page.locator("[data-doc-now]")).toHaveText("Contact");
});

test("advances the document progress with the scroll position", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/work/");
  const scale = () =>
    page
      .locator("[data-doc-progress]")
      .evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a);
  expect(await scale()).toBeLessThan(0.05);
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect.poll(scale).toBeGreaterThan(0.9);
});

test("shows a static complete page under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/about/");
  await expect(page.locator("html")).not.toHaveClass(/doc-motion/);
  expect(await unsettled(page)).toEqual([]);
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator(".d-contact-links a")).toHaveCount(3);
});

test("keeps content in place when the preference changes live", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/writing/");
  await expect(page.locator("html")).toHaveClass(/doc-motion/);
  await expect.poll(async () => unsettled(page), { timeout: 10_000 }).toEqual([]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await unsettled(page)).toEqual([]);
  await expect(page.locator("h1")).toBeVisible();
});

test("keeps the entrance target still under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/about/");
  const headline = page.locator("[data-line]").first();
  const state = await motionState(headline);
  expect(state.opacity).toBe(1);
  expect(Math.abs(state.y)).toBeLessThan(0.5);
});

test.describe("page motion without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("serves every entrance target visible and unshifted", async ({ page }) => {
    for (const route of ["/about/", "/writing/"]) {
      await page.goto(route);
      await expect(page.locator("html")).not.toHaveClass(/doc-motion/);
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
