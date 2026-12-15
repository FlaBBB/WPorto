import { expect, test, type Page } from "@playwright/test";

/**
 * The loading screen stands in for the opening until the sculpture can draw it.
 * These tests hold the two things a visitor relies on: the handover happens
 * without moving the mark, and the screen never becomes a gate in front of the
 * page.
 */

const delaySculpture = (page: Page, ms: number) =>
  page.route(/FlabSculpture\./, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await route.continue();
  });

/**
 * The screen's own exit is a 4.5s wall-clock fallback, so on a slow engine the
 * window in which it can be measured is not guaranteed. The clock is frozen before
 * navigation, the way the Work fixtures in `portfolio.spec.ts` freeze it: the
 * screen then holds its pose while it is measured, and the handover is observed
 * after the clock is handed back. Measurements go through `page.evaluate` rather
 * than locators, because a paused clock freezes the frames locator polling waits on.
 */
test("hands the opening over to the sculpture without moving the mark", async ({
  page,
}) => {
  await delaySculpture(page, 1500);
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1_000);
  await page.goto("/", { waitUntil: "commit" });

  await expect
    .poll(
      () =>
        page.evaluate(() =>
          Boolean(
            document.getElementById("loading-screen") &&
              document.querySelector(".loading-mark svg") &&
              document.querySelector(".flab-mark svg"),
          ),
        ),
      { timeout: 20_000, message: "the document parsed with the screen in place" },
    )
    .toBe(true);

  const screen = await page.evaluate(() => {
    const element = document.getElementById("loading-screen")!;
    const box = (selector: string) =>
      document.querySelector(selector)!.getBoundingClientRect().toJSON();
    return {
      state: element.dataset.state,
      pointerEvents: getComputedStyle(element).pointerEvents,
      // The mark is assembled from the shared star vocabulary rather than being
      // the plain filled SVG it replaces.
      stars: document.querySelectorAll(".loading-star").length,
      outline: document.querySelectorAll(".loading-outline").length,
      loading: box(".loading-mark svg"),
      hero: box(".flab-mark svg"),
    };
  });

  expect(screen.state).toBe("loading");
  // It is a picture of the opening, not a gate: the page underneath keeps the
  // pointer while the screen is up.
  expect(screen.pointerEvents).toBe("none");
  expect(screen.stars).toBeGreaterThan(100);
  expect(screen.outline).toBe(1);

  // The screen draws the mark at the size and place the sculpture will draw it,
  // so the handover cannot jump the opening's geometry. Both are centred in the
  // same box, so their centres have to agree rather than their tops: the two
  // marks can differ in height by a fraction of a pixel without moving.
  expect(Math.abs(screen.loading.width - screen.hero.width)).toBeLessThan(1);
  const loadingCentre = screen.loading.y + screen.loading.height / 2;
  const heroCentre = screen.hero.y + screen.hero.height / 2;
  expect(Math.abs(loadingCentre - heroCentre)).toBeLessThan(1);

  // Handing the clock back lets the delayed sculpture report its first frame and
  // the screen finish its exit.
  await page.clock.resume();
  await expect(page.locator("#loading-screen")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator(".sculpture-canvas")).toBeVisible();
});

test("walks into the opening's night, not a flash of paper", async ({ page }) => {
  // The sculpture is the only thing that darkens the page once it is running, so
  // hold it back and measure the frame before it boots: both the cover and the
  // ground behind it must already be the opening's dark.
  await delaySculpture(page, 1500);
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 1_000);
  await page.goto("/", { waitUntil: "commit" });

  await expect
    .poll(
      () =>
        page.evaluate(() =>
          Boolean(document.getElementById("loading-screen")),
        ),
      { timeout: 20_000, message: "the document parsed with the screen in place" },
    )
    .toBe(true);

  const paint = await page.evaluate(() => {
    const numbers = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number);
    const rgb = (value: string) => {
      const channels = numbers(value);
      // `color(srgb …)` carries 0–1 channels; `rgb(…)` carries 0–255.
      return value.startsWith("color(")
        ? channels.slice(0, 3)
        : channels.slice(0, 3).map((channel) => channel / 255);
    };
    const alpha = (value: string) => numbers(value)[3] ?? 1;
    const luminance = (value: string) => {
      const [red, green, blue] = rgb(value);
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };

    const screen = getComputedStyle(document.getElementById("loading-screen")!);
    const ground = getComputedStyle(document.documentElement).backgroundColor;
    return {
      coverAlpha: alpha(screen.backgroundColor),
      coverLuma: luminance(screen.backgroundColor),
      groundLuma: luminance(ground),
    };
  });

  // The screen owns its ground: the rule that clears the sections below the held
  // opening must not knock the cover's background out and let the paper show
  // through, and the opening must not wait for the sculpture to darken it.
  expect(paint.coverAlpha).toBeGreaterThan(0.9);
  expect(paint.coverLuma).toBeLessThan(0.2);
  expect(paint.groundLuma).toBeLessThan(0.3);

  await page.clock.resume();
});

test("is skipped where it would be a prologue rather than the opening", async ({
  page,
}) => {
  // Reduced motion replaces the whole experience, not just its animation.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#loading-screen")).toHaveCount(0);
  await expect(page.locator(".flab-mark svg")).toBeVisible();

  // A document page has no opening to stage, so it never shows the screen.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/about/");
  await expect(page.locator("#loading-screen")).toHaveCount(0);
  await expect(page.locator(".d-display")).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("shows the static mark and no screen", async ({ page }) => {
    await page.goto("/");
    // The screen ships in the document but is hidden without a script to run it,
    // so the static mark is what the visitor gets.
    await expect(page.locator("#loading-screen")).toBeHidden();
    await expect(page.locator(".flab-mark svg")).toBeVisible();
  });
});
