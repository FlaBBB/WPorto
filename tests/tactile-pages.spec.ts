import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 360, height: 800 }, hasTouch: true });

test("Work titles stay still on scroll and only highlight open projects", async ({ page }) => {
  await page.goto("/work/");
  await page.evaluate(() => document.fonts.ready);
  const projects = page.locator(".m-project");
  await expect(projects).toHaveCount(5);
  await expect(page.locator(".m-project :is(button, summary, a):visible")).toHaveCount(10);
  const project = projects.nth(1);
  const heading = project.locator("h2");
  const toggle = project.locator("summary");
  const github = project.locator(".m-project-source");
  const ink = await page.locator(".m-work").evaluate(el => getComputedStyle(el).color);
  const closedSize = await heading.evaluate(el => getComputedStyle(el).transform);
  const expectClosed = async () => {
    await expect(page.locator(".m-project-details[open]")).toHaveCount(0);
    await expect.poll(() => projects.locator("h2").evaluateAll(titles => titles.map(title => {
      const style = getComputedStyle(title);
      return [style.color, style.transform];
    }))).toEqual(Array(5).fill([ink, closedSize]));
  };
  await expectClosed();
  const initial = (await github.boundingBox())!;
  await page.evaluate(() => window.scrollBy(0, 180));
  await expectClosed();
  const after = (await github.boundingBox())!;
  expect(after.x).toBe(initial.x);
  expect(after.y + await page.evaluate(() => scrollY)).toBeCloseTo(initial.y, 0);
  await toggle.tap();
  await expect(project.locator(".m-inside")).toBeVisible();
  await expect(heading).not.toHaveCSS("color", ink);
  await expect(heading).toHaveCSS("transform", "none");
  await toggle.tap();
  await expectClosed();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(heading).toHaveCSS("color", ink);
  await expect(heading).toHaveCSS("transform", "none");
});

test("scrolling through About leaves each closed role unmarked", async ({ page }) => {
  await page.goto("/about/");
  const job = page.locator(".m-job").nth(2);
  const title = job.locator("strong");
  const ink = await title.evaluate(el => getComputedStyle(el).color);
  await job.evaluate(el => window.scrollBy(0, el.getBoundingClientRect().top - innerHeight * .34));
  await expect(page.locator(".m-job[open]")).toHaveCount(0);
  await expect(title).toHaveCSS("background-image", "none");
  await expect(title).toHaveCSS("color", ink);
  await job.locator("summary").tap();
  await expect(job.locator(".m-job-note")).toBeVisible();
  await expect(title).not.toHaveCSS("color", ink);
  await job.locator("summary").tap();
  await expect(title).toHaveCSS("color", ink);
});

