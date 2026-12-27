import { expect, test, type Page, type Route } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { books, games, songs } from "../src/data/outside";
import { mediaDuration } from "../src/lib/player/playerSession";

/**
 * Outside work's contract:
 *
 * - the desktop queue shows one window of four rows, however many songs exist;
 * - the desktop shelf stays one row high, however many books exist;
 * - the floating player is the only transport: full and ready on every page
 *   from first paint, it streams a local track, follows the queue, reports a
 *   dead source as a state with a retry, and keeps one audio element playing
 *   across client-side navigation;
 * - a fresh page waits paused, with no saved session, until a track starts;
 * - with JavaScript off, every entry and outbound link is still there and the
 *   dock is gone;
 * - on the phone (<=700px), a bottom dock opens a native curtain dialog to
 *   switch between Music, Books & Manga and Games. Each room is isolated, all
 *   44 songs and 20 books render without a gate, books filter and open a quick
 *   view dialog, games show a hero plus four record toggles, and without
 *   JavaScript all three rooms keep their readable links.
 *
 * The local audio route is fulfilled with a small 30-second fixture, so the
 * suite never downloads the full tracks and the MP3 plays in every engine.
 */

const audioFixture = fileURLToPath(new URL("./fixtures/track.mp3", import.meta.url));

let audioBytes: Buffer | null = null;

async function serveAudio(route: Route) {
  audioBytes ??= await readFile(audioFixture);
  const body = audioBytes;
  const range = route.request().headers().range;
  const match = range ? /bytes=(\d+)-(\d*)/.exec(range) : null;
  if (match) {
    const start = Math.min(Number(match[1]), body.length - 1);
    const end = Math.min(match[2] ? Number(match[2]) : body.length - 1, body.length - 1);
    await route.fulfill({
      status: 206,
      contentType: "audio/mpeg",
      headers: {
        "content-range": `bytes ${start}-${end}/${body.length}`,
        "accept-ranges": "bytes",
        "content-length": String(end - start + 1),
      },
      body: body.subarray(start, end + 1),
    });
    return;
  }
  await route.fulfill({
    status: 200,
    contentType: "audio/mpeg",
    headers: { "accept-ranges": "bytes", "content-length": String(body.length) },
    body,
  });
}

async function routeAudio(page: Page) {
  await page.route("**/audio/outside/**", serveAudio);
}

// Mirrors a static host that ignores Range headers: every response is a full
// 200, so the media element reports no seekable range.
async function routeAudioWithoutRanges(page: Page) {
  audioBytes ??= await readFile(audioFixture);
  const body = audioBytes;
  await page.route("**/audio/outside/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "audio/mpeg",
      body,
    }),
  );
}

test.use({ contextOptions: { reducedMotion: "reduce" } });

function rangeText(first: number, last: number, total: number) {
  const width = Math.max(2, String(total).length);
  const head = first === last ? String(last).padStart(width, "0") : `${String(first).padStart(width, "0")}–${String(last).padStart(width, "0")}`;
  return `${head} / ${String(total).padStart(width, "0")}`;
}

async function openOutside(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/outside/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("h1")).toHaveText("Outside work");
}

async function expandDock(page: Page) {
  const dock = visibleDock(page);
  if (await dock.locator("[data-dock-mini]").isVisible()) {
    await dock.locator("[data-dock-expand]").click();
  }
  await expect(dock.locator("[data-dock-full]")).toBeVisible();
  return dock;
}

async function scrollToShelf(page: Page) {
  await page.evaluate(() => document.querySelector("#reading")?.scrollIntoView({ behavior: "auto" }));
  await page.waitForTimeout(150);
}

const visibleDock = (page: Page) => page.locator("[data-floating-player]:visible");
const sharedAudio = (page: Page) => page.locator("[data-audio][data-dock-audio]");

type MarkedAudio = HTMLAudioElement & { __outsideToken?: string };
type InterruptionLog = { pause: number; loadstart: number; emptied: number };
type InterruptionWindow = Window & { __outsideAudioInterruptions?: InterruptionLog };

