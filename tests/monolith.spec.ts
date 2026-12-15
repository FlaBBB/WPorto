import { expect, test } from "@playwright/test";

const prototypeUrl = "/monolith/";

async function scrollSceneTo(page: import("@playwright/test").Page, progress: number) {
  await page.evaluate((value) => {
    const scene = document.querySelector<HTMLElement>(".monolith-scene");
    if (!scene) throw new Error("Monolith scene missing");
    const distance = scene.offsetHeight - window.innerHeight;
    window.scrollTo({ top: scene.offsetTop + distance * value, behavior: "instant" });
  }, progress);
}

test.describe("Monolith prototype", { tag: "@webgl" }, () => {
  test("native scroll is reversible and the protocol trace completes", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "The spatial renderer contract is exercised in Chromium");
    await page.goto(prototypeUrl);
    const root = page.locator(".monolith-page");
    // Cold software-WebGL shader compilation can exceed Playwright's 5s default.
    await expect(root).toHaveAttribute("data-renderer", "ready", { timeout: 20_000 });

    await scrollSceneTo(page, 0.64);
    await expect(root).toHaveAttribute("data-progress", "0.640");
    const labels = page.locator(".package-label");
    await expect(labels).toHaveCount(3);
    for (const label of await labels.all()) {
      const box = await label.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    }

    const trace = page.locator(".chamber-footer button");
    await expect(trace).toHaveAccessibleName(/Trace the protocol/);
    await trace.evaluate((button) => {
      const root = button.closest(".monolith-page") as HTMLElement;
      const note = document.querySelector("#signal-note") as HTMLElement;
      const record = () => {
        if (button instanceof HTMLButtonElement && button.disabled) root.dataset.traceDisabled = "true";
        if (button.textContent?.includes("Boundary crossed")) root.dataset.traceReceived = "true";
        if (note.textContent?.includes("not live network traffic")) root.dataset.traceAnnounced = "true";
      };
      const observer = new MutationObserver(record);
      observer.observe(button.parentElement!, { attributes: true, childList: true, characterData: true, subtree: true });
      record();
    });
    await trace.click();
    await expect(root).toHaveAttribute("data-trace-disabled", "true");
    await expect(root).toHaveAttribute("data-trace-received", "true");
    await expect(root).toHaveAttribute("data-trace-announced", "true");

    await scrollSceneTo(page, 0);
    await expect(root).toHaveAttribute("data-progress", "0.000");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("reduced motion is a complete static edition", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(prototypeUrl);
    await expect(page.locator(".monolith-page")).toHaveAttribute("data-renderer", "static");
    await expect(page.locator(".world-canvas")).toBeHidden();
    await expect(page.locator(".package-label")).toHaveCount(3);
    await expect(page.getByRole("button", { name: "Trace the protocol" })).toBeHidden();
    await expect(page.getByRole("link", { name: "Inspect source" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "I like systems that explain themselves." })).toBeVisible();

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await expect(page.locator(".monolith-page")).toHaveAttribute("data-renderer", "ready", { timeout: 20_000 });
    await expect(page.locator(".world-canvas")).toBeVisible();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(page.locator(".monolith-page")).toHaveAttribute("data-renderer", "static");
    await expect(page.locator(".world-canvas")).toBeHidden();
  });

  test("no WebGL and no JavaScript retain the source and Profile", async ({ page, browser, browserName }) => {
    test.skip(browserName !== "chromium", "Renderer failure is injected only in Chromium");
    await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
        configurable: true,
        writable: true,
        value: function (type: string, ...args: unknown[]) {
          if (["webgl", "webgl2", "experimental-webgl"].includes(type)) return null;
          return Reflect.apply(getContext, this, [type, ...args]);
        },
      });
    });
    await page.goto(prototypeUrl);
    await expect(page.locator(".monolith-page")).toHaveAttribute("data-renderer", "fallback");
    await expect(page.getByRole("link", { name: "Inspect source" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "I like systems that explain themselves." })).toBeVisible();

    const noScript = await browser.newPage({ javaScriptEnabled: false });
    await noScript.goto(prototypeUrl);
    await expect(noScript.locator(".monolith-page")).toHaveClass(/is-static/);
    await expect(noScript.getByRole("link", { name: "Inspect source" })).toBeVisible();
    await expect(noScript.getByRole("button", { name: "Trace the protocol" })).toBeHidden();
    await expect(noScript.getByRole("heading", { name: "I like systems that explain themselves." })).toBeVisible();
    await noScript.close();
  });
});
