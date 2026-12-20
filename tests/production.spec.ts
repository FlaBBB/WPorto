import { expect, test } from "@playwright/test";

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

test.describe("navigation", () => {
  test("every page marks exactly its own room in the bar", async ({ page }) => {
    const rooms: [string, string][] = [
      ["/", "Fikri Muhammad Abdillah — Home"],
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
        // the wordmark's accessible name is "<name> — Home"; the trailing role
        // is not part of the label we compare
        return (el?.getAttribute("aria-label") || el?.textContent || "").replace(/\s*—.*$/, "").trim();
      }));
    }
    expect(order.slice(0, 6)).toEqual(["Fikri Muhammad Abdillah", "About", "Work", "Challenges", "Writing", "Contact"]);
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
  for (const [label, linkText] of [["Home", "What went wrong"], ["About", "What went wrong with the map"]] as const) {
    test(`${label} · clicking “${linkText}” lands on /work/#bingung with the chapter in view`, async ({ page }) => {
      await page.goto(label === "Home" ? "/" : "/about/");
      // A real click, not href-then-goto: this is the path a visitor takes.
      await page.getByRole("link", { name: linkText }).click();
      await page.waitForURL(/\/work\/#bingung$/, { timeout: 15_000 });
      await expect(page.locator("#bingung-h")).toBeVisible();
      /*
        The chapter arrives at the top of the viewport, as it did in 8C: Work is
        one vertical document again, so a hash lands where a hash lands.
      */
      const top = await page.locator("#bingung").evaluate((el) => el.getBoundingClientRect().top);
      expect(top, "chapter head is not clipped").toBeGreaterThanOrEqual(-1);
      expect(top, "chapter head lands at the top").toBeLessThan(80);
    });
  }
});

test.describe("Work", () => {
  test("the index points at the three chapters, and each chapter has its source", async ({ page }) => {
    await page.goto("/work/");
    const index = page.locator("#jmc a");
    await expect(index).toHaveCount(3);
    expect(await index.evaluateAll((as) => as.map((a) => a.getAttribute("href")))).toEqual(["#bingung", "#wordychain", "#harness"]);
    await expect(page.locator("article.chapter")).toHaveCount(3);
    // sources, one per chapter
    await expect(page.locator('#bingung .refs a[href="https://github.com/FlaBBB/bingung-id/pull/23"]')).toHaveCount(1);
    await expect(page.locator('#wordychain .refs a[href="https://github.com/FlaBBB/WordyChain"]')).toHaveCount(1);
    await expect(page.locator('#harness .refs a[href="https://github.com/FlaBBB/harness-agentic-sdlc"]')).toHaveCount(1);
    // the old JMC entry still resolves to the index
    await expect(page.locator("#jmc")).toHaveCount(1);
    await expect(page.locator("#jmc a")).toHaveCount(3);
  });

  test("the WordyChain chain is marked on both sides of every join", async ({ page }) => {
    await page.goto("/work/");
    const chain = page.locator("#wordychain ol.chain");
    await expect(chain).toHaveCount(1);
    await expect(chain).toHaveAttribute("data-mode", "medium");
    const marks = await chain.locator(".chain-word").evaluateAll((ns) => ns.map((n) => [...n.querySelectorAll("mark")].map((m) => m.textContent)));
    expect(marks).toEqual([["u"], ["u", "ang"], ["ang"]]);
    await expect(page.locator("#wordychain .chain-caption")).toHaveText(
      "The game picked u from biru, then ang from uang. The number of letters can change each turn.",
    );
  });
});

test.describe("About", () => {
  test("Outside work is a teaser that hands over to its own page", async ({ page }) => {
    await page.goto("/about/");
    /*
      The lists live on /outside/. About says enough to be worth the click: a
      lede, one paragraph, and exactly one way through. The old four
      sub-headings are gone with the archive they introduced.
    */
    await expect(page.locator("#outside h2")).toHaveCount(1);
    await expect(page.locator("#outside h2")).toHaveText("Outside work");
    await expect(page.locator("#outside h3")).toHaveCount(0);
    await expect(page.locator("#outside .outside-lede")).toBeVisible();
    await expect(page.locator("#outside .outside-body")).toBeVisible();
    const more = page.locator('#outside a[href="/outside/"]');
    await expect(more).toHaveCount(1);
    await expect(more).toContainText("Music, books & games");
    // #outside is still a real, linkable target
    await expect(page.locator("#outside")).toHaveCount(1);
  });

  test("Outside work uses one decorative portrait with a responsive crop", async ({ page }) => {
    const dir = "/art/x/figure/";
    const widths = [384, 640, 800, 1152];
    const paths = widths.map((w) => dir + 'portrait-' + w + '.webp');
    for (const width of [390, 700, 701, 1440]) {
      await test.step(width + "px", async () => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto("/about/");
        const img = page.locator("#outside .outside-art img");
        await expect(img).toHaveCount(1);
        await expect(img).toHaveAttribute("alt", "");
        await expect(img).toHaveAttribute("src", dir + "portrait-800.webp");
        await expect(img).toHaveAttribute("width", "1152");
        await expect(img).toHaveAttribute("height", "1440");
        const set = (await img.getAttribute("srcset")) ?? "";
        expect(set.split(",").map((s) => s.trim().replace(/\s+/g, " "))).toEqual(
          paths.map((path, i) => path + " " + widths[i] + "w"),
        );
        await expect(img).toHaveCSS("object-fit", "cover");
        await expect(img).toHaveCSS("object-position", width <= 700 ? "50% 20%" : "46% 22%");
        await img.scrollIntoViewIfNeeded();
        /*
          The plate settles with an entrance transform, and that entrance is a
          delayed Web Animation: it does not exist in `getAnimations()` until
          its delay elapses, so "nothing is running" can be true while it is
          still queued. Wait for it by name instead — the module's entrance is
          the only thing that scales this figure, and `fill: backwards` hands it
          over to the printed state the moment it finishes.
        */
        await expect
          .poll(
            async () =>
              page.evaluate(() => {
                const figure = document.querySelector("#outside .outside-art");
                if (!figure) return "missing";
                const running = document
                  .getAnimations()
                  .filter((a) => a.effect instanceof KeyframeEffect)
                  .filter((a) => {
                    const target = (a.effect as KeyframeEffect).target;
                    return target instanceof Element && figure.contains(target);
                  })
                  .filter((a) => a.playState === "running");
                return running.length;
              }),
            { timeout: 12_000, intervals: [100] },
          )
          .toBe(0);
        /*
          …and then one more turn of the clock, because the entrance's delay is
          scheduled against the reveal, which the module starts after the cover.
          A short settle is cheaper than guessing where that lands.
        */
        await page.waitForTimeout(900);
        const actual = await img.evaluate(async (node: HTMLImageElement) => {
          await node.decode();
          const rect = node.getBoundingClientRect();
          return {
            path: new URL(node.currentSrc).pathname,
            loaded: node.complete && node.naturalWidth > 0 && node.naturalHeight > 0,
            width: rect.width,
            height: rect.height,
          };
        });
        expect(actual.loaded).toBe(true);
        expect(paths).toContain(actual.path);
        expect(actual.width).toBeGreaterThan(0);
        const expected = width <= 700 ? Math.min(actual.width * 5 / 6, 360) : actual.width * 5 / 4;
        expect(Math.abs(actual.height - expected)).toBeLessThanOrEqual(1);
      });
    }
  });
});

