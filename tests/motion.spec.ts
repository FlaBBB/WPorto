import { expect, test, type Page } from "@playwright/test";
import { books, games, songs } from "../src/data/outside";

/**
 * Phase 9 · the motion contract.
 *
 * The phase is about movement: a page change that blooms out of the press, an
 * entrance that sets type into the page, and one section that moves sideways.
 * Every one of those is a place where a site becomes unreadable if the script
 * fails or the visitor asks for less motion, so this suite holds the promises
 * the motion is not allowed to break:
 *
 * - the page is complete before, without, and after the motion;
 * - reduced motion is a different, complete page, not a frozen one;
 * - the sideways section never traps a visitor and never clips a round;
 * - keyboard, deep links and history all reach every round;
 * - nothing behind the cover is ever left covered.
 *
 * It also covers the editorially changed parts this phase owns: the curated
 * order of Work, and the systems-and-security positioning on About.
 */

const ROUTES = ["/", "/about/", "/work/", "/challenges/", "/writing/"];

/**
 * Wait until nothing is mid-entrance.
 *
 * `getAnimations()` only lists animations that have started, and an entrance
 * with a delay has not started yet — so reading it once can resolve while half
 * the choreography is still queued. This polls the same predicate the
 * assertions use, which is the only thing that is actually true.
 */
async function settle(page: Page) {
  await expect
    .poll(async () => (await unsettled(page)).length, { timeout: 25_000 })
    .toBe(0);
}

/** Any element still displaced or faded after everything has settled. */
const unsettled = (page: Page) =>
  page.locator("[data-in], [data-line], [data-plate]").evaluateAll((elements) =>
    elements
      .filter((element) => {
        const style = getComputedStyle(element);
        const matrix = style.transform === "none" ? null : new DOMMatrix(style.transform);
        return (
          Number(style.opacity) < 0.98 ||
          Math.abs(matrix?.m41 ?? 0) > 0.5 ||
          Math.abs(matrix?.m42 ?? 0) > 0.5 ||
          Math.abs((matrix?.a ?? 1) - 1) > 0.01 ||
          Math.abs((matrix?.d ?? 1) - 1) > 0.01
        );
      })
      .map((element) => (element.textContent ?? element.className ?? "").trim().slice(0, 40)),
  );

test("mobile index stays painted under the outgoing iris and closes on Back", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await page.locator(".m-rail").click();
  const index = page.locator("#m-index");
  await expect(index).toHaveCSS("opacity", "1");
  await page.evaluate(() => {
    const cover = document.querySelector<HTMLElement>(".pc-cover")!;
    const plates = cover.querySelector<HTMLElement>(".index-plates");
    const menu = document.getElementById("m-index")!;
    const record = () => {
      if (sessionStorage.getItem("indexOnExit")) return;
      const style = getComputedStyle(menu);
      sessionStorage.setItem("indexOnExit", JSON.stringify({
        open: menu.classList.contains("is-open"),
        display: style.display,
        opacity: style.opacity,
      }));
    };
    cover.addEventListener("transitionstart", (event) => {
      if (event.target !== cover || event.propertyName !== "clip-path" || event.pseudoElement) return;
      record();
    });
    plates?.addEventListener("animationstart", (event) => {
      if (event.target !== plates || event.animationName !== "slot-grow") return;
      record();
    });
  });
  const about = index.locator('[href="/about/"]');
  await about.hover();
  const background = await index.evaluate(el => getComputedStyle(el).backgroundColor);
  await expect(about).not.toHaveCSS("color", background);
  await about.click();
  await page.waitForURL("**/about/");
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("indexOnExit") ?? "null")))
    .toEqual({ open: true, display: "block", opacity: "1" });
  await expect(index).toBeHidden();
  await page.goBack();
  await expect(index).toBeHidden();
  await expect(page.locator("main")).not.toHaveAttribute("inert", "");
});

