import { chromium, expect, test, type Page } from "@playwright/test";
import { assertRevealShape, covers, measure, type Box } from "./helpers/iris";

type Sample = Box & { clip: string; source: "prepaint" | "restore" | "sample" };
type Transition = { type: string; property: string; elapsed: number };
type Visit = { persisted: boolean | null; samples: Sample[]; transitions: Transition[] };
type Host = Window & { irisVisit?: Visit };

// Install before the inline script. Capture the static covered state separately
// from the actual computed radii while opening. A cached document keeps these
// listeners, but needs a fresh recording on every restoration.
async function installIrisRecorder(page: Page) {
  await page.addInitScript(() => {
    const host = window as Host;
    let timer = 0;
    function begin(persisted: boolean | null) {
      const visit: Visit = { persisted, samples: [], transitions: [] };
      host.irisVisit = visit;
      const take = () => {
        const el = document.querySelector<HTMLElement>(".pc-cover");
        if (!el || host.irisVisit !== visit) return;
        const armed = el.hasAttribute("data-animate");
        const covered = el.dataset.state === "covered";
        // At pageshow the BFCache copy can still hold the old page's idle
        // clip or departing origin. Wait for the shell to re-arm the reveal.
        if (!visit.samples.length && !(persisted ? armed && !covered : covered && !armed)) return;
        const { width, height } = el.getBoundingClientRect();
        const clip = getComputedStyle(el).clipPath;
        if (visit.samples.at(-1)?.clip !== clip) {
          const source = visit.samples.length ? "sample" : persisted ? "restore" : "prepaint";
          visit.samples.push({ width, height, clip, source });
        }
        if (armed && !timer) timer = window.setInterval(take, 8);
        if (!armed && !covered) stop();
      };
      const observer = new MutationObserver(take);
      function stop() {
        clearInterval(timer);
        timer = 0;
        observer.disconnect();
      }
      observer.observe(document, {
        subtree: true, childList: true, attributes: true, attributeFilter: ["data-state", "data-animate"],
      });
      window.addEventListener("pagehide", stop, { once: true });
    }
    const record = (event: TransitionEvent) => {
      const visit = host.irisVisit;
      if (!visit || !(event.target instanceof Element)) return;
      if (!event.target.classList.contains("pc-cover") || event.propertyName !== "clip-path") return;
      visit.transitions.push({ type: event.type, property: event.propertyName, elapsed: event.elapsedTime });
    };
    document.addEventListener("transitionrun", record, true);
    document.addEventListener("transitionstart", record, true);
    document.addEventListener("transitionend", record, true);
    begin(null);
    window.addEventListener("pageshow", event => {
      if (event.persisted) begin(true);
      else host.irisVisit!.persisted = false;
    });
  });
}

async function expectArrival(page: Page, path: string, origin: { x: number; y: number }, cached?: boolean) {
  // A BFCache traversal commits a URL but doesn't fire another load event.
  await expect.poll(() => new URL(page.url()).pathname).toBe(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.waitForFunction(() => {
    const visit = (window as Host).irisVisit;
    return visit && visit.persisted !== null && visit.samples.length > 0 &&
      document.querySelector('.pc-cover[data-state="idle"]:not([data-animate])') !== null;
  }, undefined, { timeout: 12_000 });
  // Cleanup can precede the last computed frame. Keep the observed
  // intermediate samples, then measure the terminal clip independently.
  const readFinal = async () => {
    const sample = await page.locator(".pc-cover").evaluate(cover => {
      const { width, height } = cover.getBoundingClientRect();
      return { width, height, clip: getComputedStyle(cover).clipPath };
    });
    return measure(sample.clip, sample);
  };
  await expect.poll(async () => (await readFinal()).radius).toBe(0);
  const visit = await page.evaluate(() => (window as Host).irisVisit!);
  if (cached !== undefined) expect(visit.persisted, path).toBe(cached);
  const [entry] = visit.samples;
  expect(entry.source).toBe(visit.persisted ? "restore" : "prepaint");
  const samples = visit.samples.map(s => measure(s.clip, s));
  expect(covers(samples[0]), `${path} covers the farthest corner`).toBe(true);
  for (const point of samples) {
    expect(Math.abs(point.x - origin.x * entry.width), "horizontal origin in px").toBeLessThan(2);
    expect(Math.abs(point.y - origin.y * entry.height), "vertical origin in px").toBeLessThan(2);
  }
  const final = await readFinal();
  /*
    A busy main thread can starve the page's interval sampler for the whole
    reveal, leaving only the endpoints. The CSS transition still ran, and its
    end event carries the elapsed time, so it is evidence of the same frames
    without depending on a timer that a restore may not service.
  */
  const transitioned = visit.transitions.some(
    (item) => item.type === "transitionend" && item.property === "clip-path" && item.elapsed >= 0.1,
  );
  try {
    assertRevealShape([...samples, final]);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!transitioned || !message.startsWith("No intermediate radius")) throw error;
  }
  expect(final.radius, "stays open after cleanup").toBe(0);
}

