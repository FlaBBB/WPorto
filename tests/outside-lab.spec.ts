import { expect, test, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";

import { books, songs } from "../src/content-prod/outside";

/**
 * The Outside prototype's contract:
 *
 * - the queue always shows one window of four rows, however many songs exist;
 * - the shelf stays one row high, however many books exist;
 * - the player streams a preview, follows the queue, and reports a dead source
 *   as a state instead of a silent play button;
 * - with JavaScript off, every entry and outbound link is still there.
 *
 * The audio route is fulfilled locally so the suite does not depend on Apple's
 * CDN, and the WAV fixture plays in every engine.
 */

const previewFixture = fileURLToPath(new URL("./fixtures/preview.wav", import.meta.url));

test.use({ contextOptions: { reducedMotion: "reduce" } });

function rangeText(first: number, last: number, total: number) {
  const width = Math.max(2, String(total).length);
  const head = first === last ? String(last).padStart(width, "0") : `${String(first).padStart(width, "0")}–${String(last).padStart(width, "0")}`;
  return `${head} / ${String(total).padStart(width, "0")}`;
}

async function openLab(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/outside-lab/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("h1")).toHaveText("Outside work");
}

test.describe("Outside prototype", () => {
  test("pages the queue and the shelf without growing either section", async ({ page }) => {
    await openLab(page);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");

    const music = page.locator("#music");
    const reading = page.locator("#reading");
    const musicHeight = (await music.boundingBox())!.height;
    const readingHeight = (await reading.boundingBox())!.height;

    await expect(page.locator(".song:visible")).toHaveCount(Math.min(4, songs.length));
    await expect(page.locator("[data-track-range]")).toHaveText(
      rangeText(1, Math.min(4, songs.length), songs.length),
    );

    await page.getByRole("button", { name: "+8 tracks" }).click();
    const songTotal = songs.length + 8;
    await expect(page.locator("[data-track]")).toHaveCount(songTotal);
    await expect(page.locator(".song:visible")).toHaveCount(4);
    await expect(page.locator("[data-track-range]")).toHaveText(rangeText(1, 4, songTotal));
    expect(Math.abs((await music.boundingBox())!.height - musicHeight)).toBeLessThanOrEqual(1);

    await page.getByRole("button", { name: "Next tracks" }).click();
    await expect(page.locator("[data-track-range]")).toHaveText(rangeText(5, 8, songTotal));
    await expect(page.locator(".song:visible .num")).toHaveText(["05", "06", "07", "08"]);

    await page.getByRole("button", { name: "+8 books" }).click();
    const bookTotal = books.length + 8;
    await expect(page.locator("[data-book]")).toHaveCount(bookTotal);
    expect(Math.abs((await reading.boundingBox())!.height - readingHeight)).toBeLessThanOrEqual(1);

    const rail = page.locator("[data-shelf]");
    await expect
      .poll(() => rail.evaluate((el) => el.scrollLeft))
      .toBe(0);
    await page.getByRole("button", { name: "Next books" }).click();
    await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Previous books" }).click();
    await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBe(0);
  });

  test("plays a preview, advances the queue, and pauses", async ({ page }) => {
    await page.route("https://audio-ssl.itunes.apple.com/**", (route) =>
      route.fulfill({ path: previewFixture, contentType: "audio/wav" }),
    );
    await openLab(page);

    await page.locator(".player [data-play]").click();
    await expect(page.locator("[data-player]")).toHaveAttribute("data-state", "playing");
    await expect
      .poll(() => page.locator("[data-audio]").evaluate((audio: HTMLAudioElement) => audio.currentTime))
      .toBeGreaterThan(0.2);
    await expect(page.locator("[data-state-label]")).toHaveText("Now playing");
    await expect(page.locator(".song[data-current] .pick")).toHaveAttribute("aria-label", /^Pause preview/);

    const next = songs[1];
    if (next) {
      await page.locator(".player [data-next]").click();
      await expect(page.locator("[data-now-title]")).toHaveText(next.title);
      await expect(page.locator("[data-sleeve]")).toHaveAttribute(
        "src",
        new RegExp(`${next.cover.split("/").pop()}$`),
      );
      await expect(page.locator("[data-player]")).toHaveAttribute("data-state", "playing");
    }

    await page.locator(".player [data-play]").click();
    await expect(page.locator("[data-player]")).toHaveAttribute("data-state", "paused");
    await expect(page.locator("[data-audio]")).toHaveJSProperty("paused", true);
  });

  test("names a dead preview instead of leaving a silent control", async ({ page }) => {
    await page.route("https://audio-ssl.itunes.apple.com/**", (route) =>
      route.fulfill({ status: 404, contentType: "text/plain", body: "" }),
    );
    await openLab(page);

    await page.locator(".player [data-play]").click();
    await expect(page.locator("[data-player]")).toHaveAttribute("data-state", "error");
    await expect(page.locator("[data-source-note]")).toHaveText("Preview failed");
    await expect(page.locator(".player [data-full]")).toBeVisible();
  });
});

test.describe("Outside prototype without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("keeps every entry and outbound link, and removes controls that would be dead", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/outside-lab/");

    await expect(page.locator("[data-player]")).toBeHidden();
    await expect(page.locator("[data-track-prev]")).toBeHidden();
    await expect(page.locator(".labactions")).toBeHidden();
    await expect(page.locator(".song")).toHaveCount(songs.length);
    await expect(page.locator(".song:visible")).toHaveCount(songs.length);
    await expect(page.locator(".song .open")).toHaveCount(songs.length);
    await expect(page.locator("[data-book]")).toHaveCount(books.length);
    await expect(page.locator("[data-record]")).toHaveAttribute("href", /^https:\/\//);
    await expect(page.locator("[data-full]")).toBeHidden();
  });
});
