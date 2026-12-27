import { expect, test, type Page } from "@playwright/test";

type Stage = {
  state: string;
  label: string | null;
  variant: string | null;
  animate: boolean;
  homeLanding: boolean;
  titleLanding: boolean;
  clip: string;
};

async function recordCover(page: Page, path: string) {
  await page.addInitScript((expected: string) => {
    if (location.pathname !== expected) return;
    const stages: Stage[] = [];
    Object.assign(window, { __coverStages: stages });
    const observer = new MutationObserver(() => {
      const el = document.querySelector<HTMLElement>(".pc-cover");
      if (!el) return;
      const next: Stage = {
        state: el.dataset.state ?? "",
        label: el.getAttribute("data-index-label"),
        variant: el.getAttribute("data-index-variant"),
        animate: el.hasAttribute("data-animate"),
        homeLanding: el.hasAttribute("data-home-landing"),
        titleLanding: document.querySelector(".m-page .m-h1[data-title-landing]") !== null,
        clip: getComputedStyle(el).clipPath,
      };
      if (JSON.stringify(next) !== JSON.stringify(stages.at(-1))) stages.push(next);
    });
    observer.observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: [
        "data-state",
        "data-index-label",
        "data-index-variant",
        "data-animate",
        "data-home-landing",
        "data-title-landing",
      ],
    });
  }, path);
}

async function readStages(page: Page): Promise<Stage[]> {
  return page.evaluate(() => {
    const value: unknown = Object.getOwnPropertyDescriptor(window, "__coverStages")?.value;
    return Array.isArray(value) ? value : [];
  });
}

async function recordDeparture(page: Page) {
  await page.evaluate(() => {
    window.addEventListener("pagehide", () => {
      const el = document.querySelector<HTMLElement>(".pc-cover")!;
      sessionStorage.setItem("test-cover-departure", JSON.stringify({
        state: el.dataset.state,
        label: el.getAttribute("data-index-label"),
        variant: el.getAttribute("data-index-variant"),
        clip: getComputedStyle(el).clipPath,
      }));
    }, { once: true });
  });
}

async function settleIndex(page: Page) {
  const index = page.locator("#m-index");
  await expect(index).toHaveClass(/is-open/);
  await page.evaluate(() => {
    const { promise, resolve } = Promise.withResolvers<void>();
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    return promise;
  });
  await expect.poll(() => page.evaluate(() => {
    const menu = document.querySelector("#m-index");
    if (!menu) return 1;
    return document.getAnimations().filter((animation) => {
      const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
      return animation.playState === "running" && target instanceof Element && (target === menu || menu.contains(target));
    }).length;
  })).toBe(0);
}

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