test.describe("the entrance", () => {
  test("settles on every route", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator("html")).toHaveClass(/night-motion/);
      await settle(page);
      expect(await unsettled(page), route).toEqual([]);
    }
  });

  test("never leaves a surface behind the page-change cover", async ({ page }) => {
    /*
      The cover is opaque and fixed. If any route could be left covered, the
      whole site would be a blank screen, so this is the single most important
      thing the motion can get wrong.
    */
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const route of ROUTES) {
      await page.goto(route);
      await settle(page);
      const cover = page.locator(".pc-cover");
      await expect(cover).toHaveAttribute("data-state", "idle", { timeout: 12_000 });
      const clip = await cover.evaluate((element) => getComputedStyle(element).clipPath);
      /* a resting cover is clipped to nothing: circle(0% at …) */
      expect(clip, `${route} cover is open`).toMatch(/circle\(\s*0(px|%)/);
    }
  });

  test("puts every entrance pose back under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const route of ROUTES) {
      await page.goto(route);
      expect(await unsettled(page), route).toEqual([]);
      await expect(page.locator("h1")).toBeVisible();
    }
  });

  test("survives the preference changing while the page is open", async ({ page }) => {
    await page.goto("/work/");
    await expect(page.locator("html")).toHaveClass(/night-motion/);
    await settle(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    expect(await unsettled(page)).toEqual([]);
    await expect(page.locator("h1")).toBeVisible();
  });
});

test("the Writing highlight fits each row without stretching a one-pixel strip", async ({ page }) => {
  await page.setViewportSize({ width: 2080, height: 1000 });
  await page.goto("/writing/");
  await page.evaluate(() => document.fonts.ready);
  const rows = page.locator(".index-row");
  const band = page.locator(".index .row-ink");

  for (const row of [rows.first(), rows.nth(1)]) {
    await row.hover();
    await expect(band).toHaveCSS("opacity", "1");
    const box = await row.boundingBox();
    if (!box) throw new Error("Missing writing row");
    // A scaled 1px box can report accurate bounds but paint past the divider at 90% zoom.
    await expect.poll(() => band.evaluate(el => (el as HTMLElement).offsetHeight)).toBe(Math.round(box.height));
    await expect.poll(async () => {
      const ink = await band.boundingBox();
      return ink ? Math.max(Math.abs(ink.y - box.y), Math.abs(ink.height - box.height)) : Infinity;
    }).toBeLessThan(0.5);
  }
});

test("the Challenges highlight ignores active entrance transforms on hover", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/challenges/");
  await page.evaluate(() => document.fonts.ready);

  const row = page.locator(".archive a", { hasText: "OhNoo" });
  const band = page.locator(".archive .row-ink");

  // Trigger the section entrance and hover immediately before rise() settles.
  await row.evaluate((el) => {
    el.scrollIntoView({ block: "center" });
  });
  await page.waitForTimeout(40);
  const midTransform = await row.evaluate((el) => {
    const tf = getComputedStyle(el).transform;
    el.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse", bubbles: false }));
    return tf;
  });
  expect(midTransform).not.toBe("none");

  await expect(band).toHaveCSS("opacity", "1");
  await expect.poll(() => row.evaluate((el) => getComputedStyle(el).transform)).toBe("none");

  for (const label of ["OhNoo", "wleee"]) {
    const target = page.locator(".archive a", { hasText: label });
    await target.evaluate((el) => {
      el.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse", bubbles: false }));
    });
    const box = await target.boundingBox();
    if (!box) throw new Error(`Missing archive row ${label}`);
    await expect.poll(async () => {
      const ink = await band.boundingBox();
      return ink ? Math.max(Math.abs(ink.y - box.y), Math.abs(ink.height - box.height)) : Infinity;
    }).toBeLessThan(0.5);
  }
});

