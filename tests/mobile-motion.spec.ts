import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("the garden changes ink by tap, horizontal pull or keyboard without moving the links", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const plate = page.getByRole("button", { name: "Change ink" });
  await expect(plate).toHaveCSS("touch-action", /pan-y/);
  const work = page.locator(".m-opener .m-cta");
  const start = await work.boundingBox();
  await plate.tap();
  await expect(plate).toHaveAttribute("aria-pressed", "true");
  const box = (await plate.boundingBox())!;
  await page.mouse.move(box.x + box.width * .2, box.y + 60);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .7, box.y + 60, { steps: 5 });
  await expect(page.locator(".m-home-plate")).toHaveAttribute("data-pulling", "");
  await page.mouse.up();
  await expect(plate).toHaveAttribute("aria-pressed", "false");
  await plate.press("Enter");
  await expect(plate).toHaveAttribute("aria-pressed", "true");
  expect(await work.boundingBox()).toEqual(start);
  // WebKit here subtracts the non-overlay scrollbar from the media query.
  const gutter = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
  await page.setViewportSize({ width: 701 + gutter, height: 844 });
  expect(await page.evaluate(() => matchMedia("(min-width: 701px)").matches)).toBe(true);
  await expect(plate).toBeHidden();
  await expect(page.locator("#x2-bar")).toBeVisible();
});

test("a project demo below the fold stays visible through expansion", async ({ page }) => {
  await page.goto("/work/");
  const discord = page.locator(".m-project").nth(2);
  await discord.locator("summary").tap();
  await expect(discord.locator(".m-demo")).toBeInViewport({ ratio: 1 });
  await discord.locator("summary").tap();
  await expect(discord.locator(".m-demo")).toBeHidden();
  await expect(discord.locator(".m-project-source")).toBeVisible();
});

test("fast filter changes retain the last choice and its real rows", async ({ page }) => {
  await page.goto("/challenges/");
  for (const key of ["Pwn", "All", "Chain", "Reverse"]) {
    await page.locator(`[data-m-filter="${key}"]`).tap();
  }
  await expect(page.locator(".m-filters [aria-pressed='true']")).toHaveText("Reverse");
  await expect(page.locator("[data-m-challenge]:visible")).toHaveCount(16);
  await expect(page.locator("[data-m-challenge]:visible:not([data-cat='Reverse'])")).toHaveCount(0);
});

test("reduced motion keeps the ink switch, Index and room switcher usable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const ink = page.getByRole("button", { name: "Change ink" });
  await ink.tap();
  await expect(ink).toHaveAttribute("aria-pressed", "true");
  await page.locator(".m-rail").tap();
  await expect(page.locator("#m-index")).toBeVisible();
  const moving = () => page.evaluate(() => document.getAnimations().filter((animation) => {
    const el = (animation.effect as KeyframeEffect).target;
    return el?.closest(".m-page, #m-index, #m-curtain, #m-book-view") && animation.playState === "running";
  }).length);
  expect(await moving()).toBe(0);
  await page.locator("[data-m-index-item='outside']").tap();
  await page.waitForURL("**/outside/");
  const mobile = page.locator("[data-m-outside]");
  const dock = mobile.locator("[data-m-room-open]");
  const curtain = mobile.locator("dialog#m-curtain");
  await dock.tap();
  await expect(curtain).toBeVisible();
  expect(await moving()).toBe(0);
  await mobile.locator("[data-m-room='2']").tap();
  await expect(curtain).toBeHidden();
  await expect(mobile.locator("[data-m-collection='2']")).toBeVisible();
  expect(await moving()).toBe(0);
});

test("a collection switch owns the curtain until the reveal finishes or desktop takes over", async ({ page }) => {
  await page.goto("/outside/");
  const dock = page.locator("[data-m-room-open]");
  const curtain = page.locator("#m-curtain");
  await dock.tap();
  // Two activations in the same frame must not start competing reveals.
  const picking = await curtain.evaluate((el) => {
    const bands = el.querySelectorAll<HTMLButtonElement>("[data-m-room]");
    bands[1]!.click();
    bands[2]!.click();
    return el.matches("[open][data-picking]") && el.getAnimations().some(a => a.playState === "running");
  });
  expect(picking).toBe(true);
  await expect(curtain).toBeHidden();
  await expect(dock).toBeFocused();
  await expect(dock).toContainText("Books & Manga");
  await expect(page.locator("[data-m-collection]:visible")).toHaveCount(1);

  await dock.tap();
  await curtain.evaluate((el) => {
    el.querySelector<HTMLButtonElement>('[data-m-room="2"]')!.click();
    for (const animation of el.getAnimations()) animation.pause();
  });
  await page.setViewportSize({ width: 900, height: 800 });
  await expect(page.locator("dialog:modal")).toHaveCount(0);
  await expect(dock).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(dock).toContainText("Games");
  await dock.tap();
  await expect(curtain).toBeVisible();
  await expect(curtain).not.toHaveAttribute("data-picking", "");
  await page.keyboard.press("Escape");
  await expect(curtain).toBeHidden();
});

