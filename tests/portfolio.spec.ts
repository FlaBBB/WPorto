import { expect, test } from "@playwright/test";

/**
 * The site is a set of documents behind one opening. These tests hold the
 * shell, the routes, and the content each route is responsible for, at the seam
 * a visitor actually uses: the built page in a real browser.
 *
 * The document shell is the spine (`d-nav`, `doc-mark`) and the page; the
 * opening keeps its own shell and is tested in `sculpture.spec.ts`.
 */

const DOC_ROUTES = [
  { path: "/about/", label: "About" },
  { path: "/work/", label: "Work" },
  { path: "/challenges/", label: "Challenges" },
  { path: "/writing/", label: "Writing" },
];

const WRITEUP = "/writing/tcp1p-international-2024/";
const CHAPTERS = ["serial", "ida-ghidra-me", "nyann", "average-flag-checker", "wannaflag"];

test.describe("Opening", () => {
  test("is the mark, the door, and nothing else", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Open the portfolio" })).toBeVisible();
    await expect(page.locator(".d-nav")).toHaveCount(0);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://flab.my.id/",
    );
  });

  test("hands over to About when the mark is clicked", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open the portfolio" }).click();
    await expect(page).toHaveURL(/\/about\/$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1 })).toContainText("explain");
  });

  test("ships the loading screen and no rail in the static HTML", async ({
    request,
  }) => {
    const html = await (await request.get("/")).text();
    expect(html).toContain('id="loading-screen"');
    expect(html).not.toContain("d-spine");
    expect(html).toContain("data-has-opening");
  });
});

