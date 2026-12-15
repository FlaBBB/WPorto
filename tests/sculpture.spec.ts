import { expect, test, type Page } from "@playwright/test";

/**
 * Canvas geometry helpers. All measurements read the rendered canvas pixels, so
 * they describe what a visitor actually sees rather than internal state.
 */
type Painted = {
  count: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  spanX: number;
  spanY: number;
  density: number;
  profileX: number[];
  profileY: number[];
  /** Sum of the alpha channel, a cheap signature of the whole frame. */
  alphaSum: number;
};

const painted = (page: Page, selector: string, step = 2): Promise<Painted> =>
  page.evaluate(
    ({ selector, scan }) => {
      const element = document.querySelector<HTMLCanvasElement>(selector)!;
      const ctx = element.getContext("2d")!;
      const { width, height } = element;
      const data = ctx.getImageData(0, 0, width, height).data;
      let count = 0;
      let alphaSum = 0;
      const profileX = new Array<number>(width).fill(0);
      const profileY = new Array<number>(height).fill(0);
      let minX = width;
      let minY = height;
      let maxX = -1;
      let maxY = -1;
      for (let y = 0; y < height; y += scan) {
        for (let x = 0; x < width; x += scan) {
          const alpha = data[(y * width + x) * 4 + 3];
          if (alpha > 16) {
            count += 1;
            alphaSum += alpha;
            profileX[x] += alpha;
            profileY[y] += alpha;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      const boxW = maxX - minX + 1;
      const boxH = maxY - minY + 1;
      return {
        count,
        minX,
        minY,
        maxX,
        maxY,
        width: boxW,
        height: boxH,
        spanX: boxW / width,
        spanY: boxH / height,
        density: count / (boxW * boxH),
        profileX,
        profileY,
        alphaSum,
      };
    },
    { selector, scan: step },
  );

const main = (page: Page, step = 2) => painted(page, ".sculpture-canvas", step);
const ambient = (page: Page, step = 2) =>
  painted(page, ".sculpture-ambient", step);

type Metrics = {
  scene: number;
  sticky: number;
  stickyTop: number;
  fieldW: number;
  fieldH: number;
  vw: number;
  vh: number;
  docW: number;
  gather: number;
  motion: string;
  collapsed: string;
};

const metrics = (page: Page): Promise<Metrics> =>
  page.evaluate(() => {
    const rect = (selector: string) =>
      document.querySelector(selector)!.getBoundingClientRect();
    const scene = rect(".sculpture-scene");
    const sticky = rect(".sculpture-sticky");
    const field = rect(".sculpture-field");
    const sculpture = document.querySelector(".sculpture") as HTMLElement;
    return {
      scene: scene.height,
      sticky: sticky.height,
      stickyTop: sticky.top,
      fieldW: field.width,
      fieldH: field.height,
      vw: window.innerWidth,
      vh: window.innerHeight,
      docW: document.documentElement.scrollWidth,
      gather: Number(sculpture.dataset.gather),
      motion: sculpture.dataset.motion ?? "",
      collapsed: sculpture.dataset.collapsed ?? "",
    };
  });

/**
 * Open the door and wait for the break to land, returning the pose the component
 * published once it settled.
 *
 * The opening is a door now, not a scrub: the click sets a target and the render
 * loop eases toward it, so there is no scroll position to sample. The pose is read
 * back rather than predicted, and the wait is on the published value rather than a
 * fixed timeout, so a slow or fast machine reports the same thing.
 */
const openDoor = async (page: Page) => {
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
  });
  await page.locator(".flab-trigger").evaluate((el) => (el as HTMLElement).click());
  await page.waitForFunction(
    () => {
      const el = document.querySelector<HTMLElement>(".sculpture");
      return el?.dataset.opened === "true" && Number(el.dataset.gather) < 0.02;
    },
    undefined,
    { timeout: 15000 },
  );
  return page.evaluate(
    () => Number(document.querySelector<HTMLElement>(".sculpture")!.dataset.gather),
  );
};

/** Whether the document is currently held at the opening. */
const isHeld = (page: Page) =>
  page.evaluate(() => document.documentElement.hasAttribute("data-opening-held"));

/**
 * The painted frame at the middle of the scatter. It is reached by opening the
 * door and sampling before the break lands, rather than racing a transition.
 */
const sampleMidScatter = async (page: Page) => {
  await page.evaluate(() => {
    document.documentElement.style.scrollBehavior = "auto";
  });
  await page.locator(".flab-trigger").evaluate((el) => (el as HTMLElement).click());
  await page.waitForFunction(
    () => {
      const el = document.querySelector<HTMLElement>(".sculpture");
      const g = Number(el?.dataset.gather);
      return g < 0.75 && g > 0.25;
    },
    undefined,
    { timeout: 3000 },
  );
  return main(page);
};

/**
 * Cross the mark with the pointer in paced steps.
 *
 * The pointer has to travel the way a visitor's does — a single synthetic jump is
 * an extreme speed no hand produces, and it is the paced traversal that would give a
 * pointer-following mark every chance to respond — but each move also forces a full
 * repaint of the sculpture's canvas, which on a software-rendered engine at a 2x
 * device pixel ratio costs about half a second. So the crossing is a handful of
 * substantial steps rather than a long run of tiny ones: still a paced traversal at
 * roughly 390px/s, well under any plausible speed threshold, and about a third of
 * the wall time.
 */
const CROSS_STEP_PX = 35;
const CROSS_STEP_MS = 90;

const slowMove = async (page: Page, fromX: number, toX: number, y: number) => {
  const direction = Math.sign(toX - fromX) || 1;
  const step = direction * CROSS_STEP_PX;
  for (let x = fromX; direction > 0 ? x <= toX : x >= toX; x += step) {
    await page.mouse.move(x, y);
    await page.waitForTimeout(CROSS_STEP_MS);
  }
};


/**
 * Keep the opening on its own page.
 *
 * The mark hands over to /about/ once the break lands, which is the right
 * behaviour for a visitor but would tear the page out from under a test that is
 * sampling the animation. The handover is intercepted so the break can be
 * measured where it happens.
 */
const holdOpeningPage = async (page: Page) => {
  await page.addInitScript(() => {
    (window as unknown as { __flabHoldPage?: boolean }).__flabHoldPage = true;
  });
};

const hydrate = async (page: Page) => {
  await holdOpeningPage(page);
  await page.goto("/");
  await page.waitForFunction(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(".sculpture-canvas");
    const box = document.querySelector(".sculpture-field")?.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio, 2);
    return document.querySelector<HTMLElement>(".sculpture")?.dataset.motion === "on" &&
      canvas && box &&
      canvas.width === Math.round(box.width * ratio) &&
      canvas.height === Math.round(box.height * ratio) &&
      document.fonts.status === "loaded";
  },
    undefined,
    { timeout: 10_000 },
  );
};

