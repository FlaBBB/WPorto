import { expect, test } from "@playwright/test";

/**
 * The site is a set of pages behind one opening. These tests hold the shell, the
 * routes and the content each one is responsible for, at the seam a visitor
 * actually uses: the built static output in a real browser.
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
    await expect(page.locator(".rail-nav")).toHaveCount(0);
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
    expect(html).not.toContain("shell-rail");
    expect(html).toContain("data-has-opening");
  });
});

test.describe("Document shell", () => {
  for (const route of DOC_ROUTES) {
    test(`${route.label} renders the rail and marks itself current`, async ({
      page,
    }) => {
      await page.goto(route.path);
      await expect(page.locator(".rail-nav a")).toHaveCount(4);
      const current = page.locator('.rail-nav a[aria-current="page"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveText(route.label);
      await expect(page.locator(".rail-mark")).toHaveAttribute("href", "/");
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

  test("keeps the rail navigation reachable on a narrow screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/about/");
    await expect(page.locator(".rail-nav a")).toHaveCount(4);
    await expect(page.locator(".rail-nav a").first()).toBeVisible();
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
    await expect(page.locator(".profile-principles > li")).toHaveCount(3);
    await expect(page.locator(".evidence-ledger details")).toHaveCount(6);
    await expect(page.locator(".evidence-ledger > li")).toHaveCount(6);
  });

  test("opens the evidence disclosure to the ledger", async ({ page }) => {
    await page.goto("/about/");
    const disclosure = page.locator("details.profile-evidence");
    await expect(disclosure).not.toHaveAttribute("open", "");
    const ledger = page.locator(".evidence-ledger");
    await expect(ledger).toBeHidden();
    await page.locator("details.profile-evidence > summary").click();
    await expect(disclosure).toHaveAttribute("open", "");
    await expect(ledger).toBeVisible();
  });

  test("carries three text-first contact paths", async ({ page }) => {
    await page.goto("/about/");
    const links = page.locator(".contact-paths a");
    await expect(links).toHaveCount(3);
    await expect(links.nth(0)).toHaveAttribute("href", /^https:\/\/github\.com\/FlaBBB/);
    await expect(links.nth(1)).toHaveAttribute("href", /^https:\/\/.*linkedin\.com/);
    await expect(links.nth(2)).toHaveAttribute("href", /^mailto:/);
  });
});

test.describe("Work", () => {
  test("lists the three source studies with their repositories", async ({
    page,
  }) => {
    await page.goto("/work/");
    const items = page.locator(".work-item");
    await expect(items).toHaveCount(3);
    for (let index = 0; index < 3; index += 1) {
      await expect(
        items.nth(index).locator('a[href^="https://github.com/FlaBBB/"]'),
      ).toHaveCount(1);
    }
    await expect(page.locator(".work-item-name").first()).toHaveText("WordyChain");
  });
});

test.describe("Challenges", () => {
  test("groups the twenty-two authored challenges under their events", async ({
    page,
  }) => {
    await page.goto("/challenges/");
    await expect(page.locator(".challenge-row")).toHaveCount(22);
    await expect(page.locator(".doc-section")).toHaveCount(8);
    await expect(page.locator(".doc-section h2").first()).toBeVisible();
    await expect(page.locator('.challenge-difficulty[data-level="Hard"]')).toHaveCount(6);
    await expect(page.locator('a[href="https://github.com/FlaBBB/ctf-challenges"]')).toHaveCount(1);
  });
});

test.describe("Writing", () => {
  test("lists the writeup and its five challenges as contents", async ({
    page,
  }) => {
    await page.goto("/writing/");
    await expect(page.locator(".writing-index-feature")).toHaveAttribute("href", WRITEUP);
    const chapters = page.locator(".writing-chapters > li");
    await expect(chapters).toHaveCount(5);
    const hrefs = await chapters
      .locator("a")
      .evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href")));
    expect(hrefs).toEqual(CHAPTERS.map((slug) => `${WRITEUP}#${slug}`));
  });

  test("reads one writeup as one investigation with five contents", async ({
    page,
  }) => {
    await page.goto(WRITEUP);
    await expect(page.locator("#article-heading")).toBeVisible();
    await expect(page.locator(".challenge-meta div")).toHaveCount(3);
    const challenges = page.locator(".article-body .challenge");
    await expect(challenges).toHaveCount(5);
    for (const slug of CHAPTERS) await expect(page.locator(`#${slug}`)).toHaveCount(1);
    await expect(
      challenges.first().locator('a[href^="https://medium.com/"]'),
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

  test("declares a sampled tone on every framed image", async ({ page }) => {
    await page.goto(WRITEUP);
    const figures = page.locator(".article-figure");
    expect(await figures.count()).toBeGreaterThan(0);
    await expect
      .poll(
        async () =>
          figures.evaluateAll((elements) =>
            elements.every(
              (element) =>
                element.dataset.tone === "light" || element.dataset.tone === "dark",
            ),
          ),
        { timeout: 10_000 },
      )
      .toBe(true);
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

  test("keeps the writeup contents and the rail", async ({ page }) => {
    await page.goto(WRITEUP);
    await expect(page.locator(".article-body .challenge")).toHaveCount(5);
    await expect(page.locator(".rail-nav a")).toHaveCount(4);
  });

  test("keeps the About evidence and contact paths", async ({ page }) => {
    await page.goto("/about/");
    await expect(page.locator(".profile-principles > li")).toHaveCount(3);
    await expect(page.locator(".contact-paths a")).toHaveCount(3);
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