test.describe("Document shell", () => {
  for (const route of DOC_ROUTES) {
    test(`${route.label} renders the spine and marks itself current`, async ({
      page,
    }) => {
      await page.goto(route.path);
      await expect(page.locator(".d-nav a")).toHaveCount(4);
      const current = page.locator('.d-nav a[aria-current="page"]');
      await expect(current).toHaveCount(1);
      await expect(current).toContainText(route.label);
      await expect(page.locator(".doc-mark")).toHaveAttribute("href", "/");
      await expect(page.locator("h1")).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        "href",
        `https://flab.my.id${route.path}`,
      );
    });
  }

  test("serves every internal link the pages carry", async ({ page, request }) => {
    const seen = new Set<string>();
    for (const route of ["/", ...DOC_ROUTES.map((entry) => entry.path)]) {
      await page.goto(route);
      const hrefs = await page
        .locator('a[href^="/"]')
        .evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href") ?? ""));
      for (const href of hrefs) {
        const path = href.split("#")[0];
        if (!path || seen.has(path)) continue;
        seen.add(path);
        const response = await request.get(path);
        expect(response.status(), `GET ${path} linked from ${route}`).toBeLessThan(400);
      }
    }
    expect(seen.size).toBeGreaterThan(DOC_ROUTES.length);
  });

  test("keeps the spine reachable on a narrow screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/about/");
    await expect(page.locator(".d-nav a")).toHaveCount(4);
    await expect(page.locator(".d-nav a").first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe("About", () => {
  test("states the profile, its principles, and six evidence records", async ({
    page,
  }) => {
    await page.goto("/about/");
    await expect(page.locator("h1")).toContainText("systems that explain themselves");
    await expect(page.locator(".d-principles > .d-principle")).toHaveCount(3);
    await expect(page.locator(".d-record details")).toHaveCount(6);
    await expect(page.locator(".d-ledger > .d-record")).toHaveCount(6);
  });

  test("opens one evidence record at a time", async ({ page }) => {
    await page.goto("/about/");
    const records = page.locator(".d-record details");
    await expect(records.first()).toHaveAttribute("open", "");
    await expect(records.nth(1)).not.toHaveAttribute("open", "");
    await records.nth(1).locator("summary").click();
    await expect(records.nth(1)).toHaveAttribute("open", "");
    await expect(records.first()).not.toHaveAttribute("open", "");
  });

  test("carries three text-first contact paths", async ({ page }) => {
    await page.goto("/about/");
    const links = page.locator(".d-contact-links a");
    await expect(links).toHaveCount(3);
    await expect(links.nth(0)).toHaveAttribute("href", /^https:\/\/github\.com\/FlaBBB/);
    await expect(links.nth(1)).toHaveAttribute("href", /^https:\/\/.*linkedin\.com/);
    await expect(links.nth(2)).toHaveAttribute("href", /^mailto:/);
  });
});

test.describe("Work", () => {
  test("lists the three repositories and their plates", async ({ page }) => {
    await page.goto("/work/");
    await expect(page.locator(".d-work-row")).toHaveCount(3);
    const plates = page.locator(".d-project");
    await expect(plates).toHaveCount(3);
    for (let index = 0; index < 3; index += 1) {
      await expect(
        plates.nth(index).locator('a[href^="https://github.com/FlaBBB/"]'),
      ).toHaveCount(1);
    }
    await expect(page.locator(".d-work-row-name").first()).toHaveText("WordyChain");
  });

  test("answers the pointer over the index with the project plate", async ({
    page,
  }) => {
    await page.goto("/work/");
    const preview = page.locator("[data-work-preview]");
    await expect(preview).toHaveAttribute("data-shown", "false");
    await page.locator(".d-work-row").nth(1).hover();
    await expect(preview).toHaveAttribute("data-shown", "true");
    await expect(preview.locator('img[data-active="true"]')).toHaveAttribute(
      "src",
      /jmc\.webp$/,
    );
  });
});

test.describe("Challenges", () => {
  test("groups the twenty-two authored challenges under their events", async ({
    page,
  }) => {
    await page.goto("/challenges/");
    await expect(page.locator(".d-challenge")).toHaveCount(22);
    await expect(page.locator(".d-event")).toHaveCount(8);
    await expect(page.locator(".d-event .d-event-name").first()).toBeVisible();
    await expect(page.locator('.d-diff[data-level="4"]')).toHaveCount(6);
    await expect(page.locator('a[href="https://github.com/FlaBBB/ctf-challenges"]')).toHaveCount(2);
  });

  test("filters the set and keeps the group counts honest", async ({ page }) => {
    await page.goto("/challenges/");
    await page.getByRole("button", { name: /^Reverse/ }).click();
    await expect(page.locator(".d-challenge:not([hidden])")).toHaveCount(15);
    await expect(page.locator(".d-event:not([hidden])")).toHaveCount(7);
    await expect(page.locator("[data-matrix-count]")).toHaveText("15 shown");
    await expect(page.locator(".d-event:not([hidden]) .d-event-meta").first()).toHaveText(
      "2 challenges",
    );
    await page.getByRole("button", { name: /^All/ }).click();
    await expect(page.locator(".d-challenge:not([hidden])")).toHaveCount(22);
  });
});

test.describe("Writing", () => {
  test("lists the writeup and its five challenges as contents", async ({ page }) => {
    await page.goto("/writing/");
    await expect(page.locator(".d-feature-title a")).toHaveAttribute("href", WRITEUP);
    const chapters = page.locator(".d-contents .d-chapter-row");
    await expect(chapters).toHaveCount(5);
    const hrefs = await chapters.evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute("href")),
    );
    expect(hrefs).toEqual(CHAPTERS.map((slug) => `${WRITEUP}#${slug}`));
  });

  test("reads one writeup as one investigation with five chapters", async ({
    page,
  }) => {
    await page.goto(WRITEUP);
    await expect(page.locator("#article-heading")).toBeVisible();
    await expect(page.locator(".d-article-facts > div")).toHaveCount(3);
    const chapters = page.locator(".d-chapters .d-chapter");
    await expect(chapters).toHaveCount(5);
    for (const slug of CHAPTERS) await expect(page.locator(`#${slug}`)).toHaveCount(1);
    await expect(
      chapters.first().locator('a[href^="https://medium.com/"]'),
    ).toHaveCount(1);
  });

  test("advances the reading line as the article is read", async ({ page }) => {
    await page.goto(WRITEUP);
    const bar = page.locator("[data-reading-progress]");
    const scale = () =>
      bar.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).a);
    expect(await scale()).toBeLessThan(0.05);
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect.poll(scale).toBeGreaterThan(0.5);
  });

  test("marks the chapter being read in the rail", async ({ page }) => {
    await page.goto(WRITEUP);
    await page.locator("#wannaflag").scrollIntoViewIfNeeded();
    await expect(
      page.locator('.d-chapter-nav a[aria-current="true"]'),
    ).toContainText("SEH");
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("offers the static entry from the opening", async ({ page }) => {
    await page.goto("/");
    const entry = page.locator(".opening-entry");
    await expect(entry).toBeVisible();
    await expect(entry).toHaveAttribute("href", "/about/");
    await entry.click();
    await expect(page).toHaveURL(/\/about\/$/);
  });

  test("keeps the writeup contents and the spine", async ({ page }) => {
    await page.goto(WRITEUP);
    await expect(page.locator(".d-chapters .d-chapter")).toHaveCount(5);
    await expect(page.locator(".d-nav a")).toHaveCount(4);
  });

  test("keeps the About evidence and contact paths", async ({ page }) => {
    await page.goto("/about/");
    await expect(page.locator(".d-principles > .d-principle")).toHaveCount(3);
    await expect(page.locator(".d-contact-links a")).toHaveCount(3);
    await expect(page.locator(".d-record details")).toHaveCount(6);
  });
});

test("answers unknown paths with the 404 page", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Nothing here after hours.",
  );
  await expect(page.locator(".return-link")).toBeVisible();
});