test.describe("Outside work", () => {
  test("uses the decoded duration of the whole local track", () => {
    expect(mediaDuration(237.692)).toBe(237.692);
    expect(mediaDuration(12)).toBe(12);
    expect(mediaDuration(0.4)).toBe(0.4);
    expect(mediaDuration(Number.NaN)).toBe(0);
  });

  test("keeps the queue and the shelf to one window", async ({ page }) => {
    await routeAudio(page);
    await openOutside(page);

    const reading = page.locator("#reading");
    const readingHeight = (await reading.boundingBox())!.height;

    await expect(page.locator("[data-track]")).toHaveCount(songs.length);
    await expect(page.locator(".song:visible")).toHaveCount(Math.min(4, songs.length));
    await expect(page.locator("[data-track-range]")).toHaveText(
      rangeText(1, Math.min(4, songs.length), songs.length),
    );
    await expect(page.locator("[data-book]")).toHaveCount(books.length);
    const rail = page.locator("[data-shelf]");
    await expect
      .poll(() => rail.evaluate((el) => el.scrollLeft))
      .toBe(0);
    await page.getByRole("button", { name: "Next books" }).click();
    await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    expect(Math.abs((await reading.boundingBox())!.height - readingHeight)).toBeLessThanOrEqual(1);

    await page.getByRole("button", { name: "Previous books" }).click();
    await expect.poll(() => rail.evaluate((el) => el.scrollLeft)).toBe(0);

    // Resizing switches to the phone collections without mutating the desktop queue.
    await page.setViewportSize({ width: 390, height: 844 });
    const music = page.locator("[data-m-collection='0']");
    await expect(music.locator("[data-m-song]:visible")).toHaveCount(songs.length);
    await expect(music.locator(".m-music-tools")).toContainText(`${songs.length} tracks`);
    expect(await music.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await expect(page.locator("[data-m-book]:visible")).toHaveCount(0);
    await page.locator("[data-m-room-open]").click();
    await page.locator("[data-m-room='1']").click();
    await expect(page.locator("[data-m-book]:visible")).toHaveCount(books.length);
    await page.locator("[data-m-preview]").first().click();
    await expect(page.locator("#m-book-view")).toBeVisible();
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await expect(page.locator(".song:visible")).toHaveCount(Math.min(4, songs.length));
    await expect(page.locator("[data-track-range]")).toHaveText(rangeText(1, Math.min(4, songs.length), songs.length));
    const tops = await page.locator("[data-book]").evaluateAll((cards) =>
      cards.map((card) => Math.round(card.getBoundingClientRect().top)),
    );
    expect(new Set(tops).size).toBe(1);
  });

  test("the phone Index stays centered when the player expands and minimizes", async ({ page }) => {
    await page.setViewportSize({ width: 410, height: 915 });
    await page.goto("/outside/");
    await page.evaluate(() => document.fonts.ready);
    const index = page.locator(".m-rail-index");
    const center = () => index.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return Math.abs((rect.top + rect.bottom - window.innerHeight) / 2);
    });
    await expect(index).toBeVisible();
    expect(await center()).toBeLessThan(1);
    await page.locator("[data-dock-expand]").click();
    await expect(page.locator("[data-dock-full]")).toBeVisible();
    expect(await center()).toBeLessThan(1);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const player = (await page.locator("[data-dock-full]").boundingBox())!;
    const footerLink = (await page.locator("#contact .x2-contact-more a").boundingBox())!;
    expect(footerLink.y + footerLink.height).toBeLessThanOrEqual(player.y);
    expect(player.y + player.height).toBeLessThanOrEqual((await page.locator("[data-m-room-open]").boundingBox())!.y);
    await page.locator("[data-dock-minimize]").click();
    await expect(page.locator("[data-dock-mini]")).toBeVisible();
    expect(await center()).toBeLessThan(1);
  });

  test("pages through the full queue and stops at the last track", async ({ page }) => {
    await routeAudio(page);
    await openOutside(page);
    const previous = page.getByRole("button", { name: "Previous tracks" });
    const next = page.getByRole("button", { name: "Next tracks" });
    const pageSize = 4;
    const lastPage = Math.ceil(songs.length / pageSize) - 1;

    async function expectTrackPage(index: number) {
      const start = index * pageSize;
      const tracks = songs.slice(start, start + pageSize);
      await expect(page.locator("[data-track-range]")).toHaveText(
        rangeText(start + 1, start + tracks.length, songs.length),
      );
      await expect(page.locator(".song:visible .name")).toHaveText(tracks.map(track => track.title));
    }

    await expect(previous).toBeDisabled();
    await expectTrackPage(0);
    for (let index = 1; index <= lastPage; index++) {
      await expect(next).toBeEnabled();
      await next.click();
      await expectTrackPage(index);
    }
    await expect(next).toBeDisabled();
    if (lastPage > 0) {
      await previous.click();
      await expectTrackPage(lastPage - 1);
      await expect(next).toBeEnabled();
    }
  });

  test("choosing a song in the queue syncs the dock", async ({ page }) => {
    await routeAudio(page);
    await openOutside(page);
    const dock = await expandDock(page);
    const row = page.locator('[data-track][data-title="Matasaburo"]');

    await expect(dock.locator("[data-dock-title]")).toHaveText(songs[0]!.title);
    await row.locator(".pick").click();
    await expect(dock.locator("[data-dock-title]")).toHaveText("Matasaburo");
    await expect(dock.locator("[data-dock-state]")).toHaveText("Now playing");
    await expect(page.locator("[data-sleeve]")).toHaveAttribute("src", /mata\.webp$/);
    await expect(page.locator("[data-track][data-current]")).toHaveAttribute("data-title", "Matasaburo");
    await expect(row.locator(".pick")).toHaveAttribute("aria-label", /^Pause /);

    await row.locator(".pick").click();
    await expect(dock.locator("[data-dock-state]")).toHaveText("Paused");
    await expect(dock.locator("[data-dock-title]")).toHaveText("Matasaburo");
  });

  test("opens ready, stays visible, and never autoplays", async ({ page }) => {
    await routeAudio(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/outside/");
    await page.evaluate(() => document.fonts.ready);

    const dock = visibleDock(page);
    const full = dock.locator("[data-dock-full]");
    const state = dock.locator("[data-dock-state]");
    const audio = sharedAudio(page);

    await expect(dock).toBeVisible();
    await expect(dock.locator("[data-dock-mini]")).toBeVisible();
    await expect(full).toBeHidden();
    await expect(state).toHaveText("Ready");
    await expect(dock).toHaveAttribute("data-playing", "false");
    await expect(dock.locator("[data-dock-title]")).toHaveText(songs[0]!.title);
    await expect(audio).toHaveJSProperty("paused", true);
    expect(await audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeLessThan(0.1);
    await expect(page.locator("[data-player]")).toHaveCount(0);
    await expect(page.locator("[data-full]")).toHaveCount(0);
    await expect(page.locator(".player")).toHaveCount(0);

    await scrollToShelf(page);
    await expect(dock).toBeVisible();
    await expect(dock.locator("[data-dock-mini]")).toBeVisible();
    await expect(full).toBeHidden();
    await expect(state).toHaveText("Ready");

    await dock.locator("[data-dock-expand]").click();
    const open = dock.locator("[data-dock-open]");
    await expect(open).toHaveAttribute("href", /#music$/);
    await open.click();
    await expect(page).toHaveURL(/#music$/);
    await expect(dock).toBeVisible();
    await expect(state).toHaveText("Ready");
    await expect(audio).toHaveJSProperty("paused", true);
  });

  test("plays a track, advances the queue, and pauses", async ({ page }) => {
    await routeAudio(page);
    await openOutside(page);

    const dock = visibleDock(page);
    const state = dock.locator("[data-dock-state]");
    const audio = sharedAudio(page);
    const play = dock.locator("[data-dock-full] [data-dock-play]");

    await expandDock(page);
    await expect(state).toHaveText("Ready");

    await play.click();
    await expect(state).toHaveText("Now playing");
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime))
      .toBeGreaterThan(0.2);
    await expect(play).toHaveAttribute("aria-label", "Pause");

    await expect(page.locator(".song[data-current] .pick")).toHaveAttribute("aria-label", /^Pause /);
    const next = songs[1]!;
    await dock.locator("[data-dock-next]").click();
    await expect(dock.locator("[data-dock-title]")).toHaveText(next.title);
    await expect(page.locator("[data-sleeve]")).toHaveAttribute("src", next.cover);
    await expect(dock.locator("[data-dock-full] [data-dock-cover]")).toHaveAttribute(
      "src",
      new RegExp(`${next.cover.split("/").pop()}$`),
    );
    await expect(state).toHaveText("Now playing");

    await play.click();
    await expect(state).toHaveText("Paused");
    await expect(audio).toHaveJSProperty("paused", true);
    await expect(play).toHaveAttribute("aria-label", "Play");
  });

  test("the floating player follows the reader across a hard load", async ({ page }) => {
    test.slow();
    await routeAudio(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/outside/");
    await page.evaluate(() => document.fonts.ready);

    const dock = visibleDock(page);
    const state = dock.locator("[data-dock-state]");
    const play = dock.locator("[data-dock-full] [data-dock-play]");
    const audio = sharedAudio(page);

    await expandDock(page);
    await play.click();
    await expect(state).toHaveText("Now playing");
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime), { timeout: 20_000 })
      .toBeGreaterThan(0.1);

    await scrollToShelf(page);
    await expect(dock).toBeVisible();
    await expect(dock).toHaveAttribute("data-playing", "true");
    await expect(page.locator("html")).toHaveClass(/has-player-dock/);
    await expect(dock.locator("[data-dock-live]")).toContainText("Multo");

    await play.click();
    await expect(state).toHaveText("Paused");
    await expect(audio).toHaveJSProperty("paused", true);

    const title = ((await dock.locator("[data-dock-title]").textContent()) ?? "").trim();
    await dock.locator("[data-dock-open]").click();
    await expect(page).toHaveURL(/#music$/);
    await expect(dock).toBeVisible();
    await expect(dock.locator("[data-dock-full]")).toBeVisible();
    await expect(state).toHaveText("Paused");

    await page.goto("/about/");
    await expect(page).toHaveTitle("About | Fikri Muhammad Abdillah");
    await expect(dock).toBeVisible();
    await expect(dock.locator("[data-dock-title]")).toHaveText(title);
    await expect(state).toHaveText("Paused");
    await expect(page.locator("html")).toHaveClass(/has-player-dock/);
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime), { timeout: 20_000 })
      .toBeGreaterThan(0.1);

    // A reload is a fresh document: the saved second must come back paused.
    const pausedAt = await audio.evaluate((element: HTMLAudioElement) => element.currentTime);
    await page.reload();
    await expect(page).toHaveTitle("About | Fikri Muhammad Abdillah");
    await expect(dock).toBeVisible();
    await expect(dock.locator("[data-dock-title]")).toHaveText(title);
    await expect(state).toHaveText("Paused");
    await expect(audio).toHaveJSProperty("paused", true);
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime))
      .toBeCloseTo(pausedAt, 0);

    await play.click();
    await expect(state).toHaveText("Now playing");
    await play.click();
    await expect(state).toHaveText("Paused");

    await page.goto("/outside/");
    await expect(dock.locator("[data-dock-title]")).toHaveText(title);
    await expect(dock.locator("[data-dock-state]")).toHaveText("Paused");
    await expect(sharedAudio(page)).toHaveJSProperty("paused", true);
  });

  test("minimizes to the corner and remembers where it was moved", async ({ page }) => {
    await routeAudio(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto("/outside/");
    await page.evaluate(() => document.fonts.ready);

    const dock = visibleDock(page);
    const full = dock.locator("[data-dock-full]");
    const mini = dock.locator("[data-dock-mini]");
    await expect(dock).toBeVisible();
    await expect(mini).toBeVisible();
    await expect(full).toBeHidden();

    const initialMini = (await dock.boundingBox())!;
    expect(initialMini.x + initialMini.width).toBeGreaterThan(1440 - 30);
    expect(initialMini.y + initialMini.height).toBeGreaterThan(1000 - 30);

    await dock.locator("[data-dock-expand]").click();
    await expect(full).toBeVisible();
    const initialFull = (await dock.boundingBox())!;

    await dock.locator("[data-dock-minimize]").click();
    await expect(mini).toBeVisible();
    await expect(full).toBeHidden();
    const small = (await dock.boundingBox())!;
    expect(Math.abs(small.x + small.width - (initialMini.x + initialMini.width))).toBeLessThanOrEqual(2);
    expect(Math.abs(small.y + small.height - (initialMini.y + initialMini.height))).toBeLessThanOrEqual(2);

    await dock.locator("[data-dock-expand]").click();
    await expect(full).toBeVisible();
    const grip = dock.locator("[data-dock-dragzone]");
    const gripBox = (await grip.boundingBox())!;
    await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(gripBox.x + gripBox.width / 2 - 260, gripBox.y + gripBox.height / 2 - 220, {
      steps: 8,
    });
    await page.mouse.up();

    const moved = (await dock.boundingBox())!;
    expect(initialFull.x - moved.x).toBeGreaterThan(200);
    expect(initialFull.y - moved.y).toBeGreaterThan(160);

    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await expect(dock).toBeVisible();
    await expect(full).toBeVisible();
    const restored = (await dock.boundingBox())!;
    expect(Math.abs(restored.x - moved.x)).toBeLessThanOrEqual(2);
    expect(Math.abs(restored.y - moved.y)).toBeLessThanOrEqual(2);

    await dock.locator("[data-dock-minimize]").click();
    await expect(mini).toBeVisible();
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await expect(dock).toBeVisible();
    await expect(mini).toBeVisible();
    await expect(full).toBeHidden();
  });

  test("seeks to the clicked position when the host ignores byte ranges", async ({ page }) => {
    await routeAudioWithoutRanges(page);
    await openOutside(page);
    const dock = await expandDock(page);
    const state = dock.locator("[data-dock-state]");
    const seek = dock.locator("[data-dock-seek]");
    const audio = sharedAudio(page);
    const position = () => audio.evaluate((element: HTMLAudioElement) => element.currentTime);

    // Choose the song directly from the /outside list, not through the dock.
    const row = page.locator('[data-track][data-title="Matasaburo"]');
    await row.locator(".pick").click();
    await expect(state).toHaveText("Now playing");
    await expect.poll(position).toBeGreaterThan(0.2);
    await expect(seek).toBeEnabled();

    const box = (await seek.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height / 2);

    await expect.poll(position, { timeout: 10_000 }).toBeGreaterThan(13);
    expect(await position()).toBeLessThan(20);
    await expect(dock.locator("[data-dock-time]")).toHaveText(/^0:(1[3-9])$/);
    await expect(state).toHaveText("Now playing");
  });

  test("the mini border follows rapid paused seeks, playback and navigation", async ({ page }) => {
    await routeAudio(page);
    await openOutside(page);
    const dock = visibleDock(page);
    const mini = dock.locator("[data-dock-mini]");
    const full = dock.locator("[data-dock-full]");
    const progress = mini.getByRole("progressbar", { name: "Track progress" });
    const border = mini.locator("[data-dock-mini-fill]");
    const play = full.locator("[data-dock-play]");
    const state = dock.locator("[data-dock-state]");
    const audio = sharedAudio(page);
    const position = () => audio.evaluate((element: HTMLAudioElement) => element.currentTime);
    const offset = () =>
      border.evaluate((element) => Number.parseFloat(getComputedStyle(element).strokeDashoffset));

    await expect(dock).toBeVisible();
    await expect(state).toHaveText("Ready");
    await dock.locator("[data-dock-expand]").click();
    await play.click();
    await expect(state).toHaveText("Now playing");
    await expect.poll(position).toBeGreaterThan(0.2);
    await play.click();
    await expect(state).toHaveText("Paused");
    await expect(audio).toHaveJSProperty("paused", true);

    // A burst of seeks while paused has no later playback tick to correct a stale border.
    const seek = dock.locator("[data-dock-seek]");
    await expect(seek).toBeEnabled();
    await seek.evaluate((input: HTMLInputElement) => {
      for (const value of ["200", "620"]) {
        input.value = value;
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    await expect(dock.locator("[data-dock-time]")).toHaveText("0:18");
    expect(await position()).toBeCloseTo(18.6, 1);

    const minimize = dock.locator("[data-dock-minimize]");
    await minimize.focus();
    await expect(minimize).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(mini).toBeVisible();
    await expect(full).toBeHidden();
    await expect(mini.locator("[data-dock-expand]")).toBeFocused();
    await expect(progress).toBeVisible();
    await expect(progress).toHaveAttribute("aria-valuemin", "0");
    await expect(progress).toHaveAttribute("aria-valuemax", "100");
    await expect(progress).toHaveAttribute("aria-valuenow", "62");
    await expect(progress).toHaveAttribute("aria-valuetext", "0:18 of 0:30");
    await expect(border).toHaveAttribute("pathLength", "100");
    expect(await offset()).toBeCloseTo(38, 1);

    const rowPlay = page.locator(".song[data-current] .pick");
    await rowPlay.click();
    await expect(dock).toHaveAttribute("data-playing", "true");
    await expect.poll(offset).toBeLessThan(35);
    await rowPlay.click();
    await expect(state).toHaveText("Paused");
    const paused = await position();
    const percent = Number(await progress.getAttribute("aria-valuenow"));
    expect(percent).toBeGreaterThan(63);
    expect(await offset()).toBeCloseTo(100 - percent, 0);
    const pausedText = `0:${Math.floor(paused)} of 0:30`;
    await expect(progress).toHaveAttribute("aria-valuetext", pausedText);

    await page.goto("/about/");
    await expect(mini).toBeVisible();
    await expect(full).toBeHidden();
    await expect(state).toHaveText("Paused");
    await expect(progress).toBeVisible();
    await expect(progress).toHaveAttribute("aria-valuenow", String(percent));
    await expect(progress).toHaveAttribute("aria-valuetext", pausedText);
    expect(await offset()).toBeCloseTo(100 - percent, 0);

    const expand = mini.locator("[data-dock-expand]");
    await expand.focus();
    await expect(expand).toBeFocused();
    const start = (await dock.boundingBox())!;
    const rightGap = await dock.evaluate(
      (element) => document.documentElement.clientWidth - element.getBoundingClientRect().right,
    );
    expect(rightGap).toBeLessThanOrEqual(24);
    await page.keyboard.press("Shift+ArrowLeft");
    await page.keyboard.press("Shift+ArrowUp");
    const moved = (await dock.boundingBox())!;
    expect(start.x - moved.x).toBe(48);
    expect(start.y - moved.y).toBe(48);
    await page.keyboard.press("Home");
    expect(await dock.boundingBox()).toEqual(start);
  });

  test("keeps one playing audio and the mini dock across client navigation", async ({ page }) => {
    await routeAudio(page);
    await openOutside(page);

    const dock = visibleDock(page);
    const full = dock.locator("[data-dock-full]");
    const mini = dock.locator("[data-dock-mini]");
    const state = dock.locator("[data-dock-state]");
    const audio = sharedAudio(page);
    const play = full.locator("[data-dock-play]");

    await expect(dock).toBeVisible();
    await expect(state).toHaveText("Ready");
    await dock.locator("[data-dock-expand]").click();
    await play.click();
    await expect(state).toHaveText("Now playing");
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime))
      .toBeGreaterThan(0.3);

    const token = `outside-${Date.now()}`;
    await audio.evaluate((element, value) => {
      (element as MarkedAudio).__outsideToken = value;
    }, token);
    const source = await audio.evaluate((element: HTMLAudioElement) => element.currentSrc || element.src);
    await audio.evaluate((element) => {
      const host = window as InterruptionWindow;
      const log: InterruptionLog = { pause: 0, loadstart: 0, emptied: 0 };
      host.__outsideAudioInterruptions = log;
      element.addEventListener("pause", () => (log.pause += 1));
      element.addEventListener("loadstart", () => (log.loadstart += 1));
      element.addEventListener("emptied", () => (log.emptied += 1));
    });

    await dock.locator("[data-dock-minimize]").click();
    await expect(mini).toBeVisible();
    await expect(full).toBeHidden();

    let lastTime = await audio.evaluate((element: HTMLAudioElement) => element.currentTime);
    const expectUndisturbed = async () => {
      await expect(audio).toHaveCount(1);
      await expect(page.locator("[data-audio]")).toHaveCount(1);
      expect(await audio.evaluate((element) => (element as MarkedAudio).__outsideToken)).toBe(token);
      await expect(audio).toHaveJSProperty("paused", false);
      await expect(audio).toHaveJSProperty("currentSrc", source);
      await expect(state).toHaveText("Now playing");
      await expect
        .poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime))
        .toBeGreaterThan(lastTime);
      lastTime = await audio.evaluate((element: HTMLAudioElement) => element.currentTime);
      expect(await page.evaluate(() => (window as InterruptionWindow).__outsideAudioInterruptions)).toEqual({
        pause: 0,
        loadstart: 0,
        emptied: 0,
      });
    };
    const expectMini = async () => {
      await expect(mini).toBeVisible();
      await expect(full).toBeHidden();
      await expect(dock.locator("[data-dock-title]")).toHaveText(songs[0]!.title);
    };

    await page.locator('.x2-nav a[href="/about/"]').click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/about/");
    await expect(page).toHaveTitle("About | Fikri Muhammad Abdillah");
    await expect(page.locator('#x2-nav a[aria-current="page"]')).toHaveAttribute("href", "/about/");
    await expectMini();
    await expectUndisturbed();

    // Native #contact creates an entry without Swup's history state.
    await page.locator(".x2-nav-contact").click();
    await expect(page).toHaveURL(/\/about\/#contact$/);
    await page.locator('.x2-nav a[href="/writing/"]').click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/writing/");
    await expect(page).toHaveTitle("CTF writeups | Fikri Muhammad Abdillah");
    await expect(page.locator('#x2-nav a[aria-current="page"]')).toHaveAttribute("href", "/writing/");
    await expectMini();
    await expectUndisturbed();

    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(/\/about\/#contact$/);
    await expect.poll(() => new URL(page.url()).pathname).toBe("/about/");
    await expect(page).toHaveTitle("About | Fikri Muhammad Abdillah");
    await expect(page.locator('#x2-nav a[aria-current="page"]')).toHaveAttribute("href", "/about/");
    await expectMini();
    await expectUndisturbed();

    await mini.locator("[data-dock-expand]").click();
    await expect(full).toBeVisible();
    const open = dock.locator("[data-dock-open]");
    await expect(open).toHaveAttribute("href", "/outside/#music");
    await open.click();
    await expect.poll(() => new URL(page.url()).pathname).toBe("/outside/");
    await expect(page).toHaveURL(/\/outside\/#music$/);
    await expect(page).toHaveTitle("Outside work | Fikri Muhammad Abdillah");
    await expect(page.locator('#x2-nav [data-doc="outside"]')).toHaveAttribute("aria-current", "page");
    await expect(page.locator("h1")).toHaveText("Outside work");
    await expectUndisturbed();

    await expect(page.locator("[data-track][data-current]")).toHaveAttribute("data-title", songs[0]!.title);
    await dock.locator("[data-dock-next]").click();
    await expect(dock.locator("[data-dock-title]")).toHaveText(songs[1]!.title);
    await expect(page.locator("[data-track][data-current]")).toHaveAttribute("data-title", songs[1]!.title);
    await expect(page.locator(".song[data-current] .pick")).toHaveAttribute("aria-label", /^Pause /);
    await expect(state).toHaveText("Now playing");
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime))
      .toBeGreaterThan(0.1);
    expect(await audio.evaluate((element) => (element as MarkedAudio).__outsideToken)).toBe(token);
  });

  test("opens ready and paused on every fresh page, with no session until playback", async ({ page }) => {
    test.slow();
    await routeAudio(page);
    await page.setViewportSize({ width: 1440, height: 1000 });

    const dock = visibleDock(page);
    const audio = sharedAudio(page);

    for (const path of [
      "/", "/about/", "/work/", "/challenges/", "/writing/",
      "/writing/tcp1p-international-2024/", "/writing/cyber-jawara-internationals-2024/",
      "/outside/", "/404.html",
    ]) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      await expect(dock).toBeVisible();
      await expect(dock.locator("[data-dock-mini]")).toBeVisible();
      await expect(dock.locator("[data-dock-full]")).toBeHidden();
      await expect(dock.locator("[data-dock-state]")).toHaveText("Ready");
      await expect(dock).toHaveAttribute("data-playing", "false");
      await expect(audio).toHaveCount(1);
      await expect(audio).toHaveJSProperty("paused", true);
      expect(await audio.evaluate((element: HTMLAudioElement) => element.currentTime)).toBeLessThan(0.1);
      expect(await page.evaluate(() => sessionStorage.getItem("outside-player-v2"))).toBeNull();
    }

    await dock.locator("[data-dock-expand]").click();
    await dock.locator("[data-dock-full] [data-dock-play]").click();
    await expect(dock.locator("[data-dock-state]")).toHaveText("Now playing");
    await expect
      .poll(() => page.evaluate(() => sessionStorage.getItem("outside-player-v2")))
      .not.toBeNull();
  });

  test("names a dead track and offers a retry", async ({ page }) => {
    await page.route("**/audio/outside/**", (route) =>
      route.fulfill({ status: 404, contentType: "text/plain", body: "" }),
    );
    await openOutside(page);

    const dock = visibleDock(page);
    const state = dock.locator("[data-dock-state]");
    const play = dock.locator("[data-dock-full] [data-dock-play]");
    await expandDock(page);
    await play.click();
    await expect(state).toHaveText("Track unavailable");
    await expect(play).toHaveAttribute("aria-label", "Retry");

    await expect(page.locator("[data-record]")).toBeVisible();
    await expect(page.locator("[data-record]")).toHaveAttribute(
      "href",
      /^https:\/\/music\.apple\.com\//,
    );
    await expect(page.locator(".song .open").first()).toHaveAttribute(
      "href",
      /^https:\/\/music\.apple\.com\//,
    );

    await play.click();
    await expect(state).toHaveText("Track unavailable");
  });
});

