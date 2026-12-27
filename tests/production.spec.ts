import { expect, test, type Page } from "@playwright/test";
import { archive as challengeArchive, events as challengeEvents, repo, selected as challengeNotes } from "../src/data/challenges";

/**
 * Production acceptance · the five pages at the site root.
 *
 * This file replaces the parts of `portfolio.spec.ts` (the retired night-shell
 * design) that still describe the product, and adds the coverage the 5A root
 * suite did not have. Mapping of all 27 old tests is in notes/5b/TEST-MAP.md.
 *
 * Base URL: the repo's standard mechanism. `PLAYWRIGHT_BASE_URL` if set,
 * otherwise Playwright's own `webServer` (build + preview on 4321), so this
 * suite runs from `npm test` without depending on any hand-started port.
 */
const WRITEUP = "/writing/tcp1p-international-2024/";
const ROUTES = ["/", "/about/", "/work/", "/challenges/", "/writing/"];

async function expectMobileIndex(page: Page) {
  const links = page.locator("#m-index .m-idx");
  await expect(links).toHaveCount(6);
  expect(await links.evaluateAll(nodes => nodes.map(node => node.getAttribute("href"))))
    .toEqual([...ROUTES, "/outside/"]);
}

test.describe("navigation", () => {
  test("every page marks exactly its own room in the bar", async ({ page }) => {
    const rooms: [string, string][] = [
      ["/", "Fikri Muhammad Abdillah · Home"],
      ["/about/", "About"],
      ["/work/", "Work"],
      ["/challenges/", "Challenges"],
      ["/writing/", "Writing"],
    ];
    for (const [path, label] of rooms) {
      await page.goto(path);
      const current = page.locator('[aria-current="page"]');
      await expect(current, path).toHaveCount(1);
      const name = (await current.evaluate((el) => el.getAttribute("aria-label") || el.textContent || "")).trim();
      expect(name, `${path} marks its own room`).toContain(label);
      // Home is the wordmark; the other four are links in the nav.
      if (path === "/") await expect(current).toHaveClass(/x2-mark/);
      else await expect(current).toHaveAttribute("href", path);
    }
  });

  test("the skip link takes the first Tab and lands on #main", async ({ page }) => {
    for (const path of ROUTES) {
      await page.goto(path);
      await page.keyboard.press("Tab");
      const focused = await page.evaluate(() => ({
        cls: document.activeElement?.className ?? "",
        href: document.activeElement?.getAttribute("href"),
        visible: (document.activeElement?.getBoundingClientRect().top ?? -1) >= 0,
      }));
      expect(focused.cls, path).toContain("x2-skip");
      expect(focused.visible, `${path} skip link is visible when focused`).toBe(true);
      expect(focused.href, path).toBe("#main");
      await page.keyboard.press("Enter");
      await page.waitForURL(/#main$/, { timeout: 5000 });
      await expect(page.locator("main#main")).toBeFocused();
    }
  });

  test("the bar's links work in order, by keyboard", async ({ page }) => {
    await page.goto("/");
    // the first Tab is the skip link (covered by its own test); start after it
    await page.keyboard.press("Tab");
    const order: string[] = [];
    for (let i = 0; i < 7; i += 1) {
      await page.keyboard.press("Tab");
      order.push(await page.evaluate(() => {
        const el = document.activeElement;
        // the wordmark's accessible name is "<name> · Home"; the trailing role
        // is not part of the label we compare
        return (el?.getAttribute("aria-label") || el?.textContent || "").replace(/\s*·.*$/, "").trim();
      }));
    }
    expect(order).toEqual(["Fikri Muhammad Abdillah", "About", "Work", "Challenges", "Writing", "Outside", "Contact"]);
    // Enter on About really navigates: skip link, then the About link
    await page.goto("/");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.locator("#x2-nav a[href='/about/']")).toBeFocused();
    await page.keyboard.press("Enter");
    /*
      A keyboard navigation goes through the same page-change cover as a click,
      so it arrives rather than appearing instantly. The assertion is that it
      arrives, not that it arrives before the transition has run.
    */
    await page.waitForURL(/\/about\/$/, { timeout: 15_000 });
  });

  test("the contact block carries the address, a real mailto, and the profiles", async ({ page }) => {
    for (const path of ROUTES) {
      await page.goto(path);
      const footer = page.locator("#contact");
      await expect(footer.locator(".x2-contact-mail"), path).toHaveText("f12345ff67@gmail.com");
      await expect(footer.locator('.x2-contact-mail')).toHaveAttribute("href", "mailto:f12345ff67@gmail.com");
      await expect(footer.locator('a[href="https://github.com/FlaBBB"]')).toHaveCount(1);
      await expect(footer.locator('a[href="https://www.linkedin.com/in/fikri-flab/"]')).toHaveCount(1);
    }
  });
});

