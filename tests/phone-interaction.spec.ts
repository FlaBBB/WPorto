import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function expectCategory(page: Page, name: string, count: number) {
  const picked = page.locator(".m-filters [aria-pressed=true]");
  await expect(picked).toHaveAttribute("data-m-filter", name);
  const rows = page.locator("[data-m-challenge]:visible");
  await expect(rows).toHaveCount(count);
  if (name !== "All") await expect(page.locator(`[data-m-challenge]:visible:not([data-cat="${name}"])`)).toHaveCount(0);
  await expect(page.locator("[data-m-filter-count]")).toHaveText(`${count} of 22`);
}

test("About keeps the alias and nine roles in the text, without controls over the art", async ({ page }) => {
  await page.goto("/about/#name");
  await expect(page.locator(".m-profile :is(button, summary, a)")).toHaveCount(0);
  const origin = page.locator(".m-origin");
  const story = origin.locator(".m-origin-story");
  await expect(origin).toHaveAttribute("open", "");
  await expect(story).toBeVisible();
  await origin.locator("summary").tap();
  await expect(origin).not.toHaveAttribute("open", "");
  await expect(story).toBeHidden();
  await origin.locator("summary").tap();
  await expect(origin).toHaveAttribute("open", "");
  await expect(story).toBeVisible();

  await expect(page.locator(".m-job")).toHaveCount(9);
  const job = page.locator(".m-job").filter({ has: page.locator(".m-job-note p") }).first();
  const note = job.locator(".m-job-note p");
  const noteText = ((await note.textContent()) ?? "").trim();
  expect(noteText).not.toBe("");
  await expect(note).toBeHidden();
  await job.locator("summary").tap();
  await expect(job).toHaveAttribute("open", "");
  await expect(note).toBeVisible();
  await expect(note).toHaveText(noteText);
});

test("sweeping the category names filters real challenges without a second control", async ({ page }) => {
  await page.goto("/challenges/");
  await expect(page.locator(".m-archive input")).toHaveCount(0);
  await expectCategory(page, "All", 22);
  const left = (await page.locator('[data-m-filter="All"]').boundingBox())!;
  const right = (await page.locator('[data-m-filter="Web"]').boundingBox())!;
  const y = left.y + left.height / 2;
  await page.mouse.move(left.x + 12, y);
  await page.mouse.down();
  await page.mouse.move(right.x + 10, y, { steps: 8 });
  await expectCategory(page, "Web", 1);
  await page.mouse.up();
  await expectCategory(page, "Web", 1);
  await expect(page.locator(".m-event:visible h2")).toHaveText(["Seleksi Internal LKS 2024"]);
  const row = page.locator("a[data-m-challenge]:visible");
  await expect(row).toHaveAccessibleName(/rrec.*View on GitHub/);
  await expect(row).toBeInViewport({ ratio: 1 });
  // Check a genuine one-tap navigation without depending on GitHub.
  const destination = "https://github.com/FlaBBB/ctf-challenges/tree/HEAD/seleksi-lks-2024/rrec";
  await page.context().route(destination, route => route.fulfill({ body: "rrec" }));
  const popup = page.waitForEvent("popup");
  await row.tap();
  const source = await popup;
  await expect(source).toHaveURL(destination);
  await source.close();
});

test("tap, keyboard and wrapping share one filter, including single results", async ({ page }) => {
  await page.goto("/challenges/");
  const active = page.locator(".m-filters [aria-pressed=true]");
  await expectCategory(page, "All", 22);
  await active.press("ArrowRight");
  await expectCategory(page, "Reverse", 16);
  await active.press("ArrowRight");
  await expectCategory(page, "Pwn", 3);
  await page.locator('[data-m-filter="Chain"]').tap();
  await expectCategory(page, "Chain", 2);
  await active.press("ArrowRight");
  await expectCategory(page, "Web", 1);
  await active.press("ArrowRight");
  await expectCategory(page, "All", 22);
  await active.press("ArrowLeft");
  await expectCategory(page, "Web", 1);
  await page.locator('[data-m-filter="All"]').tap();
  await expectCategory(page, "All", 22);
});