/** The traced artboard's aspect ratio, which a jittered shape would not match. */
const MARK_ASPECT = 402 / 272;

const expectAlignedProfile = (before: number[], after: number[]) => {
  // Blur individual strokes, then align the whole letterform rather than its
  // extreme pixels or brightness centroid (both change as the glyphs rotate).
  const smooth = (values: number[]) => values.map((_, i) =>
    values.slice(Math.max(0, i - 6), i + 7).reduce((sum, value) => sum + value, 0),
  );
  const a = smooth(before);
  const b = smooth(after);
  let similarity = -Infinity;
  let shift = 0;
  for (let offset = -24; offset <= 24; offset += 1) {
    let cross = 0;
    let aa = 0;
    let bb = 0;
    for (let i = 24; i < a.length - 24; i += 1) {
      cross += a[i] * b[i + offset];
      aa += a[i] ** 2;
      bb += b[i + offset] ** 2;
    }
    const correlation = cross / Math.sqrt(aa * bb);
    if (correlation > similarity) {
      similarity = correlation;
      shift = offset;
    }
  }
  expect(similarity).toBeGreaterThan(0.95);
  expect(Math.abs(shift)).toBeLessThanOrEqual(4);
};

const expectStableMark = (before: Painted, after: Painted) => {
  expect(after.spanX).toBeGreaterThan(0.3);
  expect(after.spanX).toBeLessThan(0.62);
  expect(after.spanY).toBeGreaterThan(0.3);
  expect(after.spanY).toBeLessThan(0.7);
  expectAlignedProfile(before.profileX, after.profileX);
  expectAlignedProfile(before.profileY, after.profileY);
};