test.describe("calls to action", () => {
  test("Home · clicking “See the project” lands on /work/#bingung with the chapter in view", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "See the project" }).click();
    await page.waitForURL(/\/work\/#bingung$/, { timeout: 15_000 });
    await expect(page.locator("#bingung-h")).toBeVisible();
    const top = await page.locator("#bingung").evaluate((el) => el.getBoundingClientRect().top);
    expect(top, "chapter head is not clipped").toBeGreaterThanOrEqual(-1);
    expect(top, "chapter head lands at the top").toBeLessThan(80);
  });

  test("About · clicking “See dsh-turn-guard” lands on /work/#turn-guard with the case head in view", async ({ page }) => {
    await page.goto("/about/");
    // the recognition list names the current edition, not the superseded one
    await expect(page.locator("#recognition")).toContainText("GEMASTIK XIX");
    await expect(page.locator("#recognition")).toContainText("GEMASTIK XVII");
    await expect(page.locator("#recognition")).not.toContainText("GEMASTIK XII");
    await page.getByRole("link", { name: "See dsh-turn-guard" }).click();
    await page.waitForURL(/\/work\/#turn-guard$/, { timeout: 15_000 });
    await expect(page.locator("#guard-h")).toBeInViewport();
  });
});

test.describe("Work", () => {
  test("the index points at the five chapters, and each chapter has its source", async ({ page }) => {
    await page.goto("/work/");
    const index = page.locator("#jmc a");
    await expect(index).toHaveCount(5);
    expect(await index.evaluateAll((as) => as.map((a) => a.getAttribute("href")))).toEqual([
      "#bingung",
      "#turn-guard",
      "#discord-mcp",
      "#translator",
      "#wordychain",
    ]);
    await expect(page.locator("article.chapter")).toHaveCount(5);
    // sources, one per chapter
    await expect(page.locator('#bingung .refs a[href="https://github.com/FlaBBB/bingung-id/pull/23"]')).toHaveCount(1);
    await expect(page.locator('#turn-guard .refs a[href="https://github.com/FlaBBB/dsh-turn-guard"]')).toHaveCount(1);
    await expect(page.locator('#discord-mcp .refs a[href="https://github.com/FlaBBB/discord-mcp"]')).toHaveCount(1);
    await expect(page.locator('#translator .refs a[href="https://github.com/FlaBBB/twostrangers-translator"]')).toHaveCount(1);
    await expect(page.locator('#wordychain .refs a[href="https://github.com/FlaBBB/WordyChain"]')).toHaveCount(1);
    // the runtime path keeps the architecture's claim visible
    await expect(page.locator("#translator .route-step")).toHaveCount(4);
    await expect(page.locator("#translator .route-end")).toContainText("No request carries chat text");
    // tools & archive strip carries challenges, writing, and forks
    await expect(page.locator("#more .more-list a")).toHaveCount(4);
  });

  test("bingung.id toggles between Before and After views", async ({ page }) => {
    await page.goto("/work/");
    const box = page.locator("#bingung [data-visual-toggle]");
    await expect(box).toHaveAttribute("data-state", "before");
    await expect(box.locator('[data-toggle-panel="before"]')).toBeVisible();
    await expect(box.locator('[data-toggle-panel="after"]')).toBeHidden();
    await box.getByRole("button", { name: "After" }).click();
    await expect(box).toHaveAttribute("data-state", "after");
    await expect(box.locator('[data-toggle-panel="after"]')).toBeVisible();
    await expect(box.locator('[data-toggle-panel="before"]')).toBeHidden();
  });

  test("the guard demo follows the last task with keyboard input", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/work/#turn-guard");
    const task = page.getByRole("checkbox", { name: "Run the tests" });
    const steer = page.locator(".branch-open");
    const stop = page.locator(".branch-closed");
    await expect(task).not.toBeChecked();
    await expect(steer).toHaveCSS("stroke-width", "4px");
    await task.press("Space");
    await expect(task).toBeChecked();
    await expect(steer).toHaveCSS("stroke-width", "2px");
    await expect(stop).toHaveCSS("stroke-width", "4px");
  });

  test("the WordyChain chain is marked on both sides of every join", async ({ page }) => {
    await page.goto("/work/");
    const chain = page.locator("#wordychain ol.chain");
    await expect(chain).toHaveCount(1);
    await expect(chain).toHaveAttribute("data-mode", "medium");
    const marks = await chain.locator(".chain-word").evaluateAll((ns) => ns.map((n) => [...n.querySelectorAll("mark")].map((m) => m.textContent)));
    expect(marks).toEqual([["u"], ["u", "ang"], ["ang"]]);
    await expect(page.locator("#wordychain .chain-caption")).toHaveText("biru → u → uang → ang");
  });
});

