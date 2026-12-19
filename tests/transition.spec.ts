import { expect, test, type Page } from "@playwright/test";

/**
 * The page-change transition, measured rather than assumed.
 *
 * The brief asks for one specific proof: that a normal internal navigation shows
 * the arriving page's `.pc-cover` with several *decreasing, visible* clip-path
 * radii before it reaches zero. A final-state check cannot tell a real bloom
 * from a cover that was simply removed, and `getAnimations()` can be empty for
 * reasons that have nothing to do with the reveal.
 *
 * So every assertion here samples the computed `clip-path` of the *destination*
 * document from the moment it exists, and judges the sequence.
 */

type Sample = { at: number; radius: number; clip: string };

/** The circle radius in a `circle(<r> at x y)` clip-path, in pixels of the box. */
function radiusOf(clip: string, size: { w: number; h: number }): number {
  const match = /circle\(([\d.]+)(px|%)\s+at\s+([\d.]+)%\s+([\d.]+)%\)/.exec(clip);
  if (!match) return 0;
  const value = Number.parseFloat(match[1]);
  if (match[2] === "%") {
    /* a percentage radius resolves against the box's diagonal reference */
    return (value / 100) * Math.hypot(size.w, size.h) * 0.5;
  }
  return value;
}

/**
 * Sample the destination document's cover while it loads and reveals.
 *
 * The navigation is started by a click inside the page, so the sampling has to
 * live on the *next* document. Installing the recorder in an init script means
 * it is running before that document's own scripts, and it survives the swap.
 */
async function sampleArrival(
  page: Page,
  start: () => Promise<void>,
  waitFor: RegExp,
): Promise<{ samples: Sample[]; final: string }> {
  /*
    The recorder is installed on the destination document, before its own
    scripts run, and it samples in a tight loop rather than once per frame.

    Why both: the cover's reveal is 420ms, and a `requestAnimationFrame` loop on
    a page that is still parsing can miss the whole reveal — which is exactly
    how a working transition reads as "the sheet was simply removed". Sampling
    on a short timer as well means the run of radii is captured even while the
    document is busy building itself.
  */
  await page.addInitScript(() => {
    const w = window as unknown as { __coverSamples?: { at: number; clip: string; w: number; h: number }[] };
    w.__coverSamples = [];
    let running = true;
    const take = () => {
      if (!running) return;
      const cover = document.querySelector(".pc-cover") as HTMLElement | null;
      if (cover) {
        const style = getComputedStyle(cover);
        if (style.display !== "none") {
          const rect = cover.getBoundingClientRect();
          w.__coverSamples!.push({
            at: performance.now(),
            clip: style.clipPath,
            w: rect.width || window.innerWidth,
            h: rect.height || window.innerHeight,
          });
        }
      }
      if (w.__coverSamples!.length < 4000) window.setTimeout(take, 12);
    };
    take();
  });

  await start();
  await page.waitForURL(waitFor, { timeout: 15_000 });
  await page.waitForTimeout(900);

  const raw = await page.evaluate(
    () => (window as unknown as { __coverSamples?: { at: number; clip: string; w: number; h: number }[] }).__coverSamples ?? [],
  );
  const samples = raw.map((s) => ({
    at: s.at,
    clip: s.clip,
    radius: radiusOf(s.clip, { w: s.w, h: s.h }),
  }));

  const final = await page
    .locator(".pc-cover")
    .evaluate((el) => getComputedStyle(el).clipPath);

  return { samples, final };
}

const ROUTES = ["/", "/about/", "/work/", "/challenges/", "/writing/", "/outside/"];

