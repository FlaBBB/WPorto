import { expect, test } from "@playwright/test";

const shell = /\/_astro\/Shell[^/]*\.js(?:\?.*)?$/;

test("Home plays the name once in order, without horizontal overflow", async ({ page }) => {
  await page.addInitScript(() => {
    const frames: number[][] = [];
    const starts: number[] = [];
    Object.assign(window, { nameFrames: frames, nameStarts: starts });
    document.addEventListener("animationstart", event => {
      const line = event.target;
      if (line instanceof Element && line.matches("#home-title [data-line]")) {
        starts.push(parseFloat(getComputedStyle(line).animationDelay));
      }
    });
    function sample() {
      const lines = document.querySelectorAll("#home-title [data-line]");
      if (lines.length === 2) {
        const root = document.documentElement;
        frames.push([...Array.from(lines, line => Number(getComputedStyle(line).opacity)),
          root.scrollWidth - root.clientWidth]);
      }
      if (frames.length < 300) requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  for (const width of [701, 1150]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await page.locator(".hero").evaluate(async hero => {
      await Promise.all(hero.getAnimations({ subtree: true }).map(animation => animation.finished));
      await new Promise(requestAnimationFrame);
    });
    const { frames, starts } = await page.evaluate(() => {
      const host = window as unknown as { nameFrames: number[][]; nameStarts: number[] };
      return { frames: host.nameFrames, starts: host.nameStarts };
    });
    // Both animations must really start, even on a busy engine that misses the stagger frame.
    expect(starts).toEqual([0, 0.064]);
    expect(frames.at(-1)).toEqual([1, 1, 0]);
    expect(Math.max(...frames.map(row => row[2])), `${width}px overflow`).toBe(0);
    for (const line of [0, 1]) {
      expect(frames.some((row, i) => i && row[line] < frames[i - 1][line] - 0.001),
        `${width}px line ${line} faded back out`).toBe(false);
    }
  }
});

for (const [path, target] of [
  ["/", "#home-title [data-line]"],
  ["/about/", "#name-h [data-line]"],
  ["/work/", "#work-h [data-line]"],
  ["/writing/", "#w-h [data-line]"],
  ["/challenges/", "#ch-h [data-line]"],
  ["/outside/", ".platter"],
]) {
  test(`late shell leaves already visible content in place on ${path}`, async ({ page }) => {
    const gate = Promise.withResolvers<void>();
    await page.route(shell, async route => {
      await gate.promise;
      await route.continue();
    });
    await page.goto(path, { waitUntil: "commit" });
    const content = page.locator(target).first();
    try {
      // A navigation commit can precede parsing the body. DOMContentLoaded
      // would wait for the very module we are intentionally holding back.
      await page.waitForFunction(() => document.readyState !== "loading");
      await expect(content).toBeInViewport();
      await content.evaluate(async el => {
        await Promise.all(el.getAnimations().map(animation => animation.finished));
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
      });
      await expect(content).toHaveCSS("opacity", "1");
      await expect(page.locator("html")).not.toHaveClass(/night-motion/);
      // Record creation, even if the animation ends before the next test command.
      await content.evaluate(el => {
        const original = Element.prototype.animate;
        Element.prototype.animate = function (...args) {
          if (this === el) el.setAttribute("data-replayed", "");
          return original.apply(this, args);
        };
      });
    } finally {
      gate.resolve();
    }
    await expect(page.locator("html")).toHaveClass(/night-motion/);
    await expect(content).not.toHaveAttribute("data-replayed");
    await expect(content).toHaveCSS("opacity", "1");
    await expect(content).toHaveCSS("clip-path", "none");
  });
}

test("a failed shell leaves direct and covered arrivals readable", async ({ page }) => {
  await page.route(shell, route => route.abort());
  await page.goto("/");
  await expect(page.locator("html")).not.toHaveClass(/night-motion/);
  await expect(page.locator("#home-title span").last()).toHaveCSS("opacity", "1");
  await page.evaluate(() => {
    sessionStorage.setItem("n-iris-pending", JSON.stringify({ x: 50, y: 50, at: Date.now() }));
  });
  await page.goto("/work/");
  await expect(page.locator(".pc-cover")).toHaveAttribute("data-state", "idle");
  await expect(page.locator(".pc-cover")).toHaveCSS("clip-path", /^circle\(0(%|px)/);
  await expect(page.locator("#work-h span").first()).toHaveCSS("opacity", "1");
  await expect(page.locator('.x2-nav a[href="/about/"]')).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem("n-iris-pending"))).toBeNull();
});
