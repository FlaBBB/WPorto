import { expect, test } from "@playwright/test";
import { work } from "../src/data/copy";

const CHAPTERS = work.chapters;
const PROJECTS = [work.bingung, work.turnGuard, work.discordMcp, work.translator, work.wordychain];

test.use({ viewport: { width: 360, height: 800 }, contextOptions: { reducedMotion: "reduce" } });

test.describe("mobile Work", () => {
  test("keeps five names, summaries and sources reachable while the details are closed", async ({ page }) => {
    await page.goto("/work/");
    const phone = page.locator('[data-m-page="work"]');
    await expect(phone).toBeVisible();
    const articles = phone.locator("article.m-project");
    await expect(articles).toHaveCount(PROJECTS.length);

    for (const [i, project] of PROJECTS.entries()) {
      const article = articles.nth(i);
      const chapter = CHAPTERS[i]!;
      const source = project.links[0]!;

      await expect(article.locator("h2")).toBeVisible();
      await expect(article.locator("h2")).toContainText(chapter.name);
      await expect(article.locator(".m-project-summary")).toBeVisible();
      await expect(article.locator(".m-project-summary")).toHaveText(project.mobileSummary);
      await expect(article.locator(".m-inside > p").first()).toHaveText(project.summary);

      const details = article.locator("details.m-project-details");
      await expect(details).toHaveCount(1);
      await expect(details.locator("summary")).toBeVisible();
      expect(await details.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(false);

      // Opening the repository should never require opening the example.
      const sourceLink = article.locator(`a[href="${source.href}"]`).filter({ visible: true });
      await expect(sourceLink).toHaveCount(1);
      await expect(sourceLink).toHaveAccessibleName(new RegExp(source.label, "i"));
      expect(await sourceLink.evaluate((el) => el.closest("details.m-project-details") === null)).toBe(true);
    }
  });

  test("the first two details run their demos after expanding", async ({ page }) => {
    await page.goto("/work/");
    const articles = page.locator('[data-m-page="work"] article.m-project');
    const first = articles.nth(0);
    const second = articles.nth(1);

    const bingung = first.locator("details.m-project-details");
    await bingung.locator("summary").click();
    expect(await bingung.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(true);

    const outcome = first.locator("[data-m-outcome]");
    await expect(outcome).toBeVisible();
    await expect(outcome).toHaveText(work.bingung.toggle.before.outcome);
    await first.locator('[data-m-sql="after"]').click();
    await expect(outcome).toHaveText(work.bingung.toggle.after.outcome);
    await expect(first.locator('[data-m-sql="after"]')).toHaveAttribute("aria-pressed", "true");

    const guard = second.locator("details.m-project-details");
    await guard.locator("summary").click();
    const checks = second.locator("[data-m-check]");
    await expect(checks).toHaveCount(work.turnGuard.checklist.length);
    const verify = second.getByRole("checkbox", { name: "Verify the change" });
    await expect(verify).not.toBeChecked();
    await verify.check();
    await expect(verify).toBeChecked();
    await expect(second.locator("[data-m-check-out]")).toHaveText("All done · Allow stop");
    await verify.uncheck();
    const open = work.turnGuard.checklist.filter((item) => !item.done).length;
    await expect(second.locator("[data-m-check-out]")).toHaveText(`${open} open · Remind the agent`);
  });

  test("opens shared project links and keeps a newly opened example in view", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/work/#translator");
    await expect(page.locator("#m-translator")).toBeInViewport({ ratio: 1 });
    await page.goto("/work/#bingung");
    await expect(page.locator("#m-bingung")).toBeInViewport({ ratio: 1 });
    const discord = page.locator(".m-project").nth(2);
    await discord.locator("summary").click();
    await expect(discord.locator(".m-demo")).toBeInViewport({ ratio: 1 });
  });

  test("fits 320px without sideways scroll", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/work/");
    const phone = page.locator('[data-m-page="work"]');
    await expect(phone).toBeVisible();
    const articles = phone.locator("article.m-project");
    await expect(articles).toHaveCount(PROJECTS.length);
    await page.evaluate(() => document.fonts.ready);

    const pageOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(pageOverflow, "page at 320px").toBeLessThanOrEqual(1);
    const mini = page.locator("[data-dock-mini]");
    await expect(mini).toBeVisible();
    const right = await articles.first().evaluate((el) => el.getBoundingClientRect().right);
    expect((await mini.boundingBox())!.x).toBeGreaterThanOrEqual(right);
    for (const article of await articles.all()) {
      await article.locator("summary").click();
      await expect(article.locator(".m-demo")).toBeVisible();
      expect(await article.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
    const spills = await articles.evaluateAll((els) => els.map((el) => el.scrollWidth - el.clientWidth));
    for (const [i, spill] of spills.entries()) {
      expect(spill, `project ${i + 1} at 320px`).toBeLessThanOrEqual(1);
    }
  });
});