// Read the leaving document before it unloads. A locator lookup after the
// navigation starts would wait for the new document instead.
async function recordDeparture(page: Page) {
  await page.evaluate(() => {
    window.addEventListener("pagehide", () => {
      const el = document.querySelector<HTMLElement>(".pc-cover")!;
      sessionStorage.setItem("test-departure", JSON.stringify({
        state: el.dataset.state, label: el.getAttribute("data-index-label"),
        clip: getComputedStyle(el).clipPath, center: parseFloat(el.style.getPropertyValue("--oy")),
      }));
    }, { once: true });
  });
}

test("mobile index splits from the selected row and clears after reveal", async ({ page }) => {
  await page.addInitScript(() => {
    if (location.pathname !== "/challenges/") return;
    const samples: string[] = [];
    Object.assign(window, { __indexCover: samples });
    const observer = new MutationObserver(() => {
      const el = document.querySelector<HTMLElement>(".pc-cover");
      if (!el) return;
      const label = el.dataset.indexLabel;
      if (label) {
        const sample = [el.dataset.state, label, getComputedStyle(el).clipPath, el.hasAttribute("data-animate")].join("/");
        if (samples.at(-1) !== sample) samples.push(sample);
      } else if (samples.length) {
        samples.push("cleared");
        observer.disconnect();
      }
    });
    observer.observe(document, { subtree: true, attributes: true, attributeFilter: ["data-state", "data-index-label"] });
  });
  await page.goto("/");
  await recordDeparture(page);
  await page.locator(".m-rail").tap();
  const row = page.locator('#m-index [data-m-index-item="challenges"]');
  await expect(row).toBeVisible();
  const bounds = (await row.boundingBox())!;
  await row.tap({ position: { x: 12, y: 10 } });
  await page.waitForURL("**/challenges/");
  const exit = await page.evaluate(() => JSON.parse(sessionStorage.getItem("test-departure")!));
  expect(exit).toMatchObject({ state: "covered", label: "Challenges", clip: "none" });
  expect(exit.center).toBeCloseTo(100 * (bounds.y + bounds.height / 2) / page.viewportSize()!.height, 1);
  const cover = page.locator(".pc-cover");
  await expect(cover).toHaveAttribute("data-state", "idle");
  await expect(page.locator(".pc-cover:is([data-index-label],[data-animate])")).toHaveCount(0);
  await expect(cover).toHaveCSS("pointer-events", "none");
  await expect(page.locator("#m-index")).toBeHidden();
  const samples = await page.evaluate(() => (window as Window & { __indexCover?: string[] }).__indexCover);
  expect(samples).toEqual(["covered/Challenges/none/false", "idle/Challenges/none/true", "cleared"]);
});

test("mobile index dismisses current page, uses the default iris elsewhere and skips motion when reduced", async ({ page }) => {
  await page.goto("/challenges/");
  const cover = page.locator(".pc-cover");
  await page.locator(".m-rail").tap();
  const index = page.locator("#m-index");
  await index.locator('[data-m-index-item="challenges"]').tap();
  await expect(index).toBeHidden();
  await expect(page).toHaveURL("/challenges/");
  await expect(cover).toHaveAttribute("data-state", "idle");
  await expect(page.locator(".pc-cover[data-index-label]")).toHaveCount(0);
  await recordDeparture(page);
  await page.locator(".m-brand").tap();
  await page.waitForURL("/");
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("test-departure")!))).toMatchObject({
    state: "covered", label: null, clip: expect.stringMatching(/^circle\(/),
  });
  await expect(cover).toHaveAttribute("data-state", "idle");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".m-rail").tap();
  await page.locator('[data-m-index-item="outside"]').tap();
  await page.waitForURL("**/outside/");
  await expect(cover).toHaveAttribute("data-state", "idle");
  await expect(page.locator(".pc-cover[data-index-label]")).toHaveCount(0);
});