test("one story link opens the writeup and filtering links directly to chapters", async ({ page }) => {
  await page.goto("/writing/");
  await expect(page.locator(".m-entry .m-place")).toHaveText(["10th", "1st"]);
  await expect(page.locator(".m-entry .m-entry-title")).toHaveText(["TCP1P", "Cyber Jawara"]);
  await expect(page.locator(".m-entry-cover").first()).toHaveAttribute("src", "/images/writing/tcp1p-cover.webp");
  await expect(page.locator(".m-entry-cover").last()).toHaveAttribute("src", "/images/writing/cyber-jawara/Byt9Ls3gJg.webp");
  const post = page.locator(".m-entry").first();
  const story = post.getByRole("link", { name: /Read writeup/ });
  await expect(story).toHaveCount(1);
  await expect(story).toHaveAttribute("href", "/writing/tcp1p-international-2024/");
  await expect(story.locator(".m-entry-cover")).toBeVisible();
  await expect(post.locator("a:visible")).toHaveCount(1);
  await post.locator("summary").tap();
  await expect(post.locator("[data-m-chapter]:visible")).toHaveCount(5);
  await post.locator("summary").tap();
  await expect(post.locator("[data-m-chapter]:visible")).toHaveCount(0);
  await page.locator("[data-m-search-input]").fill("nyann");
  await expect(page.locator(".m-entry:visible")).toHaveCount(1);
  await expect(page.locator(".m-result-photo:visible")).toHaveCount(0);
  await expect(page.locator("[data-m-search-out]")).toHaveText("1 post · 1 chapter");
  const chapter = post.locator("[data-m-chapter]:visible");
  await expect(chapter).toHaveAttribute("href", /#nyann$/);
  // The new URL can commit before the browser has laid out this long article
  // and scrolled to its fragment. Check the destination after document load.
  await Promise.all([
    page.waitForURL(/tcp1p-international-2024\/#nyann$/, { waitUntil: "load" }),
    chapter.tap(),
  ]);
  await expect(page).toHaveURL(/tcp1p-international-2024\/#nyann$/);
  await expect(page.locator("#nyann")).toBeInViewport();
  await expect(page.locator(".article-body[data-inview] .prose")).toHaveCSS("opacity", "1");
  await expect(page.locator(".article-body .prose")).toHaveCSS("transform", "none");
});

test("the article cover magnifies locally and returns to the desktop image", async ({ page }) => {
  await page.goto("/writing/cyber-jawara-internationals-2024/");
  const zoom = page.locator(".m-loupe");
  await zoom.tap();
  await expect(zoom).toHaveAttribute("aria-pressed", "true");
  await expect(zoom.locator("img")).not.toHaveCSS("transform", "none");
  await zoom.press("Escape");
  await expect(zoom).toHaveAttribute("aria-pressed", "false");
  await page.setViewportSize({ width: 1200, height: 850 });
  await expect(zoom).toHaveCount(0);
  await expect(page.locator(".article-cover > img")).toBeVisible();
});

test("the room dock switches one collection at a time by tap and keyboard", async ({ page }) => {
  await page.goto("/outside/");
  await page.evaluate(() => document.fonts.ready);
  const mobile = page.locator("[data-m-outside]");
  const dock = mobile.locator("[data-m-room-open]");
  const curtain = mobile.locator("dialog#m-curtain");
  const visibleCollections = mobile.locator("[data-m-collection]:visible");
  const viewport = page.viewportSize()!;
  const player = page.locator("[data-floating-player]");

  async function expectBar(room: number, title: RegExp, right: number) {
    await expect(visibleCollections).toHaveCount(1);
    await expect(visibleCollections).toHaveAttribute("data-m-collection", String(room));
    await expect(dock).toContainText(/Collections/i);
    await expect(dock).toContainText(title);
    await expect(dock).not.toContainText(/\bIndex\b/i);
    const bar = (await dock.boundingBox())!;
    expect(bar.x).toBe(0);
    expect(bar.width).toBeCloseTo(right, 0);
    expect(bar.height).toBe(50);
    expect(bar.y + bar.height).toBe(viewport.height);
    return bar;
  }

  async function expectDrawer(current: number) {
    await expect(curtain).toBeVisible();
    await expect(dock).toHaveAttribute("aria-expanded", "true");
    expect(await curtain.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
    for (const index of [0, 1, 2]) {
      const band = curtain.locator(`[data-m-room='${index}']`);
      await expect(band).toHaveAttribute("aria-pressed", String(index === current));
      await expect(band.locator(".m-band-current")).toBeVisible({ visible: index === current });
    }
  }

  // The 50px bar ends before the rail, leaving a square mini-player cell in Music.
  await expect(page.locator(".m-rail-index")).toBeVisible();
  await expect(page.locator(".m-rail-index")).toContainText(/Index/i);
  const railBox = (await page.locator(".m-rail").boundingBox())!;
  expect(railBox.x + railBox.width).toBe(viewport.width);
  await expect(player).toBeVisible();
  await expect(player).toHaveAttribute("data-minimized", "true");
  const playerBox = (await player.boundingBox())!;
  const bar = await expectBar(0, /Music/i, playerBox.x);
  const miniBox = (await player.locator("[data-dock-mini]").boundingBox())!;
  const expandBox = (await player.locator("[data-dock-expand]").boundingBox())!;
  expect(playerBox.x + playerBox.width).toBeCloseTo(railBox.x, 0);
  expect(miniBox.y + miniBox.height).toBe(viewport.height);
  expect(playerBox.y + playerBox.height).toBe(viewport.height);
  for (const box of [bar, miniBox, expandBox]) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await page.evaluate(() => window.scrollTo(0, 1450));

  await dock.tap();
  await expectDrawer(0);
  const close = curtain.locator("[data-m-room-close]");
  await expect(close).toBeVisible();
  const closeBox = (await close.boundingBox())!;
  expect(closeBox.y + closeBox.height).toBe(viewport.height);
  await mobile.locator("[data-m-room='1']").tap();
  await expect(curtain).toBeHidden();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(dock).toHaveAttribute("aria-expanded", "false");
  await expect(player).toBeVisible();
  await expectBar(1, /Books & Manga/i, playerBox.x);

  // Book quick view also fills the viewport across the inert rail.
  const bookView = mobile.locator("dialog#m-book-view");
  await mobile.locator("[data-m-preview]:visible").first().tap();
  await expect(bookView).toBeVisible();
  expect(await bookView.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
  await expect(bookView.locator("[data-m-book-close]")).toBeVisible();
  await bookView.locator("[data-m-book-close]").tap();
  await expect(bookView).toBeHidden();

  await page.evaluate(() => window.scrollTo(0, 850));
  await dock.focus();
  await page.keyboard.press("Enter");
  await expectDrawer(1);
  await page.keyboard.press("Escape");
  await expect(curtain).toBeHidden();
  expect(await page.evaluate(() => window.scrollY)).toBe(850);
  await expect(dock).toHaveAttribute("aria-expanded", "false");
  await expect(mobile.locator("[data-m-collection='1']")).toBeVisible();

  await dock.tap();
  await mobile.locator("[data-m-room='2']").focus();
  await page.keyboard.press("Enter");
  await expect(curtain).toBeHidden();
  await expect(player).toBeVisible();
  const gamesBar = await expectBar(2, /Games/i, playerBox.x);
  const last = (await mobile.locator("[data-m-game]").last().boundingBox())!;
  expect(last.y + last.height).toBeLessThan(gamesBar.y);

  // The drawer marks the current room and its close button returns to it.
  await dock.tap();
  await expectDrawer(2);
  await close.tap();
  await expect(curtain).toBeHidden();
  await expect(mobile.locator("[data-m-collection='2']")).toBeVisible();
});

async function settleScroll(page: Page) {
  await page.waitForFunction(() => {
    const host = window as Window & { __settleScroll?: { y: number; stable: number } };
    const state = host.__settleScroll ??= { y: window.scrollY, stable: 0 };
    if (window.scrollY === state.y) state.stable += 1;
    else {
      state.y = window.scrollY;
      state.stable = 0;
    }
    if (state.stable < 6) return false;
    delete host.__settleScroll;
    return true;
  });
}

test("Work project details open exclusively and keep the selected summary in view", async ({ page }) => {
  await page.goto("/work/");
  await page.evaluate(() => document.fonts.ready);
  const details = page.locator(".m-project-details");
  await expect(details).toHaveCount(5);
  const first = details.nth(0);
  const second = details.nth(1);
  const firstSummary = first.locator("summary");
  const secondSummary = second.locator("summary");
  const open = page.locator(".m-project-details[open]");
  await expect(open).toHaveCount(0);

  await firstSummary.tap();
  await expect(first).toHaveAttribute("open", "");
  await expect(open).toHaveCount(1);

  await secondSummary.tap();
  await expect(second).toHaveAttribute("open", "");
  await expect(first).not.toHaveAttribute("open", "");
  await expect(open).toHaveCount(1);
  await expect(second.locator(".m-inside")).toBeVisible();
  await settleScroll(page);
  await expect(secondSummary).toBeInViewport();

  await secondSummary.press("Enter");
  await expect(second).not.toHaveAttribute("open", "");
  await expect(open).toHaveCount(0);
  await secondSummary.press("Enter");
  await expect(second).toHaveAttribute("open", "");
  await expect(first).not.toHaveAttribute("open", "");
  await expect(open).toHaveCount(1);
  await expect(second.locator(".m-inside")).toBeVisible();
  await settleScroll(page);
  await expect(secondSummary).toBeInViewport();
});

test("About experience opens one role at a time while the origin story stays separate", async ({ page }) => {
  await page.goto("/about/");
  await page.evaluate(() => document.fonts.ready);
  const jobs = page.locator(".m-job");
  await expect(jobs).toHaveCount(9);
  const first = jobs.nth(0);
  const second = jobs.nth(1);
  const firstSummary = first.locator("summary");
  const secondSummary = second.locator("summary");
  const openJobs = page.locator(".m-job[open]");
  const origin = page.locator(".m-origin");
  await expect(openJobs).toHaveCount(0);
  await expect(origin).not.toHaveAttribute("open", "");

  await origin.locator("summary").tap();
  await expect(origin).toHaveAttribute("open", "");
  await expect(origin.locator(".m-origin-story")).toBeVisible();

  await firstSummary.tap();
  await expect(first).toHaveAttribute("open", "");
  await expect(openJobs).toHaveCount(1);
  await expect(origin).toHaveAttribute("open", "");

  await secondSummary.tap();
  await expect(second).toHaveAttribute("open", "");
  await expect(first).not.toHaveAttribute("open", "");
  await expect(openJobs).toHaveCount(1);
  await expect(origin).toHaveAttribute("open", "");
  await expect(second.locator(".m-job-note")).toBeVisible();
  await settleScroll(page);
  await expect(secondSummary).toBeInViewport();

  await secondSummary.press("Enter");
  await expect(second).not.toHaveAttribute("open", "");
  await expect(openJobs).toHaveCount(0);
  await expect(origin).toHaveAttribute("open", "");
  await secondSummary.press("Enter");
  await expect(second).toHaveAttribute("open", "");
  await expect(first).not.toHaveAttribute("open", "");
  await expect(openJobs).toHaveCount(1);
  await expect(origin).toHaveAttribute("open", "");
  await expect(second.locator(".m-job-note")).toBeVisible();
  await settleScroll(page);
  await expect(secondSummary).toBeInViewport();
});