test.describe("About", () => {
  test("experience timeline selects a role and updates the detail bar", async ({ page }) => {
    await page.goto("/about/");
    const rows = page.locator("[data-tl-row]");
    await expect(rows).toHaveCount(9);
    const smkn4 = rows.filter({ hasText: "SMK Negeri 4 Malang" });
    await smkn4.click();
    await expect(smkn4).toHaveAttribute("aria-pressed", "true");
    /* The one summary node moves into the active row's slot, so scope it there. */
    const detail = page.locator(
      "[data-tl-row][aria-pressed='true'] ~ [data-tl-slot] [data-tl-detail]",
    );
    await expect(detail).toContainText("SMK Negeri 4 Malang");
    await expect(detail).toBeVisible();
    await expect(detail).toContainText("Hybrid");
    await smkn4.press("Space");
    await expect(smkn4).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator("[data-tl-detail]")).toBeHidden();
    // Move the pointer off the timeline so scrolling to the last row does not trigger a hover preview.
    await page.mouse.move(0, 0);
    await rows.last().press("Enter");
    await expect(detail).toContainText("PT. Retgoo Sentris Informa");
    await expect(detail).toBeInViewport();
  });

  test("workflow labels stay on one line above the return arrow", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/about/#how-i-work");
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 701, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const positions = await page.locator(".wf-word").evaluateAll(words =>
        words.map(word => Math.round(word.getBoundingClientRect().top)));
      expect(positions).toHaveLength(3);
      expect(new Set(positions).size, String(width)).toBe(1);
    }
  });

  test("the opening names the person as type, with the alias origin in order and no raven", async ({ page }) => {
    await page.goto("/about/");
    await expect(page.locator("#name h1")).toHaveText(/^FIkri Muhammad Abdillah$/i);
    const origin = page.locator("#name .alias-origin");
    await expect(origin).toBeVisible();
    /* printed as text, not carried by an image */
    await expect(origin.locator("img")).toHaveCount(0);
    const text = (await origin.textContent()) ?? "";
    const typed = text.indexOf("FIaB");
    const read = text.indexOf("FlaB");
    expect(typed, "the typed spelling is printed").toBeGreaterThanOrEqual(0);
    expect(read, "the read spelling is printed").toBeGreaterThanOrEqual(0);
    expect(typed, "the typed spelling comes first").toBeLessThan(read);
    /* the raven plate is gone, both the element and the asset */
    await expect(page.locator("#name .raven")).toHaveCount(0);
    await expect(page.locator('#name img[src*="raven"]')).toHaveCount(0);
  });

  test("Outside work is a visual teaser that hands over to its own page", async ({ page }) => {
    await page.goto("/about/");
    await expect(page.locator("#outside h2")).toHaveCount(1);
    await expect(page.locator("#outside h2")).toHaveText("Outside work");
    await expect(page.locator("#outside h3")).toHaveCount(0);
    await expect(page.locator("#outside .outside-lede")).toBeVisible();
    await expect(page.locator("#outside .outside-body")).toBeVisible();
    await expect(page.locator('#outside .outside-more a[href="/outside/"]')).toHaveCount(1);
    await expect(page.locator('#outside .outside-more a[href="/outside/"]')).toContainText("Music, books & games");
    await expect(page.locator("#outside .collage img")).toHaveCount(5);
    await expect(page.locator("#outside")).toHaveCount(1);
  });

  test("the collage carries the five current covers, none of the warnet, and they load", async ({ page }) => {
    await page.goto("/about/");
    const covers = page.locator("#outside .collage img");
    await expect(covers).toHaveCount(5);
    const srcs = await covers.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("src") ?? ""));
    expect(new Set(srcs).size, "each asset appears once").toBe(5);
    expect(srcs.sort()).toEqual([
      "/art/outside/frieren.webp",
      "/art/outside/mata.webp",
      "/art/outside/multo.webp",
      "/art/outside/omn.webp",
      "/art/outside/subtitle.webp",
    ]);
    await expect(page.locator('#outside .collage img[src*="warnet"]')).toHaveCount(0);
    /* lazy images only fetch once the collage reaches the viewport */
    await page.locator("#outside .collage").scrollIntoViewIfNeeded();
    await expect(page.locator("#outside .collage")).toBeInViewport();
    await expect
      .poll(
        async () =>
          covers.evaluateAll(
            (nodes) =>
              nodes.filter((n) => (n as HTMLImageElement).complete && (n as HTMLImageElement).naturalWidth > 0).length,
          ),
        { timeout: 10_000 },
      )
      .toBe(5);
  });

  test("About fits without overflow on the phone and keeps the desktop teaser at both sides of the breakpoint", async ({ page }) => {
    await page.goto("/about/");
    // As in the Outside resize test, use the width WebKit actually queries.
    const gutter = await page.evaluate(() =>
      matchMedia(`(width: ${innerWidth}px)`).matches ? 0 : innerWidth - document.documentElement.clientWidth,
    );
    for (const width of [390, 700, 701, 1440]) {
      await page.setViewportSize({ width: width + gutter, height: 900 });
      await page.goto("/about/#outside");
      expect(await page.evaluate(w => matchMedia(`(width: ${w}px)`).matches, width)).toBe(true);
      if (width <= 700) {
        const mobile = page.locator('.m-page[data-m-page="about"]');
        await expect(mobile).toBeVisible();
        await expect(mobile.locator(".m-bio")).toBeVisible();
        expect(await mobile.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        continue;
      }
      const teaser = page.locator("#outside");
      await expect(teaser.locator("h2")).toBeInViewport();
      const link = teaser.locator('.outside-more a[href="/outside/"]');
      await link.scrollIntoViewIfNeeded();
      await expect(link).toBeInViewport();
      expect(await teaser.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("Challenges", () => {
  test("mobile challenge filters keep notes and direct source links accessible", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/challenges/");
    const rows = page.locator("[data-m-challenge]:visible");
    for (const [category, count] of Object.entries({ Reverse: 16, Pwn: 3, Chain: 2, Web: 1, All: 22 })) {
      const filter = page.locator(`[data-m-filter="${category}"]`);
      await filter.click();
      await expect(filter).toHaveAttribute("aria-pressed", "true");
      await expect(rows).toHaveCount(count);
      await expect(page.locator("[data-m-filter-count]")).toHaveText(`${count} of 22`);
    }
    await expect(page.locator(".m-event:visible h2")).toHaveText(challengeEvents);
    await expect(page.locator(".m-event details")).toHaveCount(0);
    const links = page.locator("a[data-m-challenge]:visible");
    await expect(links).toHaveCount(21);
    await expect(links.first()).toHaveAccessibleName(/OhNoo.*View on GitHub/);
    const sources = challengeArchive.flatMap(entry => entry.url ? [entry.url] :
      entry.dir ? [`${repo.href}/tree/HEAD/${entry.dir}`] : []);
    expect(await links.evaluateAll(nodes => nodes.map(node => node.getAttribute("href")))).toEqual(sources);
    const sizes = await links.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().height));
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
    expect(sizes[0]).toBeLessThanOrEqual(50);
    const offline = page.locator("[data-m-challenge]:not(a)");
    await expect(offline).toHaveCount(1);
    await expect(offline).toContainText("myBrainIsNotBraining");
    await expect(offline).toContainText("No public link");
    for (const note of challengeNotes) {
      const row = rows.filter({ hasText: note.name });
      await expect(row.locator(".m-challenge-note")).toBeVisible();
      await expect(row).toContainText(note.line);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  });

  test("three selected are told apart from the 22 in the archive", async ({ page }) => {
    await page.goto("/challenges/");
    await expect(page.locator(".selected section")).toHaveCount(3);
    await expect(page.locator(".archive a, .archive .archive-row")).toHaveCount(22);
    await expect(page.locator(".archive a")).toHaveCount(21);
    await expect(page.locator(".archive > section")).toHaveCount(9);
    // every linked archive row names its verified public repository directory
    const hrefs = await page.locator(".archive a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
    expect(
      hrefs.every(
        (h) =>
          h.startsWith("https://github.com/FlaBBB/ctf-challenges/tree/") ||
          h.startsWith("https://github.com/jonscafe/wreckit-7-qual/tree/"),
      ),
    ).toBe(true);
  });
});

test.describe("Writing", () => {
  test("the complete list stays here and every row opens a local page", async ({ page }) => {
    await page.goto("/writing/");
    await expect(page.locator(".index-row")).toHaveCount(2);
    await expect(page.locator(".feature-link")).toHaveAttribute(
      "href",
      "/writing/tcp1p-international-2024/",
    );

    const hrefs = await page
      .locator(".index-row")
      .evaluateAll((rows) => rows.map((row) => row.getAttribute("href") ?? ""));
    expect(hrefs).toEqual([
      "/writing/tcp1p-international-2024/",
      "/writing/cyber-jawara-internationals-2024/",
    ]);
    for (const href of hrefs) expect(href.startsWith("/writing/")).toBe(true);

    // no reading CTA leaves the site for a writing platform
    await expect(page.locator('a[href^="https://medium.com/"]')).toHaveCount(0);
    await expect(page.locator('a[href^="https://hackmd.io/"]')).toHaveCount(0);
  });

  test("a writeup opens from the featured link and returns to the list", async ({ page }) => {
    await page.goto("/writing/");
    await page.locator(".feature-link").click();
    await page.waitForURL(/\/writing\/tcp1p-international-2024\/$/, { timeout: 10_000 });
    await expect(page.locator("h1")).toHaveText("Writeup RE TCP1P International 2024");
    await expect(page.locator(".prose h2")).toHaveCount(5);
    await page.locator('.article-foot a[href="/writing/"]').click();
    await page.waitForURL(/\/writing\/$/, { timeout: 10_000 });
    await expect(page.locator("h1")).toHaveText("CTF writeups");
  });

  test("the second writeup is a full local article too", async ({ page }) => {
    const res = await page.goto("/writing/cyber-jawara-internationals-2024/");
    expect(res?.status()).toBe(200);
    await expect(page.locator("h1")).toHaveText("Writeup Cyber Jawara Internationals'24");
    await expect(page.locator(".prose h2")).toHaveCount(6);
    await expect(page.locator(".chapter-rail a")).toHaveCount(6);
    await expect(page.locator('a[href^="https://hackmd.io/"]')).toHaveCount(0);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("every page still shows its content, routes and contact", async ({ page }) => {
    for (const path of ROUTES) {
      await page.goto(path);
      await expect(page.locator("h1"), path).toHaveCount(1);
      await expect(page.locator("#contact"), path).toHaveCount(1);
      await expect(page.locator('#contact a[href="mailto:f12345ff67@gmail.com"]').first(), path).toBeVisible();
      await expect(page.locator("#x2-nav a:visible"), path).toHaveCount(6);
      await expect(page.locator('#contact a[href="/outside/"]'), path).toBeVisible();
    }
  });

  test("the article and the 404 keep working without scripts", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(WRITEUP);
    await expect(page.locator("h1")).toHaveCount(1);
    const res = await page.goto("/this-page-does-not-exist/");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("404 Page not found.");
    await page.getByRole("link", { name: "Back home" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.locator("[data-m-home-title]")).toBeVisible();
  });

  test("the phone index and footer open routes without scripts", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/");
    await expect(page.locator(".m-rail")).toBeVisible();
    await expect(page.locator(".m-rail-folio")).toHaveText("01/06");
    await page.locator(".m-rail").click();
    await expect(page).toHaveURL(/#m-index$/);
    await expect(page.locator("#m-index")).toBeVisible();
    await expectMobileIndex(page);
    await page.locator("[data-m-index-close]").click();
    await expect(page.locator("#m-index")).toBeHidden();
    await page.goto("/#contact");
    const outside = page.locator('#contact a[href="/outside/"]');
    await expect(outside).toBeInViewport();
    await outside.click();
    await expect(page).toHaveURL("/outside/");
  });
});

test.describe("small screens", () => {
  for (const [w, h] of [[320, 640], [390, 844], [700, 800], [701, 800]] as const) {
    test(`${w}px stays inside the viewport and keeps its routes`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      for (const path of ROUTES) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        expect(overflow, `${path} overflow at ${w}`).toBeLessThanOrEqual(1);
        if (w <= 700) {
          await expect(page.locator(".m-rail"), `${path} SPINE rail at ${w}`).toBeVisible();
          await expect(page.locator("#m-index"), `${path} mobile index at ${w}`).toHaveCount(1);
        } else {
          await expect(page.locator("#x2-nav a").last(), `${path} contact reachable at ${w}`).toBeVisible();
        }
      }
      // the long-form article uses the same shell as the list
      await page.goto(WRITEUP);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `${WRITEUP} overflow at ${w}`).toBeLessThanOrEqual(1);
      if (w <= 700) {
        await expect(page.locator(".m-readbar"), `article readbar removed at ${w}`).toHaveCount(0);
        await expect(page.locator(".m-editions [data-m-index-open]"), `article index control at ${w}`).toBeVisible();
        await expect(page.locator(".article-head [data-m-toc-open]"), `article chapters control at ${w}`).toBeVisible();
      } else {
        await expect(page.locator(".x2-nav a").first(), `article nav reachable at ${w}`).toBeVisible();
      }
    });
  }

  test("320px article keeps index and chapters inline, and each listing wraps alone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(WRITEUP);
    await expect(page.locator(".m-readbar")).toHaveCount(0);
    const index = page.locator(".m-editions [data-m-index-open]");
    const chapters = page.locator(".article-head [data-m-toc-open]");
    await expect(index).toBeVisible();
    await expect(chapters).toBeVisible();

    await index.click();
    await expect(page.locator("#m-index")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#m-index")).toBeHidden();
    await chapters.click();
    await expect(page.locator("#m-toc")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#m-toc")).toBeHidden();

    // Each expanded listing carries its own wrap control, and it moves only that pre.
    // Keep the same locator after the toggle changes data-wrap.
    const block = page.locator('.codeblock[data-minimized="false"]:visible').first();
    const pre = block.locator(".cb-pre");
    const wrap = block.locator(".cb-actions [data-m-wrap]");
    const wrapped = page.locator('.cb-pre[data-wrap="true"]');
    const before = await wrapped.count();
    await expect(wrap).toHaveCount(1);
    await expect(wrap).toBeVisible();
    await expect(wrap).toHaveAttribute("aria-pressed", "false");
    await wrap.click();
    await expect(wrap).toHaveAttribute("aria-pressed", "true");
    await expect(pre).toHaveAttribute("data-wrap", "true");
    await expect(wrapped).toHaveCount(before + 1);
    await wrap.click();
    await expect(wrap).toHaveAttribute("aria-pressed", "false");
    await expect(pre).toHaveAttribute("data-wrap", "false");
    await expect(wrapped).toHaveCount(before);

    // Both triggers are inline: once deep in the article they leave the viewport.
    await page.locator(".prose h2").nth(3).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(1200);
    await expect(index).not.toBeInViewport();
    await expect(chapters).not.toBeInViewport();
  });

  test("Home keeps the garden plate clear of the opener and the Selected work CTA above the fold", async ({ page }) => {
    for (const width of [320, 390, 700]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      const plate = page.locator(".m-home-plate");
      await expect(plate).toBeVisible();
      await expect(plate.locator("img")).toHaveAttribute("src", "/art/x/garden-hero-720.webp");
      for (const scale of [100, 200]) {
        const layout = await page.evaluate(async (size) => {
          document.documentElement.style.fontSize = size + "%";
          await document.fonts.ready;
          const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
          const plateBox = box(".m-home-plate");
          const title = box(".m-opener-title");
          return {
            gap: title.top - plateBox.bottom,
            overflow: document.documentElement.scrollWidth - innerWidth,
          };
        }, scale);
        expect(layout.gap, width + "px at " + scale + "%").toBeGreaterThanOrEqual(0);
        expect(layout.overflow, width + "px at " + scale + "%").toBeLessThanOrEqual(1);
      }
    }
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    await expect(page.locator("[data-m-home-title]")).toBeVisible();
    await expect(page.locator(".m-opener-role")).toBeVisible();
    await expect(page.locator(".m-opener .m-cta")).toBeInViewport({ ratio: 1 });
  });

  test("About plate heading stays intact at narrow phone widths", async ({ page }) => {
    for (const width of [320, 354, 355, 390, 419, 420, 499, 500]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/about/");
      const heading = page.locator(".m-profile-title .m-h1");
      await expect(heading).toHaveText("About.");
      const data = await heading.evaluate(async (el) => {
        document.documentElement.style.fontSize = "200%";
        await document.fonts.ready;
        const node = el.firstChild;
        if (!node || node.nodeType !== Node.TEXT_NODE) throw new Error("Expected a plain text heading");
        const range = document.createRange();
        range.setStart(node, 0);
        range.setEnd(node, node.textContent?.length ?? 0);
        const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0);
        return {
          lines: new Set(rects.map((r) => Math.round(r.top))).size,
          spill: el.scrollWidth - el.clientWidth,
          pageOverflow: document.documentElement.scrollWidth - innerWidth,
        };
      });
      expect(data.lines, width + "px heading lines").toBe(1);
      expect(data.spill, width + "px heading overflow").toBeLessThanOrEqual(1);
      expect(data.pageOverflow, width + "px page overflow").toBeLessThanOrEqual(1);
    }
  });

  test("doubled text does not push the page sideways", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const path of ROUTES) {
      await page.goto(path);
      await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
      await page.waitForTimeout(100);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `${path} at 200% text`).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("routes and metadata", () => {
  test("every internal link the pages carry resolves", async ({ page, request }) => {
    const seen = new Set<string>();
    for (const route of [...ROUTES, WRITEUP]) {
      await page.goto(route);
      const hrefs = await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
      for (const href of hrefs) {
        const path = href.split("#")[0];
        if (!path || seen.has(path)) continue;
        seen.add(path);
        const res = await request.get(path);
        expect(res.status(), `GET ${path} linked from ${route}`).toBeLessThan(400);
      }
    }
    expect(seen.size).toBeGreaterThan(ROUTES.length);
  });

  test("each page carries its own canonical and social preview", async ({ page }) => {
    for (const path of [...ROUTES, "/outside/", WRITEUP]) {
      await page.goto(path);
      const meta = await page.evaluate(() => ({
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
        ogUrl: document.querySelector('meta[property="og:url"]')?.getAttribute("content"),
        ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content"),
        ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute("content"),
        desc: document.querySelector('meta[name="description"]')?.getAttribute("content"),
        robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "",
      }));
      expect(meta.canonical, path).toBe(`https://flab.my.id${path}`);
      expect(meta.ogUrl, path).toBe(meta.canonical);
      expect(meta.ogTitle, path).toBeTruthy();
      expect(meta.desc, path).toBeTruthy();
      expect(meta.ogImage, path).toMatch(/^https:\/\/flab\.my\.id\//);
      if (process.env.PREVIEW_BUILD === "1") {
        expect(meta.robots, `${path} in preview`).toMatch(/noindex/i);
      } else {
        expect(meta.robots, `${path} in production`).not.toMatch(/noindex/i);
      }
    }
  });

  test("a review route is not served", async ({ page }) => {
    const res = await page.goto("/x2c/");
    expect(res?.status()).toBe(404);
  });

  test("unknown paths answer 404", async ({ page }) => {
    const res = await page.goto("/this-page-does-not-exist/");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("404 Page not found.");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
    await expect(page.locator(".x2-bar [aria-current]")).toHaveCount(0);
    const main = page.getByRole("main");
    const home = main.getByRole("link", { name: "Back home" });
    const work = main.getByRole("link", { name: "View work" });
    await expect(home).toHaveAttribute("href", "/");
    await expect(work).toHaveAttribute("href", "/work/");
    await main.locator(".missing img").evaluate((image: HTMLImageElement) => image.decode());
    for (const width of [320, 390, 701, 1440]) {
      await page.setViewportSize({ width, height: width === 320 ? 640 : 844 });
      await expect(home).toBeInViewport({ ratio: 1 });
      await expect(work).toBeInViewport({ ratio: 1 });
      if (width <= 700) {
        await expectMobileIndex(page);
        await expect(page.locator("#m-chrome [aria-current], .m-idx[data-current], .m-rail-folio")).toHaveCount(0);
        const recovery = main.locator(".m-missing a");
        await expect(recovery).toHaveText(["Back home", "View work", "Browse writing"]);
        expect(await recovery.evaluateAll(nodes => nodes.map(node => node.getAttribute("href"))))
          .toEqual(["/", "/work/", "/writing/"]);
        const writing = main.getByRole("link", { name: "Browse writing" });
        await writing.scrollIntoViewIfNeeded();
        await expect(writing).toBeInViewport({ ratio: 1 });
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    }
    await home.focus();
    await page.keyboard.press("Tab");
    await expect(work).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/work\/$/);
  });
});