test.describe("Challenges", () => {
  test("three selected are told apart from the 22 in the archive", async ({ page }) => {
    await page.goto("/challenges/");
    await expect(page.locator(".selected section")).toHaveCount(3);
    await expect(page.locator(".archive a")).toHaveCount(22);
    await expect(page.locator(".archive > section")).toHaveCount(8);
    // every archive row names its repository directory
    const hrefs = await page.locator(".archive a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
    expect(hrefs.every((h) => h.startsWith("https://github.com/FlaBBB/ctf-challenges/tree/"))).toBe(true);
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
      // the four routes and the wordmark are plain links, so they work
      await expect(page.locator("#x2-nav a"), path).toHaveCount(5);
    }
  });

  test("the article and the 404 keep working without scripts", async ({ page }) => {
    await page.goto(WRITEUP);
    await expect(page.locator("h1")).toHaveCount(1);
    const res = await page.goto("/this-page-does-not-exist/");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Nothing on this plate");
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
        await expect(page.locator("#x2-nav a").last(), `${path} contact reachable at ${w}`).toBeVisible();
      }
      // the long-form article uses the same shell as the list
      await page.goto(WRITEUP);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `${WRITEUP} overflow at ${w}`).toBeLessThanOrEqual(1);
      await expect(page.locator(".x2-nav a").first(), `article nav reachable at ${w}`).toBeVisible();
    });
  }

  test("Home leaves space between the jacket and both lines of content", async ({ page }) => {
    for (const width of [320, 390, 700]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      const jacket = page.locator(".tease img");
      await expect(jacket).toHaveAttribute("src", "/art/x/jacket.webp");
      await jacket.scrollIntoViewIfNeeded();
      await jacket.evaluate(async (img: HTMLImageElement) => { await img.decode(); });
      for (const scale of [100, 200]) {
        const gaps = await page.locator(".tease").evaluate(async (section, size) => {
          document.documentElement.style.fontSize = size + "%";
          await document.fonts.ready;
          const edge = section.querySelector("img")!.getBoundingClientRect().right;
          return ["p:first-of-type", "a.x2-cta"].map((selector) =>
            section.querySelector(selector)!.getBoundingClientRect().left - edge);
        }, scale);
        expect(Math.min(...gaps), width + "px at " + scale + "%").toBeGreaterThanOrEqual(14);
      }
    }
  });

  test("Outside work keeps both words intact when text doubles", async ({ page }) => {
    for (const width of [320, 354, 355, 390, 419, 420, 499, 500]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/about/");
      const heading = page.locator("#outside h2");
      await expect(heading).toHaveText("Outside work");
      const normal = await heading.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
      const data = await heading.evaluate(async (el) => {
        document.documentElement.style.fontSize = "200%";
        await document.fonts.ready;
        /* the line is wrapped in its own mask now, so read the text inside it */
        const node = el.querySelector("[data-line]")?.firstChild ?? el.firstChild;
        if (!node || node.nodeType !== Node.TEXT_NODE) throw new Error("Expected a plain text heading");
        const lines = Array.from((node.textContent ?? "").matchAll(/\S+/g), (word) => {
          const range = document.createRange();
          range.setStart(node, word.index!);
          range.setEnd(node, word.index! + word[0].length);
          const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0);
          return new Set(rects.map((r) => Math.round(r.top))).size;
        });
        return { lines, font: parseFloat(getComputedStyle(el).fontSize), spill: el.scrollWidth - el.clientWidth };
      });
      expect(data.font, width + "px font").toBeGreaterThanOrEqual(normal * 2 - 0.1);
      expect(data.lines, width + "px word fragments").toEqual([1, 1]);
      expect(data.spill, width + "px heading overflow").toBeLessThanOrEqual(1);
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
    for (const path of [...ROUTES, WRITEUP]) {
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
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Nothing on this plate");
    await expect(page.locator(".spread .n-link").first()).toBeVisible();
  });
});