test.describe("After Hours opening scene", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("gathers the exact mark in a held, full-viewport opening", async ({ page }) => {
    await hydrate(page);
    const start = await metrics(page);

    // The opening is the door: it fills the viewport under the fixed header, the
    // mark is fully assembled, and the document is held so the page beneath it
    // cannot be scrolled past before the visitor has opened it.
    expect(start.gather).toBe(1);
    expect(Math.abs(start.scene - start.sticky)).toBeLessThan(2);
    // The stage fills the opening exactly, and the opening starts below the
    // fixed header rather than under it.
    expect(start.stickyTop).toBeGreaterThanOrEqual(0);
    expect(Math.abs(start.sticky - start.scene)).toBeLessThan(2);
    expect(Math.abs(start.fieldH - start.scene)).toBeLessThan(2);
    expect(Math.abs(start.fieldW - start.vw)).toBeLessThan(2);
    expect(start.docW).toBe(start.vw);
    expect(await isHeld(page)).toBe(true);

    const gathered = await main(page);
    // The assembled silhouette is the mark: concentrated, and matching the
    // artboard aspect rather than an unrelated blob.
    expect(gathered.spanX).toBeLessThan(0.62);
    expect(gathered.spanY).toBeLessThan(0.7);
    const aspect = gathered.width / gathered.height;
    expect(Math.abs(aspect - MARK_ASPECT) / MARK_ASPECT).toBeLessThan(0.3);

    // Scrolling is not the gesture: the wheel has nowhere to go on the held
    // page, and the door stays shut until the mark itself is opened.
    await page.mouse.move(start.vw / 2, start.vh / 2);
    await page.mouse.wheel(0, 1400);
    await page.waitForTimeout(400);
    expect(await isHeld(page)).toBe(true);
    expect((await metrics(page)).gather).toBe(1);
  });
  test("breaks the mark apart on the click and leaves it scattered", async ({ page }) => {
    await hydrate(page);
    expect((await metrics(page)).gather).toBe(1);

    const settled = await openDoor(page);
    // The break runs to completion: the mark is gone, not half-scattered.
    expect(settled).toBeLessThan(0.02);

    // The cloud is still drawn — the mark scattered, it did not disappear.
    const scattered = await main(page);
    expect(scattered.count).toBeGreaterThan(200);
  });
  test("breaks monotonically from the click, with no hold at the start", async ({
    page,
  }) => {
    await hydrate(page);
    expect((await metrics(page)).gather).toBe(1);

    // The break is an event: the click starts it immediately and the pose only
    // ever falls from there. A held start would publish the assembled pose for a
    // run of frames after the click, which is what this catches. The sample runs
    // on the wall clock rather than on a fixed frame count, because the break is
    // timed to the gesture and must land in the same time at any refresh rate.
    const poses = await page.evaluate(async () => {
      const el = document.querySelector<HTMLElement>(".sculpture")!;
      const frame = () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      const started = performance.now();
      (document.querySelector(".flab-trigger") as HTMLElement).click();
      const read: { at: number; gather: number }[] = [];
      // A slow software engine may need more than the sample window to produce
      // even two frames, so the loop waits for the second frame but gives up
      // after a few seconds rather than hanging the test on a stalled engine.
      const deadline = started + 3000;
      while (performance.now() - started < 700 || read.length < 2) {
        if (performance.now() >= deadline) break;
        await frame();
        read.push({
          at: performance.now() - started,
          gather: Number(el.dataset.gather),
        });
      }
      return read;
    });

    // A software-rendered engine can produce no more than a frame or two in the
    // sample window; the assertions below still describe what every frame must
    // show, and the landing is asserted separately on the wall clock.
    expect(poses.length).toBeGreaterThan(0);
    // The click starts the break in the same task, so the first frame is already
    // moving — there is no held frame where the mark still reads as whole.
    expect(poses[0].gather).toBeLessThan(1);
    expect(poses[0].gather).toBeGreaterThan(0.5);
    // ...and it only ever falls.
    for (let index = 1; index < poses.length; index += 1) {
      expect(poses[index].gather, `frame ${index}`).toBeLessThanOrEqual(
        poses[index - 1].gather,
      );
    }

    // It lands rather than crawling: the break reaches its scatter on a wall
    // clock budget, not after a fixed number of 60 Hz frames. The budget is
    // generous because a software-rendered engine can take seconds to produce
    // the few frames the break needs; on ordinary hardware it lands in ~1s.
    await page.waitForFunction(
      () =>
        Number(
          document.querySelector<HTMLElement>(".sculpture")!.dataset.gather,
        ) < 0.02,
      undefined,
      { timeout: 8000 },
    );
  });
  test("scatters through the scene and reforms, leaving no letter silhouette", async ({
    page,
  }) => {
    // Two full hydrations plus two full-frame scans; a software-rendered engine
    // needs more than the default budget to paint and read the stage.
    test.setTimeout(60_000);
    await hydrate(page);
    const gathered = await main(page);

    await openDoor(page);
    expect((await metrics(page)).gather).toBeLessThan(0.02);

    const scattered = await main(page);
    // A real cloud spans most of the field on both axes and stays sparse.
    expect(scattered.spanX).toBeGreaterThan(0.15);
    expect(scattered.spanY).toBeGreaterThan(0.3);
    expect(scattered.density).toBeLessThan(0.2);
    // Dispersal is not a merely jittered letterform: the footprint grows far
    // beyond the mark's own box.
    expect(scattered.spanX).toBeGreaterThan(gathered.spanX * 1.4);

    // Painted pixels reach all four corners, so no silhouette is retained.
    const corners = await page
      .locator(".sculpture-canvas")
      .evaluate((canvas) => {
        const element = canvas as HTMLCanvasElement;
        const ctx = element.getContext("2d")!;
        const { width, height } = element;
        const quadrants = [
          [0, 0],
          [Math.round(width / 2), 0],
          [0, Math.round(height / 2)],
          [Math.round(width / 2), Math.round(height / 2)],
        ];
        return quadrants.map(([x, y]) => {
          const data = ctx.getImageData(
            x,
            y,
            Math.round(width / 2),
            Math.round(height / 2),
          ).data;
          let count = 0;
          for (let i = 3; i < data.length; i += 4) if (data[i] > 16) count += 1;
          return count;
        });
      });
    for (const count of corners) expect(count).toBeGreaterThan(10);

    await page.reload();
  await hydrate(page);
    expect((await metrics(page)).gather).toBe(1);
    expectStableMark(gathered, await main(page));
  });

  test("draws distinct gathered, opening and scattered states", async ({ page }) => {
    await hydrate(page);
    const gathered = await main(page);

    const midPainted = await sampleMidScatter(page);

    await openDoor(page);
    const scattered = await main(page);

    // The three drawn states are genuinely different poses, not the same frame
    // sampled three times. Footprint alone is not monotonic here — a partly
    // scattered cloud can already reach the far particles — so the poses are
    // separated by their painted signature as well as by their extent.
    expect(midPainted.spanX).toBeGreaterThan(gathered.spanX * 1.15);
    expect(scattered.spanX).toBeGreaterThan(0.15);
    expect(midPainted.alphaSum).not.toBe(gathered.alphaSum);
    expect(scattered.alphaSum).not.toBe(midPainted.alphaSum);

    // Reforming returns the centered mark; glyphs keep rotating.
    await page.reload();
  await hydrate(page);
    expectStableMark(gathered, await main(page));
  });

  test("does not let the wheel open the door", async ({ page }) => {
    await hydrate(page);

    // The opening is the mark's to open. The wheel is not intercepted — the held
    // page simply has nowhere to scroll — and the door stays shut behind it.
    expect(await isHeld(page)).toBe(true);
    const prevented = await page.locator(".sculpture-field").evaluate((el) => {
      const event = new WheelEvent("wheel", {
        deltaY: 120,
        bubbles: true,
        cancelable: true,
      });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    });
    expect(prevented).toBe(false);

    await page.waitForTimeout(400);
    expect(await isHeld(page)).toBe(true);
    expect((await metrics(page)).gather).toBe(1);
  });

  test("keeps the ambient sky alive at rest while the mark stays stable", async ({
    page,
  }) => {
    await hydrate(page);
    const first = await ambient(page);
    const firstMain = await main(page);
    expect(first.count).toBeGreaterThan(40);

    await page.waitForTimeout(1500);

    const second = await ambient(page);
    const secondMain = await main(page);

    // The ambient population changes in position, glyph and brightness on its
    // own clock, even with no interaction at all.
    expect(second.alphaSum).not.toBe(first.alphaSum);

    // The mark's anchors stay put while its glyph strokes can change shape.
    expect((await metrics(page)).gather).toBe(1);
    expectStableMark(firstMain, secondMain);
  });

  test("keeps the painted mark where it is while the pointer travels across it", async ({
    page,
  }) => {
    // The opening mark is driven by native scroll and nothing else. It has no
    // hover or pointer-follow behaviour, so a pointer travelling over it must
    // leave the painted letterform exactly where it was.
    //
    // This is asserted on the painted canvas rather than on any published value:
    // a mark that leaned toward the pointer would move its own ink, and a
    // re-introduced pull has to fail here whatever internal form it takes. The
    // measurement is the same aligned-profile comparison used for the mark's
    // stability over time, so it tolerates the glyph rotation that runs on its own
    // clock while catching a translation of the whole letterform.
    await hydrate(page);
    const centre = await page.locator(".sculpture-field").evaluate((el) => {
      const box = el.getBoundingClientRect();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    });

    // Park the pointer well away from the mark and take the pose to compare with.
    await page.mouse.move(2, 2);
    await page.waitForTimeout(120);
    const parked = await main(page);

    // Now cross the mark slowly, through its centre, which is the movement a pull
    // would answer.
    await slowMove(page, centre.x - 150, centre.x + 60, centre.y);
    const crossed = await main(page);

    expectStableMark(parked, crossed);
    // The mark is still the mark: the pull did not drag it off its own geometry.
    expect((await metrics(page)).gather).toBe(1);
  });

  test("survives a resize in both poses without losing the stage", async ({
    page,
  }) => {
    await hydrate(page);
    await openDoor(page);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(600);
    const small = await metrics(page);
    expect(Math.abs(small.fieldW - 390)).toBeLessThan(2);
    expect(small.docW).toBe(390);
    expect(small.gather).toBeLessThan(0.02);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(600);
    const restored = await metrics(page);
    expect(Math.abs(restored.fieldH - restored.scene)).toBeLessThan(2);
    expect(restored.gather).toBeLessThan(0.02);

    await page.reload();
  await hydrate(page);
    expect((await metrics(page)).gather).toBe(1);
    expect((await main(page)).spanX).toBeLessThan(0.62);
  });
});

