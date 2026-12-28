import { expect, test, type Locator, type Page } from "@playwright/test";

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

type IndexInsets = { top: number; right: number; bottom: number; left: number };

async function settleIndex(index: Locator) {
  await expect.poll(() => index.evaluate((el) =>
    el.getAnimations().every((animation) => animation.playState !== "running"),
  )).toBe(true);
}

// Sample the actual first frame without racing the duration of a tap.
async function openIndex(trigger: Locator, index: Locator) {
  await index.evaluate((menu) => {
    const observer = new MutationObserver(() => {
      if (!menu.classList.contains("is-open")) return;
      observer.disconnect();
      const reveal = menu.getAnimations().find(a => a instanceof CSSTransition && a.transitionProperty === "clip-path");
      if (!reveal) return;
      reveal.currentTime = 0;
      menu.dataset.testOrigin = getComputedStyle(menu).clipPath;
    });
    observer.observe(menu, { attributes: true, attributeFilter: ["class"] });
  });
  await trigger.tap();
  await expect(index).toBeVisible();
  await settleIndex(index);
  const opening = await index.getAttribute("data-test-origin");
  expect(opening).toMatch(/^inset\(/);
  return opening;
}

async function readClosedIndexInsets(index: Locator, opening: string | null): Promise<IndexInsets> {
  const clip = await index.evaluate(el => getComputedStyle(el).clipPath);
  expect(clip).toBe(opening);
  return index.evaluate((_, value) => {
    // Let CSS resolve the inset shorthand, including percentages and calc().
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;visibility:hidden;pointer-events:none";
    probe.style.inset = value.slice(6, -1);
    document.body.append(probe);
    try {
      const style = getComputedStyle(probe);
      return {
        top: parseFloat(style.top), right: parseFloat(style.right),
        bottom: parseFloat(style.bottom), left: parseFloat(style.left),
      };
    } finally {
      probe.remove();
    }
  }, clip);
}

function expectIndexInsets(actual: IndexInsets, expected: IndexInsets, label: string) {
  for (const side of ["top", "right", "bottom", "left"] as const) {
    expect(Math.abs(actual[side] - expected[side]), `${label} ${side} inset`).toBeLessThanOrEqual(1.5);
  }
}

const ARTICLE_INDEX_ROUTES = [
  "/writing/tcp1p-international-2024/",
  "/writing/cyber-jawara-internationals-2024/",
];

for (const path of ARTICLE_INDEX_ROUTES) {
  test(`article Site Index opens from its upper-right trigger on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const trigger = page.locator(".m-article-index");
    const index = page.locator("#m-index");
    await expect(trigger).toBeVisible();
    await expect(index).toBeHidden();
    await expect(page.locator('[role="dialog"]:visible')).toHaveCount(0);
    await expect(page.locator("#m-index .m-motion-choice")).toHaveCount(0);
    const triggerBox = (await trigger.boundingBox())!;

    const opening = await openIndex(trigger, index);
    await expect(page.locator('[role="dialog"]:visible')).toHaveCount(1);
    const frame = (await index.boundingBox())!;

    await page.locator("[data-m-index-close]").tap();
    await expect(index).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(page.locator('[role="dialog"]:visible')).toHaveCount(0);
    await expect(page.locator("#m-index .m-motion-choice")).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe(path);
    await settleIndex(index);

    const insets = await readClosedIndexInsets(index, opening);
    const expected = {
      top: triggerBox.y - frame.y,
      right: frame.x + frame.width - (triggerBox.x + triggerBox.width),
      bottom: frame.y + frame.height - (triggerBox.y + triggerBox.height),
      left: triggerBox.x - frame.x,
    };
    expect(triggerBox.x + triggerBox.width / 2).toBeGreaterThan(frame.x + frame.width / 2);
    expect(triggerBox.y + triggerBox.height / 2).toBeLessThan(frame.y + frame.height / 2);
    expectIndexInsets(insets, expected, path);
  });
}

test("mobile rail still opens the Site Index from its centered handle", async ({ page }) => {
  await page.goto("/work/");
  const rail = page.locator(".m-rail");
  const index = page.locator("#m-index");
  await expect(rail).toBeVisible();
  const opening = await openIndex(rail, index);
  await expect(page.locator('[role="dialog"]:visible')).toHaveCount(1);
  const frame = (await index.boundingBox())!;
  await page.locator("[data-m-index-close]").tap();
  await expect(index).toBeHidden();
  await expect(rail).toBeFocused();
  await settleIndex(index);

  const insets = await readClosedIndexInsets(index, opening);
  expectIndexInsets(insets, {
    top: frame.height / 2 - 54,
    right: 0,
    bottom: frame.height / 2 - 54,
    left: frame.width - 36,
  }, "rail");
  expect(Math.abs(insets.top - insets.bottom), "rail vertical center").toBeLessThanOrEqual(1.5);
});

test("the Index fades into its opener before the last frame disappears", async ({ page }) => {
  await page.goto(ARTICLE_INDEX_ROUTES[0]!);
  const index = page.locator("#m-index");
  await openIndex(page.locator(".m-article-index"), index);
  const frames = await index.evaluate(menu => {
    menu.querySelector<HTMLElement>("[data-m-index-close]")!.click();
    const transitions = menu.getAnimations();
    const clip = transitions.find(a => a instanceof CSSTransition && a.transitionProperty === "clip-path")!;
    const duration = clip.effect!.getComputedTiming().endTime as number;
    return [0, .75, .99].map(fraction => {
      for (const animation of transitions) animation.currentTime = duration * fraction;
      return Number(getComputedStyle(menu).opacity);
    });
  });
  expect(frames[0]).toBe(1);
  expect(frames[1]).toBeGreaterThan(0);
  expect(frames[1]).toBeLessThan(1);
  expect(frames[2]).toBeLessThan(.05);
  await expect(index).toBeHidden();
  await expect(page.locator(".m-article-index")).toBeFocused();
});

test("a landscape phone can reach every Index destination without scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto("/work/");
  await openIndex(page.locator(".m-rail"), page.locator("#m-index"));
  const rows = page.locator("#m-index .m-idx");
  await expect(rows).toHaveCount(6);
  for (const row of await rows.all()) await expect(row).toBeInViewport({ ratio: 1 });
  await rows.last().tap();
  await expect(page).toHaveURL(/\/outside\/$/);
});

test("the small phone player leaves room for Chapters and the track title", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(ARTICLE_INDEX_ROUTES[1]!);
  const mini = page.locator("[data-dock-expand]");
  const arrow = page.locator(".m-contents svg");
  await expect(mini).toBeVisible();
  await expect(arrow).toBeVisible();
  const box = (await arrow.boundingBox())!;
  expect(box.x + box.width).toBeLessThan((await mini.boundingBox())!.x);
  await page.goto("/work/");
  await mini.tap();
  await expect(page.locator("[data-dock-full]")).toBeVisible();
  expect((await page.locator("[data-dock-title]").boundingBox())!.width).toBeGreaterThan(100);
  const controls = page.locator(".dock-controls button");
  await expect(controls).toHaveCount(3);
  for (const button of await controls.all()) {
    // Firefox rounds fractional viewport coordinates in boundingBox().
    await expect(button).toHaveCSS("width", "44px");
    await expect(button).toHaveCSS("height", "44px");
  }
});
