import { expect, test } from "@playwright/test";
import { about } from "../src/data/copy";

const article = "/writing/tcp1p-international-2024/";

test.use({ contextOptions: { reducedMotion: "reduce" } });

test("About keeps older years accessible and balances the workflow example", async ({ page }) => {
  await page.goto("/about/");
  const years = page.locator(".awards details");
  await expect(years.locator("summary .award-year")).toHaveText(["2026", "2025", "2024", "2023"]);
  await expect(page.locator(".awards details[open] .award-year")).toHaveText(["2026", "2025"]);
  await expect(years.nth(2).locator("summary")).toContainText("7 achievements");
  const older = years.nth(2);
  await expect(older.locator("ul")).toBeHidden();
  await older.locator("summary").press("Enter");
  await expect(older.locator("li")).toHaveCount(7);
  await expect(older.locator("ul")).toBeVisible();
  await older.locator("summary").press("Space");
  await expect(older.locator("ul")).toBeHidden();
  await expect(page.locator(".wf-example")).toContainText("2 tasks still open");
  await expect(page.locator(".wf-link-row a")).toHaveAttribute("href", "/work/#turn-guard");
  await page.evaluate(() => document.fonts.ready);
  // WebKit can exclude the scrollbar from the width used for media queries.
  const gutter = await page.evaluate(() =>
    matchMedia(`(width: ${innerWidth}px)`).matches ? 0 : innerWidth - document.documentElement.clientWidth,
  );
  for (const width of [1440, 961, 960]) {
    await page.setViewportSize({ width: width + gutter, height: 800 });
    await expect.poll(() => page.evaluate(w => matchMedia(`(width: ${w}px)`).matches, width)).toBe(true);
    const layout = await page.evaluate(() => {
      const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        yearGap: rect(".mega-rank").top - rect(".rec-lead-year").bottom,
        alignment: rect(".wf-stack").bottom - rect(".wf-link-row").bottom,
        gap: rect(".wf-method").top - rect(".wf-stack").bottom,
      };
    });
    expect(layout.overflow).toBeLessThanOrEqual(1);
    expect(layout.yearGap).toBeLessThan(40);
    if (width > 960) expect(Math.abs(layout.alignment)).toBeLessThan(2);
    else expect(layout.gap).toBeGreaterThan(0);
  }

  // On the phone the About page is the GLOSS version: all nine roles and every
  // award year stay present, with the competition name level with its rank.
  const totalAwards = about.recognition.byYear.reduce((sum, group) => sum + group.items.length, 0);
  const totalRoles = about.experience.items.length + about.experience.earlier.length;
  for (const width of [390, 320]) {
    await page.setViewportSize({ width: width + gutter, height: 800 });
    await expect.poll(() => page.evaluate(w => matchMedia(`(width: ${w}px)`).matches, width)).toBe(true);
    const mobile = page.locator('.m-page[data-m-page="about"]');
    await expect(mobile).toBeVisible();
    await expect(mobile.locator(".m-history li")).toHaveCount(totalRoles);
    await expect(mobile.locator(".m-award")).toHaveCount(totalAwards);
    await expect(mobile.locator(".m-award-year")).toHaveCount(about.recognition.byYear.length);
    await expect(mobile.locator(".m-award", { hasText: "KMIPN VIII" })).toContainText("1st");
    await expect(mobile.locator(".m-award-year").last().locator(".m-award")).toHaveCount(4);
    expect(await mobile.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  }
});

test("paired figures keep their controls in the viewer and reset numbering", async ({ page }) => {
  await page.goto(article);
  const row = page.locator(".figure-row").filter({ has: page.locator('img[src$="/serial-03.webp"]') });
  await expect(row.locator(".fig-count")).toHaveText(["2 annotations", "3 annotations"]);
  await expect(row.locator("button, .fig-zoom, .fig-pins")).toHaveCount(0);

  const viewer = page.locator("#figure-dialog");
  for (const [i, numbers] of [["01", "02"], ["01", "02", "03"]].entries()) {
    await row.locator("img").nth(i).click();
    await expect(viewer).toBeVisible();
    await expect(viewer.locator(".viewer-key button span")).toHaveText(numbers);
    await expect(viewer.locator(".viewer-mark.is-box")).toHaveCount(i === 0 ? 1 : 3);
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
  }
});