const mobileOutside = (page: Page) => page.locator("[data-m-outside]");

async function openRoom(page: Page, room: 0 | 1 | 2) {
  const mobile = mobileOutside(page);
  await mobile.locator("[data-m-room-open]").tap();
  await expect(mobile.locator("dialog#m-curtain")).toBeVisible();
  await mobile.locator(`[data-m-room='${room}']`).tap();
  await expect(mobile.locator("dialog#m-curtain")).toBeHidden();
  await expect(mobile.locator("[data-m-collection]:visible")).toHaveCount(1);
  await expect(mobile.locator(`[data-m-collection='${room}']`)).toBeVisible();
}

test.describe("Outside work on the phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("opens the curtain dock by touch and keyboard to switch all three rooms", async ({ page }) => {
    await page.goto("/outside/");
    await page.evaluate(() => document.fonts.ready);
    const mobile = mobileOutside(page);
    const dock = mobile.locator("[data-m-room-open]");
    const curtain = mobile.locator("dialog#m-curtain");

    await expect(mobile).toBeVisible();
    await expect(dock).toHaveAttribute("aria-expanded", "false");
    await expect(dock).toContainText(/Music/i);
    await expect(mobile.locator("[data-m-collection='0']")).toBeVisible();
    await expect(mobile.locator("[data-m-collection]:visible")).toHaveCount(1);

    await dock.tap();
    await expect(dock).toHaveAttribute("aria-expanded", "true");
    await expect(curtain).toBeVisible();
    await expect(mobile.locator("[data-m-room]")).toHaveCount(3);
    await expect(mobile.locator("[data-m-room='0']")).toContainText(/Music/i);
    await expect(mobile.locator("[data-m-room='1']")).toContainText(/Books & Manga/i);
    await expect(mobile.locator("[data-m-room='2']")).toContainText(/Games/i);
    await expect(mobile.locator("[data-m-room='0']")).toHaveAttribute("aria-pressed", "true");
    await mobile.locator("[data-m-room-close]").tap();
    await expect(curtain).toBeHidden();
    await expect(dock).toHaveAttribute("aria-expanded", "false");
    await expect(mobile.locator("[data-m-collection='0']")).toBeVisible();

    await dock.tap();
    await mobile.locator("[data-m-room='1']").tap();
    await expect(curtain).toBeHidden();
    await expect(dock).toHaveAttribute("aria-expanded", "false");
    await expect(dock).toContainText(/Books & Manga/i);
    await expect(mobile.locator("[data-m-collection='1']")).toBeVisible();
    await expect(mobile.locator("[data-m-collection]:visible")).toHaveCount(1);
    await expect(mobile.locator("[data-m-room='1']")).toHaveAttribute("aria-pressed", "true");
    await expect(mobile.locator("[data-m-room='0']")).toHaveAttribute("aria-pressed", "false");

    await dock.tap();
    await mobile.locator("[data-m-room='2']").tap();
    await expect(curtain).toBeHidden();
    await expect(dock).toContainText(/Games/i);
    await expect(mobile.locator("[data-m-collection='2']")).toBeVisible();
    await expect(mobile.locator("[data-m-collection]:visible")).toHaveCount(1);
    await expect(mobile.locator("[data-m-room='2']")).toHaveAttribute("aria-pressed", "true");

    await dock.tap();
    await mobile.locator("[data-m-room='0']").tap();
    await expect(curtain).toBeHidden();
    await expect(mobile.locator("[data-m-collection='0']")).toBeVisible();
    await expect(dock).toContainText(/Music/i);

    // Keyboard: Enter opens, Tab stays inside the native dialog, Enter picks
    // a room, and Escape closes without changing it.
    await dock.focus();
    await page.keyboard.press("Enter");
    await expect(curtain).toBeVisible();
    await expect(dock).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    expect(await curtain.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await mobile.locator("[data-m-room='2']").focus();
    await page.keyboard.press("Enter");
    await expect(curtain).toBeHidden();
    await expect(dock).toContainText(/Games/i);
    await expect(mobile.locator("[data-m-collection='2']")).toBeVisible();

    await dock.focus();
    await page.keyboard.press("Enter");
    await expect(curtain).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(curtain).toBeHidden();
    await expect(dock).toBeFocused();
    await expect(dock).toHaveAttribute("aria-expanded", "false");
    await expect(mobile.locator("[data-m-collection='2']")).toBeVisible();
  });

  test("shows all songs and books ungated, plays through the shared player, and isolates the rooms", async ({ page }) => {
    await routeAudio(page);
    await page.goto("/outside/");
    await page.evaluate(() => document.fonts.ready);
    const mobile = mobileOutside(page);
    const music = mobile.locator("[data-m-collection='0']");

    await expect(mobile).toBeVisible();
    await expect(music).toBeVisible();
    await expect(music.locator("[data-m-song]")).toHaveCount(songs.length);
    await expect(music.locator("[data-m-song]:visible")).toHaveCount(songs.length);
    await expect(music.locator("[data-m-play]")).toHaveCount(songs.length);
    await expect(music.locator("[data-m-song] a[target='_blank']")).toHaveCount(songs.length);
    await expect(music.locator("a[href*='Song%20recommendation']")).toHaveCount(1);
    await expect(music.locator("a[href*='Song%20recommendation']")).toBeVisible();

    const audio = sharedAudio(page);
    const first = music.locator("[data-m-song='0']");
    const third = music.locator("[data-m-song='2']");
    await expect(audio).toHaveJSProperty("paused", true);
    await first.locator("[data-m-play]").tap();
    await expect(first).toHaveAttribute("data-current");
    await expect(first).toHaveAttribute("data-playing", "true");
    await expect(audio).toHaveJSProperty("paused", false);
    await expect(first.locator(".m-levels")).toBeVisible();
    await expect(page.locator("[data-dock-title]")).toHaveText(songs[0]!.title);
    await expect
      .poll(() => audio.evaluate((element: HTMLAudioElement) => element.currentTime))
      .toBeGreaterThan(0.2);

    await first.locator("[data-m-play]").tap();
    await expect(first).not.toHaveAttribute("data-playing", "true");
    await expect(first).toHaveAttribute("data-current");
    await expect(first.locator(".m-levels")).toBeHidden();
    await expect(audio).toHaveJSProperty("paused", true);

    await third.locator("[data-m-play]").tap();
    await expect(third).toHaveAttribute("data-current");
    await expect(third).toHaveAttribute("data-playing", "true");
    await expect(first).not.toHaveAttribute("data-current");
    await expect(audio).toHaveJSProperty("paused", false);

    await openRoom(page, 1);
    await expect(page.locator("[data-floating-player]")).toBeVisible();
    await expect(page.locator("[data-dock-title]")).toHaveText(songs[2]!.title);
    await expect(audio).toHaveJSProperty("paused", false);
    const booksRoom = mobile.locator("[data-m-collection='1']");
    await expect(booksRoom).toBeVisible();
    await expect(mobile.locator("[data-m-collection='0']")).toBeHidden();
    await expect(mobile.locator("[data-m-collection='2']")).toBeHidden();
    await expect(mobile.locator("[data-m-book]").first()).toBeVisible();
    await expect(mobile.locator("[data-m-book] [data-m-preview]")).toHaveCount(books.length);
    await expect(mobile.locator("[data-m-book] a[target='_blank']")).toHaveCount(books.length);
    await expect(mobile.locator("[data-m-book] a[target='_blank']:visible")).toHaveCount(books.length);
    await expect(booksRoom.locator("[data-m-song], [data-m-play], a[href*='Song%20recommendation']")).toHaveCount(0);
    await expect(mobile.locator("a[href*='Song%20recommendation']")).toHaveCount(1);
    await expect(music.locator("a[href*='Song%20recommendation']")).toHaveCount(1);

    await openRoom(page, 0);
    await expect(page.locator("[data-floating-player]")).toBeVisible();
    await expect(page.locator("[data-dock-title]")).toHaveText(songs[2]!.title);
    await third.locator("[data-m-play]").tap();
    await expect(audio).toHaveJSProperty("paused", true);
  });

  test("shows the Games hero and four record toggles without leaking other rooms", async ({ page }) => {
    await page.goto("/outside/");
    await page.evaluate(() => document.fonts.ready);
    const mobile = mobileOutside(page);
    const hero = games.find((game) => game.featured);
    const records = games.filter((game) => !game.featured);
    expect(hero).toBeTruthy();
    expect(records).toHaveLength(4);

    await openRoom(page, 2);
    const gamesRoom = mobile.locator("[data-m-collection='2']");
    await expect(gamesRoom).toBeVisible();
    await expect(mobile.locator("[data-m-collection='0']")).toBeHidden();
    await expect(mobile.locator("[data-m-collection='1']")).toBeHidden();
    await expect(gamesRoom).toContainText(hero!.title);
    await expect(page.locator("[data-floating-player]")).toBeVisible();
    await expect(gamesRoom.locator("[data-m-game]")).toHaveCount(records.length);
    await expect(gamesRoom.locator("[data-m-game]").filter({ hasText: hero!.title })).toHaveCount(0);
    await expect(gamesRoom.locator("[data-m-game][aria-expanded='false']")).toHaveCount(records.length);
    await expect(gamesRoom.locator("[data-m-game-panel]")).toHaveCount(records.length);
    await expect(gamesRoom.locator("[data-m-game-panel]:visible")).toHaveCount(0);
    await expect(gamesRoom.locator("[data-m-game-panel] [data-m-game-close]")).toHaveCount(records.length);
    await expect(gamesRoom.locator("[data-m-song], [data-m-play], [data-m-book], [data-m-preview], a[href*='Song%20recommendation']")).toHaveCount(0);

    const firstRecord = gamesRoom.locator("[data-m-game]").first();
    const lastCard = (await gamesRoom.locator("[data-m-game]").last().boundingBox())!;
    expect(lastCard.y + lastCard.height).toBeLessThan((await mobile.locator("[data-m-room-open]").boundingBox())!.y);
    await firstRecord.tap();
    await expect(firstRecord).toHaveAttribute("aria-expanded", "true");
    const openPanel = gamesRoom.locator("[data-m-game-panel]:visible");
    await expect(openPanel).toHaveCount(1);
    await expect(openPanel).toContainText(records[0]!.story);
    await expect(openPanel.locator("[data-m-game-close]")).toBeVisible();
    await openPanel.locator("[data-m-game-close]").tap();
    await expect(firstRecord).toHaveAttribute("aria-expanded", "false");
    await expect(gamesRoom.locator("[data-m-game-panel]:visible")).toHaveCount(0);

    const secondRecord = gamesRoom.locator("[data-m-game]").nth(1);
    await secondRecord.tap();
    await expect(secondRecord).toHaveAttribute("aria-expanded", "true");
    await expect(gamesRoom.locator("[data-m-game-panel]:visible")).toHaveCount(1);

    const duel = gamesRoom.locator("[data-m-game]").filter({ hasText: "Yu-Gi-Oh!" });
    const paper = await duel.evaluate(el => getComputedStyle(el).backgroundColor);
    const highlight = await gamesRoom.locator(".m-game-hero header").evaluate(el => getComputedStyle(el).backgroundColor);
    expect(highlight).not.toBe(paper);
    await duel.tap();
    await expect(secondRecord).toHaveAttribute("aria-expanded", "false");
    await expect(duel).toHaveAttribute("aria-expanded", "true");
    await expect(duel).toHaveCSS("background-color", highlight);
    await expect(secondRecord).toHaveCSS("background-color", paper);
    await expect(duel).toHaveCSS("box-shadow", "none");
    await expect(duel.locator(".m-i-plus")).toBeVisible();
    await expect(openPanel).toContainText("Yu-Gi-Oh!");
    await duel.tap();
    await expect(openPanel).toHaveCount(0);
    await expect(duel).toHaveCSS("background-color", paper);
  });

  test("filters books by kind and opens a quick view dialog", async ({ page }) => {
    await page.goto("/outside/");
    await page.evaluate(() => document.fonts.ready);
    const mobile = mobileOutside(page);
    await openRoom(page, 1);
    await expect(mobile.locator("[data-m-filter]")).toHaveCount(4);
    for (const kind of ["all", "manhwa", "manga", "book"] as const) {
      await expect(mobile.locator(`[data-m-filter='${kind}']`)).toHaveCount(1);
    }
    await expect(mobile.locator("[data-m-book] [data-m-preview]:visible")).toHaveCount(books.length);

    await page.evaluate(() => window.scrollTo(0, 1100));
    await mobile.locator("[data-m-filter='manga']").tap();
    const tabs = (await mobile.locator(".m-book-filters").boundingBox())!;
    const cover = (await mobile.locator("[data-m-preview]:visible").first().boundingBox())!;
    expect(Math.abs(tabs.y)).toBeLessThan(1);
    expect(cover.y).toBeGreaterThanOrEqual(tabs.y + tabs.height);
    expect(cover.y - tabs.height).toBeLessThan(20);

    for (const kind of ["manhwa", "manga", "book", "all"] as const) {
      await mobile.locator(`[data-m-filter='${kind}']`).tap();
      const expected = kind === "all" ? books : books.filter((book) => book.kind.toLowerCase() === kind);
      await expect(mobile.locator("[data-m-book] [data-m-preview]:visible")).toHaveCount(expected.length);
      await expect(mobile.locator("[data-m-book] a[target='_blank']:visible")).toHaveCount(expected.length);
      const hrefs = await mobile.locator("[data-m-book] a[target='_blank']:visible").evaluateAll(
        (links) => links.map((link) => link.getAttribute("href")),
      );
      expect(new Set(hrefs)).toEqual(new Set(expected.map((book) => book.href)));
    }

    await mobile.locator("[data-m-filter='manhwa']").tap();
    const firstBook = books.find((book) => book.kind === "Manhwa")!;
    await expect(mobile.locator("[data-m-book] a[target='_blank']:visible").first()).toHaveAttribute("href", firstBook.href);
    await mobile.locator("[data-m-book] [data-m-preview]:visible").first().tap();

    const view = page.locator("dialog#m-book-view");
    await expect(view).toBeVisible();
    await expect(view.locator("h2")).toContainText(firstBook.title);
    await expect(view.locator(`a[href="${firstBook.href}"]`)).toHaveCount(1);
    await expect(view.locator("[data-m-book-close]")).toBeVisible();
    await view.locator("[data-m-book-close]").tap();
    await expect(view).toBeHidden();
    await expect(mobile.locator("[data-m-preview]:visible").first()).toBeFocused();

    await mobile.locator("[data-m-book] [data-m-preview]:visible").first().tap();
    await expect(view).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(view).toBeHidden();
  });
});

