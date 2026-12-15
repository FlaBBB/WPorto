import { expect, test, type Locator, type Page } from "@playwright/test";

/**
 * Page motion after the split into routes: the opening is its own page, and the
 * reveal system only runs over content lists (the Writing index and a writeup's
 * contents). These tests hold the contract that survives the split — targets
 * settle however the visitor arrives, reduced motion and no-JS leave a complete
 * static document, and nothing stays mid-reveal when the preference changes.
 */

type MotionState = { opacity: number; x: number; y: number };

const motionState = (locator: Locator) =>
  locator.evaluate((element): MotionState => {
    const style = getComputedStyle(element);
    const matrix =
      style.transform === "none" ? null : new DOMMatrix(style.transform);
    return {
      opacity: Number(style.opacity),
      x: matrix?.m41 ?? 0,
      y: matrix?.m42 ?? 0,
    };
  });

/** Targets that entered or passed the reveal zone must be settled. */
const unsettled = (page: Page) =>
  page.locator("[data-reveal]").evaluateAll((elements) =>
    elements
      .filter((element) => {
        if (element.getBoundingClientRect().top >= window.innerHeight * 0.9) return false;
        const style = getComputedStyle(element);
        const matrix =
          style.transform === "none" ? null : new DOMMatrix(style.transform);
        return Number(style.opacity) < 0.98 || Math.abs(matrix?.m42 ?? 0) > 0.5;
      })
      .map((element) => (element.textContent ?? "").trim().slice(0, 40)),
  );

/**
 * Drive the scroll through rendered frames and let each position settle, so a
 * slower engine cannot skip a target between timed scroll steps.
 */
const sweep = (page: Page) =>
  page.evaluate(async () => {
    const root = document.documentElement;
    root.style.scrollBehavior = "auto";
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    const settled = (element: HTMLElement) => {
      const matrix = new DOMMatrix(getComputedStyle(element).transform);
      return (
        Number(getComputedStyle(element).opacity) >= 0.98 &&
        Math.abs(matrix.m42) < 0.5
      );
    };
    const frame = () => {
      const { promise, resolve } = Promise.withResolvers<void>();
      requestAnimationFrame(() => resolve());
      return promise;
    };
    const step = Math.round(window.innerHeight * 0.7);
    for (let y = 0; y <= root.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await frame();
      for (let attempt = 0; attempt < 120; attempt += 1) {
        await frame();
        const visible = targets.filter((target) => {
          const rect = target.getBoundingClientRect();
          return rect.top < window.innerHeight * 0.9 && rect.bottom > 0;
        });
        if (visible.every(settled)) break;
      }
    }
    window.scrollTo(0, root.scrollHeight);
    await frame();
  });

test("reveals every writing target without leaving one stuck", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/writing/");
  const count = await page.locator("[data-reveal]").count();
  expect(count).toBeGreaterThan(0);
  await sweep(page);
  await expect
    .poll(async () => unsettled(page), { timeout: 10_000 })
    .toEqual([]);
});

test("settles targets already passed by a jump down the page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/writing/");
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect
    .poll(async () => unsettled(page), { timeout: 10_000 })
    .toEqual([]);
});

test("reveals promptly after a single instant scroll jump", async ({ page }) => {
  // A short viewport keeps the contents list below the fold at load.
  await page.setViewportSize({ width: 1440, height: 500 });
  await page.goto("/writing/");
  const elapsed = await page.evaluate(async () => {
    const root = document.documentElement;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    await new Promise((resolve) => window.setTimeout(resolve, 400));
    const targets = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    ).filter((target) => target.getBoundingClientRect().top >= window.innerHeight);
    if (!targets.length) return -2;
    const start = performance.now();
    window.scrollTo(0, root.scrollHeight);
    for (;;) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const done = targets.every((target) => {
        const matrix = new DOMMatrix(getComputedStyle(target).transform);
        return (
          Number(getComputedStyle(target).opacity) >= 0.98 &&
          Math.abs(matrix.m42) < 0.5
        );
      });
      if (done) return performance.now() - start;
      if (performance.now() - start > 4000) return -1;
    }
  });
  // -2 would mean the page had nothing below the fold to reveal.
  expect(elapsed).toBeGreaterThanOrEqual(0);
  expect(elapsed).toBeLessThan(2500);
});

test("shows a static complete page under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/about/");
  await expect(page.locator("html")).not.toHaveClass(/\bmotion\b/);
  expect(await unsettled(page)).toEqual([]);
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator(".contact-paths a")).toHaveCount(3);
});

test("handles a reduced-motion change after load in both directions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/writing/");
  await expect(page.locator("html")).toHaveClass(/\bmotion\b/);
  await expect.poll(async () => unsettled(page)).toEqual([]);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).not.toHaveClass(/\bmotion\b/);
  await expect.poll(async () => unsettled(page)).toEqual([]);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator("html")).toHaveClass(/\bmotion\b/);
  await expect.poll(async () => unsettled(page)).toEqual([]);
});

test("clears the contact-link nudge when reduced motion is requested", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/about/");
  await expect.poll(async () => unsettled(page), { timeout: 15_000 }).toEqual([]);

  const arrow = page.locator(".contact-paths a .contact-arrow").first();
  await page.locator(".contact-paths a").first().hover();
  await expect
    .poll(async () => Math.abs((await motionState(arrow)).x ?? 0))
    .toBeGreaterThan(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator("html")).not.toHaveClass(/\bmotion\b/);
  await expect(arrow).toHaveCSS("transform", "none");
  await expect.poll(async () => unsettled(page)).toEqual([]);
});

test.describe("page motion without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("keeps every reveal target visible and unshifted", async ({ page }) => {
    await page.goto("/writing/");
    await expect(page.locator("html")).not.toHaveClass(/\bmotion\b/);
    const targets = page.locator("[data-reveal]");
    const count = await targets.count();
    expect(count).toBeGreaterThan(0);
    for (let index = 0; index < count; index += 1) {
      await expect(targets.nth(index)).toHaveCSS("opacity", "1");
      await expect(targets.nth(index)).toHaveCSS("transform", "none");
    }
  });
});

test("drops the motion hold when the animation module never loads", async ({
  page,
}) => {
  await page.route(/Portfolio\.astro_astro_type_script/, (route) => route.abort());
  await page.goto("/writing/");
  // The essential invariant: if the module never runs, the pre-paint hold must
  // not survive and every target must be readable.
  await expect
    .poll(async () => unsettled(page), { timeout: 6000 })
    .toEqual([]);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("[data-reveal]").first()).toHaveCSS("opacity", "1");

  // The sculpture owns its own scene and canvas, so it must still be drawn even
  // though the page-reveal module (which owns `html.motion`) was aborted.
  await page.goto("/");
  await page.waitForTimeout(2600);
  await expect(page.locator(".sculpture-canvas").first()).toBeVisible();
});
