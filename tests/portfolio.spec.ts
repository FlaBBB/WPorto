import { expect, test } from "@playwright/test";

/**
 * The site is a set of documents behind one opening, in one night. These tests
 * hold the shell, the routes, the artwork each page promises, and the content
 * each route is responsible for, at the seam a visitor actually uses.
 */

const DOC_ROUTES = [
  { path: "/about/", label: "About" },
  { path: "/work/", label: "Work" },
  { path: "/challenges/", label: "Challenges" },
  { path: "/writing/", label: "Writing" },
];

const WRITEUP = "/writing/tcp1p-international-2024/";
const CHAPTERS = ["serial", "ida-ghidra-me", "nyann", "average-flag-checker", "wannaflag"];

test.describe("Cover", () => {
  test("is the cover: the name, the contents and the way in", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toContainText("Fikri");
    await expect(page.locator(".cover-enter")).toHaveAttribute("href", "/about/");
    await expect(page.locator(".cover-contents ul a")).toHaveCount(4);
    await expect(page.locator(".n-nav a")).toHaveCount(4);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://flab.my.id/",
    );
    await expect(page.locator("#loading-screen")).toHaveCount(0);
  });

  test("hands over to About from the cover", async ({ page }) => {
    await page.goto("/");
    await page.locator(".cover-enter").click();
    await expect(page).toHaveURL(/\/about\/$/, { timeout: 15_000 });
    await expect(page.getByRole("heading", { level: 1 })).toContainText("explain");
  });

  test("keeps the description and role visible on a narrow cover", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator(".cover-role")).toBeVisible();
    await expect(page.locator(".cover-lede")).toBeVisible();
    await expect(page.locator(".cover-lede")).toContainText("TypeScript");
  });
});

test.describe("Document shell", () => {
  for (const route of DOC_ROUTES) {
    test(`${route.label} renders the night shell and marks itself current`, async ({
      page,
    }) => {
      await page.goto(route.path);
      await expect(page.locator("html")).toHaveClass(/night/);
      await expect(page.locator(".n-nav a")).toHaveCount(4);
      const current = page.locator('.n-nav a[aria-current="page"]');
      await expect(current).toHaveCount(1);
      await expect(current).toContainText(route.label);
      await expect(page.locator(".n-brand")).toHaveAttribute("href", "/");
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

  test("keeps the night shell reachable on a narrow screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/about/");
    await expect(page.locator(".n-nav a")).toHaveCount(4);
    await expect(page.locator(".n-nav a").first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("keeps every route inside the viewport on a narrow screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const route of ["/", ...DOC_ROUTES.map((entry) => entry.path), WRITEUP]) {
      await page.goto(route);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `horizontal overflow on ${route}`).toBeLessThanOrEqual(1);
    }
  });
});

test.describe("About", () => {
  test("states the profile, its principles, and four places to look", async ({
    page,
  }) => {
    await page.goto("/about/");
    await expect(page.locator("h1")).toContainText("systems that explain themselves");
    await expect(page.locator(".panel")).toHaveCount(3);
    await expect(page.locator(".n-ledger > .n-record")).toHaveCount(4);
    await expect(page.locator(".n-record-links a")).toHaveCount(6);
    await expect(page.getByRole("heading", { name: "Where to find my work." })).toBeVisible();
  });

  test("keeps every destination visible without a disclosure", async ({ page }) => {
    await page.goto("/about/");
    await expect(page.locator(".n-record details")).toHaveCount(0);
    await expect(page.locator(".n-record-links a").first()).toBeVisible();
    await expect(
      page.locator('.n-record-links a[href="https://github.com/FlaBBB"]'),
    ).toHaveCount(1);
  });

  test("closes with the three text-first contact paths", async ({ page }) => {
    await page.goto("/about/");
    const links = page.locator(".portal-links a");
    await expect(links).toHaveCount(3);
    await expect(links.nth(0)).toHaveAttribute("href", /^https:\/\/github\.com\/FlaBBB/);
    await expect(links.nth(1)).toHaveAttribute("href", /^https:\/\/.*linkedin\.com/);
    await expect(links.nth(2)).toHaveAttribute("href", /^mailto:/);
  });

  test("closes on the door, with the four inks in place", async ({ page }) => {
    await page.goto("/about/");
    await expect(page.locator(".portal-title")).toContainText("talk");
    await expect(page.locator(".portal-links a")).toHaveCount(3);
  });
});

test.describe("Work", () => {
  test("lists the three repositories and draws a plate for each", async ({ page }) => {
    await page.goto("/work/");
    const panels = page.locator(".reel-item");
    await expect(panels).toHaveCount(3);
    await expect(page.locator(".reel-item .plate-slot img")).toHaveCount(3);
    for (let index = 0; index < 3; index += 1) {
      await expect(
        panels.nth(index).locator('a[href^="https://github.com/FlaBBB/"]'),
      ).toHaveCount(1);
    }
    await expect(page.locator(".reel-name").first()).toHaveText("WordyChain");
    await expect(page.locator(".spread-band ul a")).toHaveCount(3);
  });

  test("upgrades the reel to a pinned horizontal scroll", async ({ page }) => {
    await page.goto("/work/");
    await expect(page.locator(".reel")).toHaveClass(/reel--live/);
    const track = page.locator("[data-reel-track]");
    const before = await track.evaluate((el) => getComputedStyle(el).transform);
    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, 2400);
    });
    await page.waitForTimeout(700);
    const after = await track.evaluate((el) => getComputedStyle(el).transform);
    expect(after).not.toBe(before);
  });

  test("syncs reel anchors and keyboard focus without mutating sticky scrollLeft", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/work/");
    await expect(page.locator(".reel")).toHaveClass(/reel--live/);
    const sticky = page.locator(".reel-sticky");
    const jmc = page.locator("#jmc");
    const harness = page.locator("#harness");

    await page.locator('.spread-band a[href="#jmc"]').click();
    await expect
      .poll(async () => {
        const box = await jmc.boundingBox();
        return box ? Math.abs(Math.round(box.x)) : 9999;
      })
      .toBeLessThanOrEqual(2);
    expect(await sticky.evaluate((el) => el.scrollLeft)).toBe(0);

    // Tabbing / focusing an offscreen reel slide must sync window scroll, not sticky.scrollLeft.
    const harnessSource = harness.locator("a.n-link");
    await harnessSource.focus();
    await expect
      .poll(async () => {
        const box = await harness.boundingBox();
        return box ? Math.abs(Math.round(box.x)) : 9999;
      })
      .toBeLessThanOrEqual(2);
    expect(await sticky.evaluate((el) => el.scrollLeft)).toBe(0);

    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.locator(".reel")).not.toHaveClass(/reel--live/);
    const mobileTransform = await page
      .locator("[data-reel-track]")
      .evaluate((el) => el.style.transform);
    expect(mobileTransform).toBe("");
  });
});

