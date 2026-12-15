import { expect, test } from "@playwright/test";

async function goToProgress(page: import("@playwright/test").Page, progress: number) {
  await page.evaluate((value) => {
    const scene = document.querySelector<HTMLElement>(".constellation-scene")!;
    const top = scene.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + (scene.offsetHeight - innerHeight) * value);
  }, progress);
  await expect
    .poll(async () => Number(await page.locator(".constellation-motion").getAttribute("data-progress")))
    .toBeCloseTo(progress, 2);
}

test("one field moves through both formations and reverses with native scroll", { tag: "@webgl" }, async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/constellation/");
  await expect(page.locator(".constellation-page")).toHaveAttribute("data-ready", "true");
  await expect(page.locator(".constellation-page")).toHaveAttribute("data-scene", "opening");

  await goToProgress(page, 0.44);
  await expect(page.locator(".constellation-page")).toHaveAttribute("data-scene", "work");
  await expect(page.locator(".work-copy")).toHaveCSS("opacity", "1");
  await expect(page.locator(".wordy-frame img")).toBeVisible();
  expect(await page.locator(".wordy-frame img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1600);

  await goToProgress(page, 0.9);
  await expect(page.locator(".constellation-page")).toHaveAttribute("data-scene", "writing");
  await expect(page.locator(".network-node")).toHaveCount(5);
  await expect(page.locator(".challenge-reading h3")).toHaveText("Rev / Serial");

  await goToProgress(page, 0.44);
  await expect(page.locator(".constellation-page")).toHaveAttribute("data-scene", "work");
  await goToProgress(page, 0);
  await expect(page.locator(".constellation-page")).toHaveAttribute("data-scene", "opening");
  await expect(page.locator(".opening-copy")).toHaveCSS("opacity", "1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("TCP1P nodes support pointer, focus and tap, and the field sleeps offscreen", { tag: "@webgl" }, async ({ page }) => {
  await page.goto("/constellation/");
  await expect(page.locator(".constellation-page")).toHaveAttribute("data-ready", "true");
  await goToProgress(page, 0.9);

  const wanna = page.getByRole("button", { name: /WannaFlag/ });
  await wanna.focus();
  await expect(page.locator(".challenge-reading h3")).toHaveText("Rev / WannaFlag");
  await expect(wanna).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /Nyann/ }).click();
  await expect(page.locator(".challenge-reading h3")).toHaveText("Rev / Nyann");
  await expect(page.locator(".challenge-reading a")).toHaveAttribute("href", /rev-nyann/);

  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(page.locator(".constellation-motion")).toHaveAttribute("data-running", "false");
  await goToProgress(page, 0.9);
  await expect(page.locator(".constellation-motion")).toHaveAttribute("data-running", "true");
});

test("mobile keeps every node and the selected reading inside separate regions", { tag: "@webgl" }, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/constellation/");
  await expect(page.locator(".constellation-page")).toHaveAttribute("data-ready", "true");
  await goToProgress(page, 0.9);

  const nodes = page.locator(".network-node");
  await expect(nodes).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) {
    const box = await nodes.nth(index).boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(844);
  }
  await page.getByRole("button", { name: /Average Flag Checker/ }).click();
  await expect(page.locator(".challenge-reading h3")).toHaveText("Rev / Average Flag Checker");
  const heading = await page.locator(".writing-copy h2").boundingBox();
  const reading = await page.locator(".challenge-reading").boundingBox();
  expect(reading!.y).toBeGreaterThan(heading!.y + heading!.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("reduced motion and canvas failure expose the complete static edition", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/constellation/");
  await expect(page.locator(".constellation-static")).toBeVisible();
  await expect(page.locator(".constellation-motion")).toBeHidden();
  await expect(page.locator(".static-challenges article")).toHaveCount(5);
  await expect(page.locator(".constellation-page")).toHaveAttribute("data-ready", "false");

  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type === "2d") return null;
      return original.call(this, type, ...args);
    } as typeof original;
  });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  await expect(page.locator(".constellation-static")).toBeVisible();
  await expect(page.locator(".static-challenges article")).toHaveCount(5);
});

test("no JavaScript retains content, imagery and outbound links", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/constellation/");
  await expect(page.locator(".constellation-static")).toBeVisible();
  await expect(page.locator(".constellation-motion")).toBeHidden();
  await expect(page.locator(".static-challenges article")).toHaveCount(5);
  await expect(page.locator(".static-section img")).toHaveCount(2);
  await expect(page.locator(".static-section a").first()).toHaveAttribute("href", "https://github.com/FlaBBB/WordyChain");
  await context.close();
});