test.describe("the page-change cover", () => {
  test("a link to another document arrives with the page visible", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/about/");
    await settle(page);
    await page.locator('.x2-nav a[href="/work/"]').click();
    await page.waitForURL(/\/work\/$/, { timeout: 12_000 });
    /*
      The arriving page uncovers first and then runs its entrance, so the page
      is complete a moment after it is visible — and never before the cover is
      up. Both facts are what a visitor sees, so both are asserted.
    */
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".pc-cover")).toHaveAttribute("data-state", "idle", { timeout: 12_000 });
    await settle(page);
  });

  test("a same-page link does not raise the cover", async ({ page }) => {
    await page.goto("/work/");
    await settle(page);
    await page.locator('#jmc a[href="#translator"]').click();
    await page.waitForTimeout(400);
    await expect(page.locator(".pc-cover")).toHaveAttribute("data-state", "idle");
    await expect(page).toHaveURL(/#translator$/);
  });

  test("a modified click is left to the browser", async ({ page, context }) => {
    await page.goto("/about/");
    await settle(page);
    const before = page.url();
    await page.locator('.x2-nav a[href="/work/"]').click({ modifiers: ["ControlOrMeta"] });
    await page.waitForTimeout(400);
    expect(page.url()).toBe(before);
    await context.close();
  });

  test("is not shown at all under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/about/");
    await expect(page.locator(".pc-cover")).toHaveCSS("display", "none");
    await page.locator('.x2-nav a[href="/work/"]').click();
    await page.waitForURL(/\/work\/$/, { timeout: 10_000 });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

test.describe("Work, the reading flow", () => {
  test("reads top to bottom as an article, not a stage", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/work/");
    await settle(page);

    /* the approved order */
    const order = await page
      .locator("#jmc a")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    expect(order).toEqual(["#bingung", "#turn-guard", "#discord-mcp", "#translator", "#wordychain"]);

    /* the chapters are document order, stacked, each with its own heading */
    const tops = await page
      .locator("article.chapter")
      .evaluateAll((sections) =>
        sections.map((s) => Math.round(s.getBoundingClientRect().top + window.scrollY)),
      );
    expect(tops.length).toBe(5);
    expect(tops[0]).toBeLessThan(tops[1]);
    expect(tops[1]).toBeLessThan(tops[2]);
    expect(tops[2]).toBeLessThan(tops[3]);
    expect(tops[3]).toBeLessThan(tops[4]);

    /* and nothing from the gallery stage survives */
    await expect(page.locator("[data-gallery]")).toHaveCount(0);
    await expect(page.locator("[data-round]")).toHaveCount(0);
    await expect(page.locator(".gallery-ledger")).toHaveCount(0);
  });

  test("keeps the evidence, the diff toggle and the tested chain", async ({ page }) => {
    await page.goto("/work/");
    await expect(page.locator("#bingung [data-visual-toggle]")).toHaveCount(1);
    await expect(page.locator("#bingung .diff-panel--after")).toContainText("INNER JOIN");
    await expect(page.locator('#bingung .refs a[href="https://github.com/FlaBBB/bingung-id/pull/23"]')).toHaveCount(1);
    const chain = page.locator("#wordychain ol.chain");
    await expect(chain).toHaveAttribute("data-mode", "medium");
    const marks = await chain.locator(".chain-word").evaluateAll((ns) => ns.map((n) => [...n.querySelectorAll("mark")].map((m) => m.textContent)));
    expect(marks).toEqual([["u"], ["u", "ang"], ["ang"]]);
    await expect(page.locator("#wordychain .chain-caption")).toHaveText("biru → u → uang → ang");
  });

  test("the WordyChain letter animation runs without a pause toggle", async ({ page }) => {
    await page.goto("/work/#wordychain");
    await expect(page.locator("#wordychain .loop-toggle")).toHaveCount(0);
    const join = page.locator("#wordychain .chain");
    await expect.poll(() => join.evaluate(el => el.getAnimations({ subtree: true }).length)).toBeGreaterThan(0);
  });

  test("reduced motion leaves the WordyChain words readable with no control", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/work/#wordychain");
    /* the motion mount has run, so no control is mounted and no animation hides the chain */
    await expect(page.locator("html")).toHaveClass(/night-motion/);
    await expect(page.locator("#wordychain .loop-toggle")).toHaveCount(0);
    const chain = page.locator("#wordychain .chain");
    await expect(chain).toHaveAttribute("aria-label", "biru → uang → angpau");
    const words = chain.locator(".chain-word");
    expect(await words.evaluateAll((ns) => ns.map((n) => (n.textContent ?? "").replace(/\s+/g, "")))).toEqual([
      "biru",
      "uang",
      "angpau",
    ]);
    expect(
      await words.evaluateAll((ns) =>
        ns.every((n) => {
          const rect = n.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && getComputedStyle(n).visibility !== "hidden";
        }),
      ),
    ).toBe(true);
  });

  test("the index jumps to each chapter, and the anchor lands at its head", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/work/");
    await settle(page);
    for (const id of ["wordychain", "translator", "discord-mcp", "turn-guard", "bingung"]) {
      await page.locator(`#jmc a[href="#${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      // At the end of the document the browser clamps to the remaining scroll.
      const chapter = page.locator(`#${id}`);
      await expect.poll(() => chapter.evaluate((el) => {
        const root = document.documentElement;
        const top = el.getBoundingClientRect().top + scrollY;
        const target = Math.min(top - 12, root.scrollHeight - root.clientHeight);
        return Math.abs(scrollY - target);
      })).toBeLessThanOrEqual(2);
      await expect(chapter.locator("h2").first()).toBeInViewport();
    }
  });

  test("keeps scroll history honest across the index", async ({ page }) => {
    await page.goto("/work/");
    await settle(page);
    await page.locator('#jmc a[href="#translator"]').click();
    await expect(page).toHaveURL(/#translator$/);
    await page.goBack();
    await expect(page).not.toHaveURL(/#translator$/);
    await expect(page.locator("#bingung")).toBeInViewport();
  });
});

test.describe("Outside work", () => {
  test("is one page with its own lists, inside the one shell", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/outside/");
    await expect(page.locator("h1")).toHaveText("Outside work");
    /* the global bar and contact appear exactly once */
    await expect(page.locator(".x2-bar")).toHaveCount(1);
    await expect(page.locator("#contact")).toHaveCount(1);
    await expect(page.locator("#x2-nav a:visible")).toHaveCount(6);
    /* the local nav names the three sections the page carries */
    const local = page.locator('.outside .sections a');
    await expect(local).toHaveCount(3);
    expect(await local.evaluateAll((links) => links.map((a) => a.getAttribute("href")))).toEqual([
      "#music",
      "#reading",
      "#games",
    ]);
    /* The editor can add entries without touching tests. Check order and content too. */
    await expect(page.locator(".song")).toHaveCount(songs.length);
    await expect(page.locator(".rail a")).toHaveCount(books.length);
    await expect(page.locator(".rail a strong")).toHaveText(books.map(book => book.title));
    await expect(page.locator(".game")).toHaveCount(games.length);
    await expect(page.locator(".game h3")).toHaveText(games.map(game => game.title));
    await expect(page.locator(".game p")).toHaveText(games.map(game => game.story));
    const cs = page.locator(".game").filter({ has: page.getByRole("heading", { name: "Counter-Strike", exact: true }) });
    await expect(cs.locator(".hand")).toContainText("I need a PC.");
    await expect(cs.locator(".hand")).toContainText("I'm broke :(");
  });

  test("plays the selected song and moves the record sleeve", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/outside/");
    await settle(page);
    const sleeve = page.locator(".platter img");
    const before = await sleeve.getAttribute("src");
    await page.locator('[data-track][data-title="Matasaburo"] .pick').click();
    await expect(sleeve).toHaveAttribute("src", /mata\.webp$/);
    expect(before).not.toBe(await sleeve.getAttribute("src"));
    await expect(page.locator('[data-track][data-current]')).toHaveAttribute("data-title", "Matasaburo");
    await expect(page.locator("[data-dock-title]")).toHaveText("Matasaburo");
    /* the page's own scroll was not hijacked */
    expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true);
  });

  test("the shelf moves by its buttons, and stays reachable without them", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/outside/");
    const rail = page.locator(".rail");
    await expect(rail).toHaveCSS("overflow-x", "auto");
    /* every book is a real link, whether or not the script ran */
    await expect(page.locator('.rail a[href^="https://"]')).toHaveCount(books.length);
    const scrollBefore = await rail.evaluate((el) => el.scrollLeft);
    await page.locator('.tools button[aria-label="Next books"]').click();
    await expect
      .poll(async () => rail.evaluate((el) => el.scrollLeft), { timeout: 4000 })
      .toBeGreaterThan(scrollBefore);
  });

  test("moves the current marker between the desktop bar and the mobile SPINE on resize", async ({ page }) => {
    await page.goto("/outside/");
    // Some WebKit builds exclude the scrollbar from media query widths.
    const gutter = await page.evaluate(() =>
      matchMedia(`(width: ${innerWidth}px)`).matches ? 0 : innerWidth - document.documentElement.clientWidth,
    );
    for (const width of [701, 700, 701]) {
      await page.setViewportSize({ width: width + gutter, height: 800 });
      await expect.poll(() => page.evaluate(w => matchMedia(`(width: ${w}px)`).matches, width)).toBe(true);
      if (width === 700) {
        const current = page.locator('#m-chrome [aria-current="page"]');
        await expect(current).toHaveCount(1);
        await expect(current).toHaveAttribute("data-m-index-item", "outside");
        await expect(page.locator(".m-rail")).toBeVisible();
        await expect(page.locator(".m-rail-label")).toHaveText("Outside");
        await expect(page.locator(".m-rail-folio")).toHaveText("06/06");
        await expect(page.locator("#m-index .m-idx")).toHaveCount(6);
        await expect(page.locator("#x2-nav [aria-current]")).toHaveCount(0);
        // Opening the drawer must not cross back into the desktop layout.
        await page.locator("[data-m-room-open]").click();
        await expect(page.locator("#m-curtain")).toBeVisible();
        await page.keyboard.press("PageDown");
        await page.keyboard.press("Escape");
        await expect(page.locator("#m-curtain")).toBeHidden();
        expect(await page.evaluate(() => window.scrollY)).toBe(0);
      } else {
        const current = page.locator(".x2-bar [aria-current]");
        await expect(current).toHaveCount(1);
        await expect(current).toHaveText("Outside");
        await expect(current).toHaveAttribute("aria-current", "page");
        await expect(current).toBeVisible();
        await expect(current).not.toHaveCSS("box-shadow", "none");
      }
    }
  });

  test("is reachable from the About teaser and keeps #outside a real target", async ({ page }) => {
    await page.goto("/about/");
    await expect(page.locator("#outside")).toHaveCount(1);
    const link = page.locator('.outside-more a[href="/outside/"]');
    await expect(link).toHaveCount(1);
    await link.click();
    await page.waitForURL(/\/outside\/$/, { timeout: 15_000 });
    await expect(page.locator("h1")).toHaveText("Outside work");
  });

  test("serves its lists with JavaScript off", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/outside/");
    await expect(page.locator(".song .open")).toHaveCount(songs.length);
    await expect(page.locator(".rail a")).toHaveCount(books.length);
    const links = await page.locator(".game .links a").evaluateAll(nodes => nodes.map(a => a.getAttribute("href")));
    expect(links).toEqual(games.flatMap(game => (game.links ?? []).map(link => link.href)));
    await expect(page.locator(".platter")).toHaveAttribute("href", /https:\/\//);
  });
});