test.describe("Challenges", () => {
  test("groups the twenty-two authored challenges under their events", async ({
    page,
  }) => {
    await page.goto("/challenges/");
    await expect(page.locator(".sheet-cell")).toHaveCount(22);
    await expect(page.locator(".sheet-group")).toHaveCount(8);
    await expect(page.locator(".sheet-event").first()).toBeVisible();
    await expect(page.locator('.n-diff[data-level="4"]')).toHaveCount(6);
    await expect(page.locator('a[href="https://github.com/FlaBBB/ctf-challenges"]')).toHaveCount(2);
    await expect(page.locator(".chal-map svg")).toBeVisible();
  });

  test("filters the set and keeps the group counts honest", async ({ page }) => {
    await page.goto("/challenges/");
    await page.getByRole("button", { name: /^Reverse/ }).click();
    await expect(page.locator(".sheet-cell:not([hidden])")).toHaveCount(15);
    await expect(page.locator(".sheet-group:not([hidden])")).toHaveCount(7);
    await expect(page.locator("[data-matrix-count]")).toHaveText("15 shown");
    await expect(page.locator(".sheet-group:not([hidden]) .n-event-meta").first()).toHaveText(
      "2 challenges",
    );
    await page.getByRole("button", { name: /^All/ }).click();
    await expect(page.locator(".sheet-cell:not([hidden])")).toHaveCount(22);
  });
});

test.describe("Writing", () => {
  test("lists the writeup and its five challenges as contents", async ({ page }) => {
    await page.goto("/writing/");
    await expect(page.locator(`.spread-band a[href="${WRITEUP}"]`)).toHaveCount(1);
    const chapters = page.locator(".cards .card");
    await expect(chapters).toHaveCount(5);
    const hrefs = await chapters.evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute("href")),
    );
    expect(hrefs).toEqual(CHAPTERS.map((slug) => `${WRITEUP}#${slug}`));
    await expect(page.locator(".writing-art img")).toBeVisible();
    await expect(
      page.locator(
        '.also a[href="https://hackmd.io/@FlaBBB/WU-CJ-International-24"]',
      ),
    ).toHaveCount(1);
    await expect(page.locator(".also")).toContainText("Cyber Jawara Internationals 2024");
  });

  test("reads one writeup as one investigation with five chapters", async ({
    page,
  }) => {
    await page.goto(WRITEUP);
    await expect(page.locator("#article-heading")).toBeVisible();
    await expect(page.locator(".article-cover .spread-band li")).toHaveCount(3);
    const chapters = page.locator(".n-chapters .n-chapter");
    await expect(chapters).toHaveCount(5);
    for (const slug of CHAPTERS) await expect(page.locator(`#${slug}`)).toHaveCount(1);
    await expect(chapters.first().locator('a[href^="https://medium.com/"]')).toHaveCount(1);
    await expect(page.locator(".article-cover-art img")).toBeVisible();
  });

  test("advances the reading line as the article is read", async ({ page }) => {
    await page.goto(WRITEUP);
    const bar = page.locator("[data-night-progress]");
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
    await expect(page.locator('.n-chapter-nav a[aria-current="true"]')).toContainText("SEH");
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("offers the door from the cover", async ({ page }) => {
    await page.goto("/");
    const entry = page.locator(".cover-enter");
    await expect(entry).toBeVisible();
    await expect(entry).toHaveAttribute("href", "/about/");
    await entry.click();
    await expect(page).toHaveURL(/\/about\/$/);
  });

  test("keeps the writeup contents and the shell", async ({ page }) => {
    await page.goto(WRITEUP);
    await expect(page.locator(".n-chapters .n-chapter")).toHaveCount(5);
    await expect(page.locator(".n-nav a")).toHaveCount(4);
  });

  test("keeps the About destinations and contact paths", async ({ page }) => {
    await page.goto("/about/");
    await expect(page.locator(".panel")).toHaveCount(3);
    await expect(page.locator(".portal-links a")).toHaveCount(3);
    await expect(page.locator(".n-ledger > .n-record")).toHaveCount(4);
    await expect(page.locator(".n-record-links a").first()).toBeVisible();
  });
});

test("answers unknown paths with the 404 page", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Nothing on this plate",
  );
  await expect(page.locator(".spread .n-link").first()).toBeVisible();
});