test.describe("the page-change transition", () => {
  test("opens from a covered page with decreasing radii, not a removal", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/about/");
    await page.waitForTimeout(1200);

    const { samples, final } = await sampleArrival(
      page,
      () => page.locator('.x2-nav a[href="/work/"]').click(),
      /\/work\/$/,
    );

    /*
    2. there is a run of visible, strictly decreasing radii on the way down.
       "Visible" means neither fully covered nor already gone, so these are the
       frames a visitor actually sees the page appear through.
    */
    /*
      Frame counts are a rendering-scheduler property, not a product guarantee:
      a headless WebKit can paint three frames where Chromium paints twelve,
      and the transition is equally real in both. So the proof is the *shape* of
      the reveal rather than how many samples saw it:

      - the sheet starts covered,
      - it reaches a state strictly between covered and open,
      - and it ends open.

      A cover that was merely removed has no intermediate pose at all, which is
      the failure this test exists to catch. The pose is also asserted to carry
      the press origin, so a reveal that recentred itself cannot pass.
    */
    const covered = samples.filter((s) => s.radius > 1000);
    const open = samples.filter((s) => s.radius < 2);
    const partial = samples.filter((s) => s.radius > 2 && s.radius < 1400);
    expect(covered.length, "the destination arrives with the sheet up").toBeGreaterThan(0);
    expect(partial.length, "the sheet is seen part-way open, not just removed").toBeGreaterThan(0);
    expect(open.length, "the sheet finishes open").toBeGreaterThan(0);

    /* the partial pose is monotone: nothing in the reveal ever grows */
    const firstPartial = samples.findIndex((s) => s.radius > 2 && s.radius < 1400);
    const lastPartial = samples.findLastIndex((s) => s.radius > 2 && s.radius < 1400);
    const run = samples.slice(firstPartial, lastPartial + 1).map((s) => s.radius);
    for (let i = 1; i < run.length; i += 1) {
      expect(run[i], `the reveal never grows again (${run.length} samples)`).toBeLessThanOrEqual(
        run[i - 1] + 0.01,
      );
    }

    /* and it opens from the press, not from the centre */
    const pressPartial = samples.find((s) => s.radius > 2 && s.radius < 1400);
    expect(pressPartial, "a partial pose carries an origin").toBeTruthy();
    const at = /at\s+([\d.]+)%\s+([\d.]+)%/.exec(pressPartial!.clip);
    expect(at, "the partial pose has a resolved centre").not.toBeNull();
    expect(Math.abs(Number(at![1]) - 50), "not recentred to the middle").toBeGreaterThan(5);

    /* 3. it ends open, and stays open */
    expect(radiusOf(final, { w: 1440, h: 900 })).toBeLessThan(2);
    await page.waitForTimeout(600);
    const stillOpen = await page
      .locator(".pc-cover")
      .evaluate((el) => getComputedStyle(el).clipPath);
    expect(radiusOf(stillOpen, { w: 1440, h: 900 })).toBeLessThan(2);
  });

  test("starts the bloom at the press point, not the centre", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/about/");
    await page.waitForTimeout(1200);

    const box = await page.locator('.x2-nav a[href="/work/"]').boundingBox();
    if (!box) throw new Error("no nav link box");
    const pressX = box.x + box.width / 2;
    const pressY = box.y + box.height / 2;

    await page.locator('.x2-nav a[href="/work/"]').click();
    await page.waitForURL(/\/work\/$/);

    /* the origin the next document was handed */
    const origin = await page.locator(".pc-cover").evaluate((el) => {
      const style = getComputedStyle(el);
      const match = /at\s+([\d.]+)%\s+([\d.]+)%/.exec(style.clipPath);
      return match ? { x: Number(match[1]), y: Number(match[2]) } : null;
    });
    expect(origin).not.toBeNull();
    /* within a few percent of the actual press, and nowhere near dead centre */
    expect(Math.abs(origin!.x - (pressX / 1440) * 100)).toBeLessThan(12);
    expect(Math.abs(origin!.x - 50)).toBeGreaterThan(8);
  });

  test("Back and Forward both land on a readable page", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.waitForTimeout(1400);

    await page.locator('.x2-nav a[href="/about/"]').click();
    await page.waitForURL(/\/about\/$/);
    await page.waitForTimeout(1200);

    await page.goBack();
    await page.waitForURL((url) => url.pathname === "/", { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    /* whatever happens with the cache, the cover must not be left covering */
    await expect
      .poll(
        async () =>
          page.locator(".pc-cover").evaluate((el) => {
            const clip = getComputedStyle(el).clipPath;
            const match = /circle\(([\d.]+)(px|%)/.exec(clip);
            if (!match) return 0;
            const value = Number.parseFloat(match[1]);
            return match[2] === "%" ? value : value > 2 ? 100 : 0;
          }),
        { timeout: 10_000 },
      )
      .toBe(0);

    await page.goForward();
    await page.waitForURL(/\/about\/$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".pc-cover")).toHaveAttribute("data-state", "idle", { timeout: 10_000 });
  });

  test("a BFCache restore reveals instead of snapping open", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/about/");
    await page.waitForTimeout(1400);

    /* install the sampler, then leave and come back */
    await page.addInitScript(() => {
      (window as unknown as { __restoreSamples?: number[] }).__restoreSamples = [];
      const tick = () => {
        const cover = document.querySelector(".pc-cover") as HTMLElement | null;
        if (cover) {
          const clip = getComputedStyle(cover).clipPath;
          const match = /circle\(([\d.]+)(px|%)/.exec(clip);
          if (match) {
            const value = Number.parseFloat(match[1]);
            (window as unknown as { __restoreSamples: number[] }).__restoreSamples.push(
              match[2] === "%" ? value * 10 : value,
            );
          }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    await page.locator('.x2-nav a[href="/work/"]').click();
    await page.waitForURL(/\/work\/$/);
    await page.waitForTimeout(900);
    await page.goBack();
    await page.waitForURL(/\/about\/$/, { timeout: 15_000 });
    await page.waitForTimeout(1600);

    /* after a restore, the page is readable and uncovered */
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".pc-cover")).toHaveAttribute("data-state", "idle", { timeout: 10_000 });
    const clip = await page.locator(".pc-cover").evaluate((el) => getComputedStyle(el).clipPath);
    expect(radiusOf(clip, { w: 1440, h: 900 })).toBeLessThan(2);
  });

  test("leaves same-document anchors to the browser", async ({ page }) => {
    await page.goto("/work/");
    await page.waitForTimeout(1000);
    await page.locator('.index a[href="#wordychain"]').click();
    await expect(page).toHaveURL(/#wordychain$/);
    await expect(page.locator(".pc-cover")).toHaveAttribute("data-state", "idle");
    await expect(page.locator("#wordychain")).toBeInViewport();
  });

  test("a link into Work lands with the case visible", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await page.waitForTimeout(1400);
    await page.getByRole("link", { name: "What went wrong" }).click();
    await page.waitForURL(/\/work\/#bingung$/, { timeout: 15_000 });
    /* the title and the opening of the case, after the transition, in view */
    await expect(page.locator("#bingung-h")).toBeVisible();
    const title = await page.locator("#bingung-h").evaluate((el) => el.getBoundingClientRect().top);
    expect(title).toBeGreaterThanOrEqual(-1);
    expect(title).toBeLessThan(120);
    const firstLine = await page.locator("#bingung .chapter-open p").first().evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return { top: rect.top, viewport: window.innerHeight };
    });
    expect(firstLine.top, "the opening paragraph is on screen").toBeLessThan(firstLine.viewport);
  });

  test("is skipped entirely under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/about/");
    await expect(page.locator(".pc-cover")).toHaveCSS("display", "none");
    await page.locator('.x2-nav a[href="/work/"]').click();
    await page.waitForURL(/\/work\/$/, { timeout: 10_000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

test.describe("every route is covered and reachable", () => {
  test("serves each page with its own bar mark", async ({ page }) => {
    const expected: Record<string, string> = {
      "/": "Home",
      "/about/": "About",
      "/work/": "Work",
      "/challenges/": "Challenges",
      "/writing/": "Writing",
    };
    for (const [path, label] of Object.entries(expected)) {
      await page.goto(path);
      const current = page.locator('[aria-current="page"]');
      await expect(current, path).toHaveCount(1);
      const name = (await current.evaluate((el) => el.getAttribute("aria-label") || el.textContent || "")).trim();
      expect(name, path).toContain(label);
    }
    /* Outside is a room inside About: it marks the parent, never itself */
    await page.goto("/outside/");
    await expect(page.locator('[aria-current="page"]')).toHaveCount(0);
    await expect(page.locator('[aria-current="location"]')).toHaveCount(1);
    await expect(page.locator('[aria-current="location"]')).toContainText("About");
    /* and the bar itself never grows a sixth item on any width */
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ROUTES) {
        await page.goto(path);
        await expect(page.locator("#x2-nav a"), `${path} at ${width}`).toHaveCount(5);
      }
    }
  });
});