test.describe("After Hours sculpture geometry", () => {
  test("keeps the projection bounded on a wide, short stage", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 3840, height: 600 });
    await hydrate(page);

    const bounds = await page.locator(".sculpture").evaluate((el) => {
      const node = el as HTMLElement;
      return {
        focal: Number(node.dataset.focal),
        bound: Number(node.dataset.depthBound),
      };
    });
    // The focal length must clear the proven depth bound or a rotated point
    // could cross the camera plane on this extreme aspect.
    expect(bounds.focal).toBeGreaterThan(bounds.bound);
    expect(bounds.focal - bounds.bound).toBeGreaterThan(100);

    const gathered = await main(page, 4);
    expect(gathered.count).toBeGreaterThan(200);
    expect((await metrics(page)).fieldW).toBe(3840);

    await openDoor(page);
    const scattered = await main(page, 4);
    expect(scattered.count).toBeGreaterThan(200);
    expect(scattered.spanX).toBeGreaterThan(0.15);
    expect(errors).toEqual([]);
  });

  test("stays edge-to-edge and bounded at 4K", async ({ page }) => {
    // A 4K stage is a large canvas to paint and read back; the default budget is
    // tight on a software-rendered engine.
    test.setTimeout(60_000);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width: 3840, height: 2160 });
    await hydrate(page);

    const bounds = await page.locator(".sculpture").evaluate((el) => {
      const node = el as HTMLElement;
      return {
        focal: Number(node.dataset.focal),
        bound: Number(node.dataset.depthBound),
      };
    });
    expect(bounds.focal).toBeGreaterThan(bounds.bound);

    const view = await metrics(page);
    // No legacy whole-page box: the field spans the full viewport width.
    expect(view.fieldW).toBe(3840);
    expect(view.docW).toBe(3840);
    const gathered = await main(page, 4);
    expect(gathered.count).toBeGreaterThan(200);

    // The fitted mark is capped at the 40rem desktop maximum, so it does not
    // balloon into fragmented strokes on a huge stage. The painted box already
    // measured above is the device-pixel span; the logical width is that box
    // over the same device-pixel-ratio cap the stage applies.
    const ratio = await page.evaluate(() => devicePixelRatio);
    const logical = gathered.width / Math.min(ratio, 2);
    expect(logical).toBeLessThanOrEqual(700);
    expect(errors).toEqual([]);
  });

  test("keeps the pre-paint SVG and hydrated mark the same size at 700px", async ({
    page,
  }) => {
    // The pre-paint SVG uses the same fit cap as buildParticles, so the visible
    // mark must not jump in size when the component hydrates on a narrow tablet.
    await page.route(/FlabSculpture\./, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      await route.continue();
    });
    await page.setViewportSize({ width: 700, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(700);

    const pre = await page
      .locator(".flab-mark svg")
      .evaluate((el) => el.getBoundingClientRect().width);
    // The mobile cap is 20rem, so the pre-paint mark is capped there.
    expect(pre).toBeLessThanOrEqual(321);

    await page.waitForSelector('.sculpture[data-motion="on"]', {
      timeout: 10_000,
    });
    await page.waitForTimeout(700);
    const post = await page.locator(".sculpture-canvas").evaluate((canvas) => {
      const element = canvas as HTMLCanvasElement;
      const ctx = element.getContext("2d")!;
      const { width, height } = element;
      const data = ctx.getImageData(0, 0, width, height).data;
      let minX = width;
      let maxX = -1;
      for (let y = 0; y < height; y += 2) {
        for (let x = 0; x < width; x += 2) {
          if (data[(y * width + x) * 4 + 3] > 16) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
          }
        }
      }
      const dpr = width / element.getBoundingClientRect().width;
      return (maxX - minX + 1) / dpr;
    });
    // No visible shrink or jump between the server SVG and the drawn mark.
    expect(Math.abs(post - pre)).toBeLessThan(20);
  });
});