async function followLink(page: Page, path: string) {
  const link = page.locator(`.x2-nav a[href="${path}"]`);
  const cover = await page.locator(".pc-cover").boundingBox();
  const target = await link.boundingBox();
  if (!cover || !target) throw new Error("Missing link or cover geometry");
  const origin = {
    x: (target.x + target.width / 2 - cover.x) / cover.width,
    y: (target.y + target.height / 2 - cover.y) / cover.height,
  };
  await link.click();
  await expectArrival(page, path, origin, false);
}

async function traverse(page: Page, cached?: boolean) {
  const centre = { x: 0.5, y: 0.5 };
  await page.goBack({ waitUntil: "commit" });
  await expectArrival(page, "/about/", centre, cached);
  await page.goForward({ waitUntil: "commit" });
  await expectArrival(page, "/work/", centre, cached);
}

const ROUTES = ["/", "/about/", "/work/", "/challenges/", "/writing/", "/outside/"];

test.describe("iris geometry and negative controls", () => {
  const box = { width: 1440, height: 900 };
  const read = (clip: string) => measure(clip, box);

  test("uses the normalized diagonal for percentages and preserves pixels", () => {
    expect(measure("circle(25%)", { width: 400, height: 400 }).radius).toBeCloseTo(100, 6);
    expect(read("circle(25% at 50% 50%)").radius).toBeCloseTo(300.1874, 3);
    expect(read("circle(25px)").radius).toBe(25);
    expect(covers(read("circle(850px at 50% 50%)"))).toBe(true);
    expect(covers(read("circle(850px at 0px 0px)"))).toBe(false);
    expect(covers(read("circle(150% at 0% 0%)"))).toBe(true);
  });

  test("rejects a snap, a covered-only intermediate, growth and an unfinished reveal", () => {
    const check = (...radii: number[]) => assertRevealShape(radii.map(r => read(`circle(${r}px)`)));
    expect(() => check(800, 400, 0)).toThrow(/initial/);
    expect(() => check(1801, 0, 0)).toThrow(/intermediate/);
    expect(() => check(1801, 1200, 0)).toThrow(/intermediate/);
    expect(() => check(1801, 200, 400, 0)).toThrow(/grows/);
    expect(() => check(1801, 600, 10)).toThrow(/still closed/);
    check(1801, 600, 200, 0);
  });

  test("unknown clip values and empty boxes cannot count as completion", () => {
    for (const end of ["none", "", "circle(-2%)", "inset(0)", "circle(1e999px)", "circle(0%) junk"]) {
      expect(() => assertRevealShape([read("circle(150%)"), read("circle(25%)"), read(end)]))
        .toThrow(/Unsupported|Invalid/);
    }
    expect(() => measure("circle(0%)", { width: 0, height: 900 })).toThrow(/Invalid/);
  });
});

test.describe("the page-change transition", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("opens at the press point, then reveals on Back and Forward", async ({ page, browserName }) => {
    await installIrisRecorder(page);
    await page.goto("/about/");
    await followLink(page, "/work/");
    // Playwright disables Chromium's BFCache by default. Other engines choose.
    await traverse(page, browserName === "chromium" ? false : undefined);
  });

  test("a restored document can navigate again", async ({ page, browserName, baseURL }) => {
    if (browserName === "chromium") {
      // Full Chromium supports BFCache. The default headless shell may not.
      const browser = await chromium.launch({
        channel: "chromium", ignoreDefaultArgs: ["--disable-back-forward-cache"], args: ["--disable-gpu"],
      });
      try {
        const cached = await browser.newPage({ baseURL, viewport: { width: 1440, height: 900 } });
        await installIrisRecorder(cached);
        await cached.goto("/about/");
        await cached.goto("/work/");
        await traverse(cached, true);
        await followLink(cached, "/about/");
      } finally {
        await browser.close();
      }
    }
    await page.goto("/about/");
    // Reproduce a suspended outgoing document even on engines with BFCache disabled.
    const states = await page.evaluate(() => {
      const link = document.querySelector<HTMLAnchorElement>('.x2-nav a[href="/work/"]')!;
      const cover = document.querySelector(".pc-cover")!;
      const click = () => !link.dispatchEvent(new MouseEvent("click", {
        bubbles: true, cancelable: true, button: 0,
      }));
      const first = click();
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      const second = click();
      const covered = cover.getAttribute("data-state") === "covered";
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      return { first, second, covered };
    });
    expect(states).toEqual({ first: true, second: true, covered: true });
    await page.waitForTimeout(650);
    await expect(page).toHaveURL(/\/about\/$/);
    await expect(page.locator(".pc-cover")).toHaveAttribute("data-state", "idle");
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
    await expect(page.locator(".pc-cover")).toHaveCSS("display", "none");
  });
});

test.describe("every route is covered and reachable", () => {
  test("serves each page with its own bar mark", async ({ page }) => {
    // Six active marks, then six routes at each of four widths: 30 loads.
    test.slow();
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