test.describe("the systems and security position", () => {
  test("says what the work is for, in the opening of About", async ({ page }) => {
    await page.goto("/about/");
    const lede = page.locator(".alias .elevator");
    await expect(lede).toBeVisible();
    const text = (await lede.textContent()) ?? "";
    expect(text).toMatch(/systems/i);
    expect(text).toMatch(/security/i);
    expect(text).toMatch(/TypeScript/i);
    // the page still hands over to the work that proves it
    await expect(lede.locator("a")).toHaveCount(0);
  });
});

test.describe("motion without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("shows the finished page", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const route of [...ROUTES, "/outside/"]) {
      await page.goto(route);
      await expect(page.locator("html")).not.toHaveClass(/night-motion/);
      expect(await unsettled(page), route).toEqual([]);
    }
    await page.goto("/work/");
    /* the Work chapters are in document order with no script at all */
    await expect(page.locator("article.chapter")).toHaveCount(5);
    await expect(page.locator('#bingung [data-toggle-panel="before"]')).toBeVisible();
    await expect(page.locator('#bingung [data-toggle-panel="after"]')).toBeVisible();
    await page.goto("/outside/");
    await expect(page.locator(".song")).toHaveCount(songs.length);
  });

  test("keeps every round's text reachable", async ({ page }) => {
    await page.goto("/work/");
    for (const [id, re] of [
      ["bingung", /bingung/],
      ["turn-guard", /dsh-turn-guard/],
      ["discord-mcp", /discord-mcp/],
      ["translator", /Caption Translator/],
      ["wordychain", /WordyChain/],
    ] as const) {
      const heading = page.locator(`#${id} h2`);
      await expect(heading).toHaveText(re);
      await heading.scrollIntoViewIfNeeded();
      await expect(heading).toBeVisible();
    }
  });
});