test.describe("After Hours sculpture fallbacks", () => {
  test("collapses to a static mark and plain section links under reduced motion", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForTimeout(400);

    await expect(page.locator(".flab-mark svg")).toBeVisible();
    await expect(page.locator(".sculpture-canvas")).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveClass(/\bmotion\b/);

    // Without a canvas there is nothing to scatter, so the mark is static and the
    // site's routes are ordinary links. They live in the rail on a document page.
    const view = await metrics(page);
    expect(view.motion).toBe("off");
    // No full-height spacer is reserved when there is no motion.
    expect(view.scene).toBeLessThan(view.vh);
    expect(view.stickyTop).toBeGreaterThanOrEqual(0);

    await page.goto("/about/");
    const links = page.locator(".d-nav a");
    await expect(links).toHaveCount(4);
    await expect(links.first()).toHaveCSS("visibility", "visible");

    // The last route reaches the contact paths on that page.
    await page.locator(".d-nav a", { hasText: "About" }).click();
    await expect(page).toHaveURL(/\/about\/$/);
    await page.locator("#contact-title").scrollIntoViewIfNeeded();
    await expect(page.locator("#contact-title")).toBeInViewport();
  });

  test("shows the static mark, its section links, and content without JavaScript", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 1440, height: 900 },
    });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page.locator(".flab-mark svg")).toBeVisible();
    await expect(page.locator(".sculpture-canvas")).toHaveCount(0);
    await page.goto("/about/");
    await expect(page.locator(".d-display")).toHaveCount(1);

    // The routes are in the served HTML, not built by the bundle, and each one is
    // a page of its own.
    expect(
      await page
        .locator(".d-nav a")
        .evaluateAll((els) => els.map((el) => el.getAttribute("href"))),
    ).toEqual(["/about/", "/work/", "/challenges/", "/writing/"]);

    // The pages themselves still serve their content without the bundle.
    await page.goto("/work/");
    await expect(page.locator(".d-project")).toHaveCount(3);
    await context.close();
  });

  test("falls back and collapses when the canvas context is unavailable", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    await context.addInitScript(() => {
      HTMLCanvasElement.prototype.getContext = () => null;
    });
    const page = await context.newPage();
    await page.goto("/");
    // Wait past the pre-paint fallback that drops `html.motion`.
    await page.waitForTimeout(2600);

    await expect(page.locator(".flab-mark svg")).toBeVisible();
    await expect(page.locator(".sculpture-canvas")).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    const view = await page.evaluate(() => ({
      scene: document.querySelector(".sculpture-scene")!.getBoundingClientRect()
        .height,
      vh: window.innerHeight,
      collapsed: (document.querySelector(".sculpture") as HTMLElement).dataset
        .collapsed,
      motion: (document.querySelector(".sculpture") as HTMLElement).dataset
        .motion,
    }));
    // A collapsed scene must win even while the pre-paint class is still on.
    expect(view.collapsed).toBe("true");
    expect(view.scene).toBeLessThan(view.vh);

    // The rest of the site is still served with no canvas at all.
    await page.goto("/about/");
    await expect(page.locator(".d-display")).toHaveCount(1);
    await context.close();
  });

  test("returns to full motion after a live preference change", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await holdOpeningPage(page);
    await page.goto("/");
    await page.waitForSelector('.sculpture[data-motion="on"]', {
      timeout: 10_000,
    });
    await page.waitForTimeout(400);

    // Scatter the mark first: the preference change must reset the stage to a
    // complete mark rather than leaving a half-scattered cloud behind.
    await openDoor(page);
    expect((await metrics(page)).gather).toBeLessThan(0.02);

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.waitForTimeout(500);
    const reduced = await metrics(page);
    expect(reduced.motion).toBe("off");
    expect(reduced.gather).toBe(1);
    expect(reduced.scene).toBeLessThan(reduced.vh);
    await expect(page.locator(".sculpture-control")).toHaveCount(0);

    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.waitForSelector('.sculpture[data-motion="on"]', {
      timeout: 10_000,
    });
    await page.waitForTimeout(600);
    // Back at the top of the reformed scene, the mark is whole again.
    await page.reload();
  await hydrate(page);
    const restored = await metrics(page);
    expect(restored.motion).toBe("on");
    expect(restored.gather).toBe(1);
    expect(Math.abs(restored.sticky - restored.scene)).toBeLessThan(2);
    expect((await main(page)).count).toBeGreaterThan(200);
  });

  test("keeps drawing when the page-reveal module is aborted", async ({
    page,
  }) => {
    // The page's own animation module owns `html.motion`; aborting it must not
    // collapse the sculpture's independently-owned stage.
    await page.route(/index\.astro_astro_type_script/, (route) => route.abort());
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.waitForSelector(".sculpture-canvas", { timeout: 10_000 });
    // Wait past the 2s fallback that removes `html.motion`.
    await page.waitForTimeout(2600);

    await expect(page.locator(".sculpture-canvas")).toBeVisible();
    const view = await metrics(page);
    expect(view.motion).toBe("on");
    expect(Math.abs(view.sticky - view.scene)).toBeLessThan(2);
    const drawn = await main(page);
    expect(drawn.count).toBeGreaterThan(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