for (const variant of Array.from({ length: 13 }, (_, index) => index + 1)) {
  test(`mobile Site Index motion=${variant} paints and clears data-index-variant="${variant}"`, async ({ page }) => {
    await recordCover(page, "/challenges/");
    await page.goto(`/work/?motion=${variant}`);
    await page.locator(".m-rail").tap();
    await expect(page.locator("#m-index .m-motion-choice")).toHaveValue(String(variant));
    await page.locator('#m-index [data-m-index-item="challenges"]').tap();
    await page.waitForURL("**/challenges/");

    const cover = page.locator(".pc-cover");
    await expect(cover).toHaveAttribute("data-state", "idle");
    await expect(page.locator(".pc-cover:is([data-index-label],[data-index-variant],[data-animate])")).toHaveCount(0);
    await expect(page.locator('[data-m-page="challenges"]')).toBeVisible();
    await expect(page.locator("#m-index")).toBeHidden();
    await expect(cover).toHaveCSS("pointer-events", "none");
    await page.locator('[data-m-filter="Pwn"]').tap();
    await expect(page.locator('[data-m-filter="Pwn"]')).toHaveAttribute("aria-pressed", "true");

    const stages = await readStages(page);
    expect(stages[0]).toMatchObject({ state: "covered", label: "Challenges", variant: String(variant) });
    expect(stages[0].clip).not.toMatch(/circle\(/);
    expect(stages.filter(s => s.label === "Challenges").every(s => s.variant === String(variant))).toBe(true);
    expect(stages.filter(s => s.variant).every(s => !s.clip.includes("circle("))).toBe(true);
    expect(stages.some(s => s.state === "idle" && s.animate && s.label === "Challenges" && s.variant === String(variant))).toBe(true);
    expect(stages.at(-1)).toMatchObject({ state: "idle", label: null, variant: null, animate: false });
  });
}

test("mobile Site Index defaults to Title lift with a Home plate landing", async ({ page }) => {
  await recordCover(page, "/");
  await page.goto("/work/");
  expect(new URL(page.url()).search).toBe("");
  await page.locator(".m-rail").tap();
  await settleIndex(page);
  await expect(page.locator("#m-index select, #m-index .m-motion-choice")).toHaveCount(0);
  await recordDeparture(page);
  await page.locator('#m-index [data-m-index-item="home"]').tap();
  await page.waitForURL("/");

  const cover = page.locator(".pc-cover");
  await expect(cover).toHaveAttribute("data-state", "idle");
  await expect(page.locator(".pc-cover:is([data-index-label],[data-index-variant],[data-home-landing],[data-animate])")).toHaveCount(0);
  await expect(page.locator("#m-index")).toBeHidden();
  const departure = await page.evaluate(() => JSON.parse(sessionStorage.getItem("test-cover-departure")!));
  expect(departure).toMatchObject({ state: "covered", label: "Home", variant: "11" });
  expect(departure.clip).not.toMatch(/circle\(/);

  const homeStages = await readStages(page);
  expect(homeStages[0]).toMatchObject({ state: "covered", label: "Home", variant: "11" });
  expect(homeStages[0].clip).not.toMatch(/circle\(/);
  expect(homeStages.some(s => s.state === "idle" && s.animate && s.label === "Home" && s.variant === "11" && s.homeLanding)).toBe(true);
  expect(homeStages.every(s => !s.titleLanding)).toBe(true);
  expect(homeStages.at(-1)).toMatchObject({ state: "idle", label: null, variant: null, animate: false, homeLanding: false });

  await expect(page.locator(".m-home-plate")).toBeVisible();
  const ink = page.getByRole("button", { name: "Change ink" });
  await expect(ink).toBeVisible();
  await ink.tap();
  await expect(ink).toHaveAttribute("aria-pressed", "true");
  await ink.tap();
  await expect(ink).toHaveAttribute("aria-pressed", "false");

  await recordCover(page, "/challenges/");
  await page.locator(".m-rail").tap();
  await settleIndex(page);
  await expect(page.locator("#m-index select, #m-index .m-motion-choice")).toHaveCount(0);
  await page.locator('#m-index [data-m-index-item="challenges"]').tap();
  await page.waitForURL("**/challenges/");
  await expect(cover).toHaveAttribute("data-state", "idle");
  await expect(page.locator(".pc-cover:is([data-index-label],[data-index-variant],[data-home-landing],[data-animate])")).toHaveCount(0);
  await expect(page.locator(".m-page .m-h1")).toBeVisible();
  const challengeStages = await readStages(page);
  expect(challengeStages[0]).toMatchObject({ state: "covered", label: "Challenges", variant: "11" });
  expect(challengeStages[0].clip).not.toMatch(/circle\(/);
  expect(challengeStages.some(s => s.state === "idle" && s.animate && s.label === "Challenges" && s.variant === "11" && s.titleLanding)).toBe(true);
  expect(challengeStages.every(s => !s.homeLanding)).toBe(true);
  expect(challengeStages.at(-1)).toMatchObject({ state: "idle", label: null, variant: null, animate: false, homeLanding: false });
});

test("a cancelled Site Index tap cannot enable preview on a later visit", async ({ page }) => {
  await page.goto("/work/?motion=7");
  await page.locator(".m-rail").tap();
  await settleIndex(page);
  await expect(page.locator("#m-index .m-motion-choice")).toHaveValue("7");
  const writing = page.locator('#m-index [data-m-index-item="writing"]');
  await writing.evaluate(link => link.addEventListener("click", event => event.preventDefault(), { once: true }));
  await writing.tap();
  await expect(page).toHaveURL(/work\/\?motion=7$/);
  await page.goto("/about/");
  await page.locator(".m-rail").tap();
  await settleIndex(page);
  await expect(page.locator("#m-index .m-motion-choice")).toHaveCount(0);
});

test("stale preview storage cannot override the default Title lift", async ({ page }) => {
  await page.goto("/work/?motion=5");
  await page.locator(".m-rail").tap();
  await settleIndex(page);
  await expect(page.locator("#m-index .m-motion-choice")).toHaveValue("5");
  await page.locator('#m-index [data-m-index-item="challenges"]').tap();
  await page.waitForURL("**/challenges/");
  await expect(page.locator("#m-index .m-motion-choice")).toHaveValue("5");
  await expect.poll(() => page.evaluate(() => [
    sessionStorage.getItem("flab-index-preview"),
    sessionStorage.getItem("flab-index-preview-next"),
  ])).toEqual([null, null]);

  await page.locator(".m-rail").tap();
  await settleIndex(page);
  await page.locator("#m-index .m-motion-choice").selectOption("exit");
  await expect(page.locator("#m-index select, #m-index .m-motion-choice")).toHaveCount(0);
  expect(new URL(page.url()).search).toBe("");

  await page.evaluate(() => sessionStorage.setItem("flab-index-preview", "7"));
  await page.goto("/work/");
  await page.locator(".m-rail").tap();
  await settleIndex(page);
  await expect(page.locator("#m-index select, #m-index .m-motion-choice")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("flab-index-preview"))).toBeNull();

  await recordCover(page, "/challenges/");
  await page.locator('#m-index [data-m-index-item="challenges"]').tap();
  await page.waitForURL("**/challenges/");
  const cover = page.locator(".pc-cover");
  await expect(cover).toHaveAttribute("data-state", "idle");
  await expect(page.locator(".pc-cover:is([data-index-label],[data-index-variant],[data-home-landing],[data-animate])")).toHaveCount(0);
  const stages = await readStages(page);
  expect(stages[0]).toMatchObject({ state: "covered", label: "Challenges", variant: "11" });
  expect(stages[0].clip).not.toMatch(/circle\(/);
  expect(stages.some(s => s.state === "idle" && s.animate && s.label === "Challenges" && s.variant === "11" && s.titleLanding)).toBe(true);
  expect(stages.at(-1)).toMatchObject({ state: "idle", label: null, variant: null, animate: false });

  await page.evaluate(() => sessionStorage.setItem("flab-index-preview", "9"));
  await page.reload();
  await page.locator(".m-rail").tap();
  await settleIndex(page);
  await expect(page.locator("#m-index select, #m-index .m-motion-choice")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("flab-index-preview"))).toBeNull();
});

test("mobile Site Index slot geometry follows the measured row at a right-edge tap", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/work/?motion=11");
  await page.locator(".m-rail").tap();
  await settleIndex(page);
  const row = page.locator('#m-index [data-m-index-item="writing"]');
  const bounds = (await row.boundingBox())!;
  // Fixed overlays exclude WebKit's non-overlay scrollbar. Measure the
  // same visible frame the menu occupies, including any inset on the left.
  const viewport = (await page.locator("#m-index").boundingBox())!;
  const measured = {
    left: bounds.x - viewport.x,
    right: viewport.x + viewport.width - bounds.x - bounds.width,
    width: bounds.width,
    height: bounds.height,
    oy: ((bounds.y - viewport.y + bounds.height / 2) / viewport.height) * 100,
  };
  await page.evaluate(() => {
    window.addEventListener("pagehide", () => {
      const cover = document.querySelector<HTMLElement>(".pc-cover")!;
      sessionStorage.setItem("test-slot-geometry", JSON.stringify({
        variant: cover.getAttribute("data-index-variant"),
        label: cover.getAttribute("data-index-label"),
        state: cover.dataset.state,
        clip: getComputedStyle(cover).clipPath,
        left: cover.style.getPropertyValue("--slot-left"),
        right: cover.style.getPropertyValue("--slot-right"),
        height: cover.style.getPropertyValue("--index-height"),
        oy: cover.style.getPropertyValue("--oy"),
      }));
    }, { once: true });
  });
  await row.tap({ position: { x: measured.width - 8, y: measured.height / 2 } });
  await page.waitForURL("**/writing/");
  const geometry = await page.evaluate(() => JSON.parse(sessionStorage.getItem("test-slot-geometry")!));
  expect(geometry).toMatchObject({ variant: "11", label: "Writing", state: "covered" });
  expect(geometry.clip).not.toMatch(/circle\(/);
  expect(geometry.left).toMatch(/^-?\d+(?:\.\d+)?px$/);
  expect(geometry.right).toMatch(/^\d+(?:\.\d+)?px$/);
  expect(geometry.height).toMatch(/^\d+(?:\.\d+)?px$/);
  expect(geometry.oy).toMatch(/^-?\d+(?:\.\d+)?%$/);
  expect(Math.abs(parseFloat(geometry.left) - measured.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(parseFloat(geometry.right) - measured.right)).toBeLessThanOrEqual(1);
  expect(Math.abs(parseFloat(geometry.height) - measured.height)).toBeLessThanOrEqual(1);
  expect(Math.abs(parseFloat(geometry.oy) - measured.oy)).toBeLessThanOrEqual(0.2);
});

test("mobile motion opt-in stays off normal links and reduced motion skips it", async ({ page }) => {
  await page.goto("/challenges/?motion=5");
  await expect(page.locator("#m-index .m-motion-choice")).toHaveValue("5");
  await recordDeparture(page);
  await page.locator(".m-brand").tap();
  await page.waitForURL("/");
  const departure = await page.evaluate(() => JSON.parse(sessionStorage.getItem("test-cover-departure")!));
  expect(departure).toMatchObject({ state: "covered", label: null, variant: null });
  expect(departure.clip).toMatch(/^circle\(/);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await recordCover(page, "/challenges/");
  await page.goto("/work/?motion=5");
  await page.locator(".m-rail").tap();
  await page.locator('#m-index [data-m-index-item="challenges"]').tap();
  await page.waitForURL("**/challenges/");
  const cover = page.locator(".pc-cover");
  await expect(cover).toHaveAttribute("data-state", "idle");
  await expect(page.locator(".pc-cover:is([data-index-label],[data-index-variant],[data-animate])")).toHaveCount(0);
  const stages = await readStages(page);
  expect(stages.every(s => s.state === "idle" && !s.label && !s.variant && !s.animate)).toBe(true);
});

test.describe("desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false });

  test("motion query does not alter desktop navigation or the cover", async ({ page }) => {
    await recordCover(page, "/challenges/");
    await page.goto("/work/?motion=5");
    await expect(page.locator(".m-rail")).toBeHidden();
    await expect(page.locator("#x2-nav")).toBeVisible();
    await page.locator('#x2-nav a[href="/challenges/"]').click();
    await page.waitForURL("**/challenges/");
    const cover = page.locator(".pc-cover");
    await expect(cover).toHaveAttribute("data-state", "idle");
    await expect(page.locator(".pc-cover:is([data-index-label],[data-index-variant],[data-animate])")).toHaveCount(0);
    await expect(page.locator("#ch-h")).toBeVisible();
    const stages = await readStages(page);
    expect(stages[0]).toMatchObject({ state: "covered", label: null, variant: null });
    expect(stages[0].clip).toMatch(/^circle\(/);
    expect(stages.every(s => s.label === null && s.variant === null)).toBe(true);
  });
});