test.describe("Outside work without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("keeps every entry and outbound link, and removes controls that would be dead", async ({ page }) => {
    await routeAudio(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/outside/");

    await expect(page.locator("[data-floating-player]:visible")).toHaveCount(0);
    await expect(page.locator("[data-player]")).toHaveCount(0);
    await expect(page.locator("[data-full]")).toHaveCount(0);
    await expect(page.locator(".player")).toHaveCount(0);
    await expect(page.locator("[data-track-prev]")).toBeHidden();
    await expect(page.locator(".song")).toHaveCount(songs.length);
    await expect(page.locator(".song:visible")).toHaveCount(songs.length);
    await expect(page.locator(".song .open")).toHaveCount(songs.length);
    await expect(page.locator("[data-book]")).toHaveCount(books.length);
    await expect(page.locator("[data-record]")).toHaveAttribute("href", /^https:\/\//);
  });

  test("keeps all three phone rooms readable with their links", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/outside/");
    const mobile = mobileOutside(page);
    const gameLinks = games.flatMap((game) => game.links ?? []);
    await expect(mobile).toBeVisible();
    await expect(mobile.locator("[data-m-collection]")).toHaveCount(3);
    await expect(mobile.locator("[data-m-collection]:visible")).toHaveCount(3);
    await expect(mobile.locator("button:visible")).toHaveCount(0);
    await expect(mobile.locator("dialog#m-curtain")).toBeHidden();
    await expect(mobile.locator("dialog#m-book-view")).toBeHidden();
    await expect(mobile.locator("[data-m-collection='0'] [data-m-song] a[target='_blank']:visible")).toHaveCount(songs.length);
    await expect(mobile.locator("[data-m-collection='0'] a[href*='Song%20recommendation']:visible")).toHaveCount(1);
    await expect(mobile.locator("[data-m-collection='1'] [data-m-book] a[target='_blank']:visible")).toHaveCount(books.length);
    await expect(mobile.locator("[data-m-collection='2'] a[target='_blank']:visible")).toHaveCount(gameLinks.length);
    await expect(mobile.locator("[data-m-collection='2']")).toContainText(games.find((game) => game.featured)!.title);
  });
});