test("one number controls a point and a box across zoom, pan and reopen", async ({ page }) => {
  await page.goto(article);
  const source = page.locator('a[data-zoom$="nyann-04.webp"]');
  await expect(source.locator("..").locator(".fig-count")).toHaveText("2 annotations");
  await expect(page.locator(".prose .viewer-mark, .prose .fig-pin, .prose .fig-pins")).toHaveCount(0);
  await source.locator("img").click();
  const dialog = page.locator("#figure-dialog");
  await expect(dialog).toBeVisible();
  const buttons = dialog.locator(".viewer-key button");
  const marks = dialog.locator(".viewer-mark");
  await expect(marks).toHaveText(["01", "02"]);
  await expect(dialog.locator(".viewer-mark.is-box")).toHaveText("02");
  await page.keyboard.press("Escape");

  // Exercise mixed targets with the real Markdown renderer independently of editorial changes.
  const { default: config } = await import("../astro.config.mjs");
  const renderer = await config.markdown!.processor!.createRenderer({ syntaxHighlight: false });
  const { code } = await renderer.render(
    ':::figure{id="mixed-targets" src="/images/writing/tcp1p/nyann-04.webp" alt="Grouped targets" width=1024 height=546 pins="76,33:Lookup;24,54,24,10+35,67:Header"}\n:::',
  );
  await page.locator(".prose").evaluate((el, html) => el.insertAdjacentHTML("beforeend", html), code);
  await page.locator("#mixed-targets img").click();
  await expect(dialog).toBeVisible();
  await expect(buttons).toHaveCount(2);
  await expect(marks).toHaveText(["01", "02", "02"]);
  await buttons.nth(1).hover();
  await expect(dialog.locator(".viewer-mark.is-highlighted")).toHaveCount(2);
  await buttons.nth(1).click();
  await expect(dialog.locator('.viewer-mark.is-box[aria-pressed="true"]')).toHaveCount(1);
  await expect(dialog.locator('.viewer-mark:not(.is-box)[aria-pressed="true"]')).toHaveCount(1);
  const image = dialog.locator("img");
  const before = (await image.boundingBox())!;
  await dialog.getByRole("button", { name: "Zoom in" }).click();
  const after = (await image.boundingBox())!;
  expect(after.width).toBeGreaterThan(before.width * 1.45);
  const box = (await marks.nth(1).boundingBox())!;
  expect((box.x - after.x) / after.width).toBeCloseTo(.24, 2);
  expect((box.y - after.y) / after.height).toBeCloseTo(.54, 2);
  const viewport = dialog.locator(".viewer-viewport");
  await viewport.hover();
  await page.mouse.down();
  await page.mouse.move(420, 300, { steps: 5 });
  await page.mouse.up();
  expect((await image.boundingBox())!.x).toBeLessThan(after.x - 20);
  await expect(buttons.nth(1)).toHaveAttribute("aria-pressed", "true");
  const toggle = dialog.getByRole("button", { name: "Annotations", exact: true });
  await toggle.click();
  await expect(marks.first()).toBeHidden();
  await expect(buttons.first()).toBeHidden();
  await toggle.click();
  await dialog.locator("[data-fit]").click();
  await marks.nth(0).click();
  await expect(buttons.nth(0)).toHaveAttribute("aria-pressed", "true");
  await expect(buttons.nth(1)).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.locator("a[data-zoom]:not([data-pins])").first().press("Enter");
  await expect(dialog).toBeVisible();
  await expect(marks).toHaveCount(0);
  await expect(dialog.locator("[data-annotations]")).toBeHidden();
  await dialog.getByRole("button", { name: "Close figure" }).click();
  await expect(dialog).toBeHidden();
});

test("touch viewer fits a phone and synchronizes multiple boxes", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, hasTouch: true, viewport: { width: 320, height: 640 }, reducedMotion: "reduce" });
  try {
    await page.goto(article);
    await page.locator('a[data-zoom$="wannaflag-05.webp"] img').tap();
    const dialog = page.locator("#figure-dialog");
    await dialog.locator(".viewer-key button").last().tap();
    await expect(dialog.locator('.is-box[aria-pressed="true"]')).toHaveCount(2);
    await dialog.locator('[data-step="1"]').tap();
    await expect(dialog.locator("[data-fit]")).toHaveText("1.5×");
    expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await dialog.locator("[data-close-dialog]").tap();
    await expect(dialog).toBeHidden();
  } finally {
    await page.close();
  }
});

test("the sticky margin note tracks viewport height within its reading segment", async ({ page }) => {
  await page.goto(article);
  await page.evaluate(() => document.fonts.ready);
  const note = page.locator('aside[data-sn-key="gadget-9-byte"]');
  for (const height of [720, 1080, 480]) {
    await page.setViewportSize({ width: 1320, height });
    await page.locator('figure[data-sn-target="gadget-9-byte"]').evaluate(el => el.scrollIntoView({ block: "start" }));
    await expect.poll(async () => Math.round((await note.boundingBox())!.y)).toBe(Math.round(Math.min(120, Math.max(64, height * .12))));
  }
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(note).not.toHaveCSS("position", "absolute");
});

test("Education follows the two-column list and stops before the workflow", async ({ page }) => {
  await page.setViewportSize({ width: 1320, height: 720 });
  await page.goto("/about/");
  await page.evaluate(() => document.fonts.ready);
  const title = page.locator("#edu-h");
  const list = page.locator(".creds-col");
  await list.evaluate(el => el.scrollIntoView({ block: "start" }));
  const start = (await title.boundingBox())!.y;
  expect(start).toBeGreaterThanOrEqual(64);
  expect(start).toBeLessThanOrEqual(120);
  await page.evaluate(() => window.scrollBy(0, 180));
  expect((await title.boundingBox())!.y).toBeCloseTo(start, 0);
  await page.locator("#how-i-work").evaluate(el => el.scrollIntoView({ block: "start" }));
  const end = (await title.boundingBox())!;
  expect(end.y + end.height).toBeLessThan(0);
  await page.setViewportSize({ width: 390, height: 720 });
  await expect(title).not.toHaveCSS("position", "sticky");
});
