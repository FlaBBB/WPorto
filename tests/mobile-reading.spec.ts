import { expect, test, type Page } from "@playwright/test";

const posts = [
  { name: "TCP1P", path: "/writing/tcp1p-international-2024/" },
  { name: "Cyber Jawara", path: "/writing/cyber-jawara-internationals-2024/" },
];

const phones = [
  { width: 320, height: 640 },
  { width: 390, height: 844 },
];

async function readOnPhone(page: Page, path: string, width: number, height: number) {
  await page.setViewportSize({ width, height });
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
  const label = `${path} at ${width}px`;

  const reading = await page.evaluate(() => {
    const title = document.querySelector<HTMLElement>("#article-title");
    const deck = document.querySelector<HTMLElement>(".article-deck");
    const prose = document.querySelector<HTMLElement>(".article-body .prose");
    if (!title || !deck || !prose) return null;
    const paragraph = [...document.querySelectorAll<HTMLElement>(".article-body .prose > p")]
      .filter((el) => el.getClientRects().length > 0 && (el.textContent ?? "").trim().length > 60)
      .sort((a, b) => (b.textContent ?? "").length - (a.textContent ?? "").length)[0];
    if (!paragraph) return null;
    const style = getComputedStyle(paragraph);
    const rect = paragraph.getBoundingClientRect();
    const fontSize = Number.parseFloat(style.fontSize);
    const lineHeight = style.lineHeight === "normal" ? fontSize * 1.2 : Number.parseFloat(style.lineHeight);
    return {
      title: (title.textContent ?? "").trim(),
      titleVisible: title.getClientRects().length > 0,
      deckVisible: deck.getClientRects().length > 0 && deck.getBoundingClientRect().height > 0,
      proseVisible: prose.getClientRects().length > 0 && prose.getBoundingClientRect().height > 0,
      proseLength: (prose.textContent ?? "").trim().length,
      overflow: document.documentElement.scrollWidth - innerWidth,
      paragraphLength: (paragraph.textContent ?? "").trim().length,
      fontSize,
      sameFace: style.fontFamily === getComputedStyle(prose).fontFamily,
      lineHeightRatio: lineHeight / fontSize,
      left: rect.left,
      right: rect.right,
      width: rect.width,
    };
  });
  expect(reading, `${label} has readable article content`).not.toBeNull();
  expect(reading!.title.length, `${label} title text`).toBeGreaterThan(5);
  expect(reading!.titleVisible, `${label} title`).toBe(true);
  expect(reading!.deckVisible, `${label} deck`).toBe(true);
  expect(reading!.proseVisible, `${label} prose`).toBe(true);
  expect(reading!.proseLength, `${label} article prose`).toBeGreaterThan(1000);
  expect(reading!.overflow, `${label} before opening code`).toBeLessThanOrEqual(1);
  expect(reading!.paragraphLength, `${label} paragraph text`).toBeGreaterThan(80);
  expect(reading!.sameFace, `${label} paragraphs use the article typeface`).toBe(true);
  expect(reading!.fontSize, `${label} prose font size`).toBeGreaterThanOrEqual(16);
  expect(reading!.lineHeightRatio, `${label} prose line height`).toBeGreaterThanOrEqual(1.45);
  expect(reading!.width, `${label} prose column width`).toBeGreaterThanOrEqual(width * 0.6);
  expect(reading!.left, `${label} prose left edge`).toBeGreaterThanOrEqual(-1);
  expect(reading!.right, `${label} prose right edge`).toBeLessThanOrEqual(width + 1);

  const longCodeIndex = await page.locator(".codeblock").evaluateAll((blocks) =>
    blocks.findIndex((block) => block.getAttribute("data-minimized") === "true" && block.getClientRects().length > 0),
  );
  expect(longCodeIndex, `${label} has a long minimized listing`).toBeGreaterThanOrEqual(0);
  const longCode = page.locator(".codeblock").nth(longCodeIndex);
  const toggle = longCode.locator(".cb-toggle");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");

  await toggle.tap();
  const opened = await longCode.evaluate((block) => {
    const body = block.querySelector<HTMLElement>(".cb-body");
    const pre = block.querySelector<HTMLElement>(".cb-pre");
    const rect = block.getBoundingClientRect();
    return {
      minimized: block.getAttribute("data-minimized"),
      expanded: block.querySelector(".cb-toggle")?.getAttribute("aria-expanded"),
      bodyVisible: !!body && body.getClientRects().length > 0,
      preVisible: !!pre && pre.getClientRects().length > 0,
      lineSize: parseFloat(getComputedStyle(block.querySelector(".cb-pre .line")!).fontSize),
      lines: block.querySelectorAll(".line:not([hidden])").length,
      left: rect.left,
      right: rect.right,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(opened.minimized, `${label} opened long code`).toBe("false");
  expect(opened.expanded, `${label} long code toggle`).toBe("true");
  expect(opened.bodyVisible, `${label} long code body`).toBe(true);
  expect(opened.preVisible, `${label} long code pre`).toBe(true);
  expect(opened.lineSize, `${label} renders code at full size`).toBeGreaterThanOrEqual(13);
  expect(opened.lines, `${label} expanded lines`).toBeGreaterThan(50);
  expect(opened.left, `${label} code block left edge`).toBeGreaterThanOrEqual(-1);
  expect(opened.right, `${label} code block right edge`).toBeLessThanOrEqual(width + 1);
  expect(opened.overflow, `${label} after opening long code`).toBeLessThanOrEqual(1);

  await expect(page.locator(".cb-wrap").first()).toBeAttached();
  const candidate = await page.evaluate(() => {
    const blocks = [...document.querySelectorAll<HTMLElement>(".codeblock")];
    for (const [index, block] of blocks.entries()) {
      if (block.dataset.minimized === "true") continue;
      const wrap = block.querySelector<HTMLElement>(".cb-wrap");
      const body = block.querySelector<HTMLElement>(".cb-body");
      if (!wrap || !body || wrap.getAttribute("aria-pressed") !== "false") continue;
      if (!block.getClientRects().length || !body.getClientRects().length) continue;
      const spill = body.scrollWidth - body.clientWidth;
      if (spill > 1) return { index, spill };
    }
    return null;
  });
  expect(candidate, `${label} has an unwrapped long listing`).not.toBeNull();
  expect(candidate!.spill, `${label} unwrapped listing spills`).toBeGreaterThan(1);
  const block = page.locator(".codeblock").nth(candidate!.index);
  const wrap = block.locator(".cb-wrap");

  await wrap.tap();
  const wrapped = await block.evaluate((el) => {
    const body = el.querySelector<HTMLElement>(".cb-body")!;
    const pre = el.querySelector<HTMLElement>(".cb-pre")!;
    const line = pre.querySelector<HTMLElement>(".line")!;
    return {
      pressed: el.querySelector(".cb-wrap")?.getAttribute("aria-pressed"),
      dataWrap: pre.getAttribute("data-wrap"),
      spill: body.scrollWidth - body.clientWidth,
      whiteSpace: getComputedStyle(line).whiteSpace,
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(wrapped.pressed, `${label} wrap pressed`).toBe("true");
  expect(wrapped.dataWrap, `${label} wrap attribute`).toBe("true");
  expect(wrapped.spill, `${label} wrapped listing fits`).toBeLessThanOrEqual(1);
  expect(["pre-wrap", "break-spaces"], `${label} wrapped line style`).toContain(wrapped.whiteSpace);
  expect(wrapped.overflow, `${label} with wrap on`).toBeLessThanOrEqual(1);

  await wrap.tap();
  const unwrapped = await block.evaluate((el) => {
    const pre = el.querySelector<HTMLElement>(".cb-pre")!;
    return {
      pressed: el.querySelector(".cb-wrap")?.getAttribute("aria-pressed"),
      dataWrap: pre.getAttribute("data-wrap"),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  expect(unwrapped.pressed, `${label} wrap released`).toBe("false");
  expect(unwrapped.dataWrap, `${label} wrap attribute released`).toBe("false");
  expect(unwrapped.overflow, `${label} with wrap off`).toBeLessThanOrEqual(1);

  const toc = page.locator("#m-toc");
  await page.locator(".article-head [data-m-toc-open]").tap();
  await expect(toc).toBeVisible();
  await expect(toc.locator(".m-toc-row--sub").first()).toBeAttached();
  const tocInfo = await page.evaluate(() => {
    const h2s = [...document.querySelectorAll<HTMLElement>(".prose h2[id]")];
    const h3s = [...document.querySelectorAll<HTMLElement>(".prose h3[id]")];
    const rows = [...document.querySelectorAll<HTMLElement>("#m-toc [data-m-toc-link]")];
    const h2 = h2s[1];
    const h3 = h3s.at(-1);
    return {
      h2Count: h2s.length,
      h3Count: h3s.length,
      rowCount: rows.length,
      subCount: document.querySelectorAll("#m-toc .m-toc-row--sub").length,
      h2Id: h2?.id,
      h3Id: h3?.id,
      h2Href: rows.find((row) => row.dataset.id === h2?.id)?.getAttribute("href"),
      h3Href: rows.find((row) => row.dataset.id === h3?.id)?.getAttribute("href"),
    };
  });
  expect(tocInfo.h2Count, `${label} chapter headings`).toBeGreaterThan(1);
  expect(tocInfo.h3Count, `${label} subheadings`).toBeGreaterThan(0);
  expect(tocInfo.rowCount, `${label} chapter rows`).toBe(tocInfo.h2Count + tocInfo.h3Count);
  expect(tocInfo.subCount, `${label} subheading rows`).toBe(tocInfo.h3Count);
  expect(tocInfo.h2Id, `${label} h2 target`).toBeTruthy();
  expect(tocInfo.h3Id, `${label} h3 target`).toBeTruthy();
  expect(tocInfo.h2Href, `${label} h2 row link`).toBe(`#${tocInfo.h2Id}`);
  expect(tocInfo.h3Href, `${label} h3 row link`).toBe(`#${tocInfo.h3Id}`);

  const h2Row = toc.locator(`[data-m-toc-link][data-id="${tocInfo.h2Id}"]`);
  const h3Row = toc.locator(`[data-m-toc-link][data-id="${tocInfo.h3Id}"]`);
  await h2Row.tap();
  await expect(toc).toBeHidden();
  expect(new URL(page.url()).hash, `${label} h2 hash`).toBe(`#${tocInfo.h2Id}`);
  const h2 = page.locator(`.prose h2[id="${tocInfo.h2Id}"]`);
  await expect(h2).toBeInViewport();
  const backToChapters = h2.locator(".m-section-link");
  await expect(backToChapters).toBeVisible();
  await backToChapters.tap();
  await expect(toc).toBeVisible();

  await h3Row.tap();
  await expect(toc).toBeHidden();
  expect(new URL(page.url()).hash, `${label} h3 hash`).toBe(`#${tocInfo.h3Id}`);
  await expect(page.locator(`.prose h3[id="${tocInfo.h3Id}"]`)).toBeInViewport();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    `${label} after chapter jumps`,
  ).toBeLessThanOrEqual(1);
}

test.describe("mobile Writing reading", () => {
  test.use({ hasTouch: true });

  for (const post of posts) {
    test(`${post.name} reads comfortably at 320–390px`, async ({ page }) => {
      test.slow();
      for (const { width, height } of phones) {
        await readOnPhone(page, post.path, width, height);
      }
    });
  }

  test("revealed flag and Hide stay slim with a 44px tap area", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/writing/cyber-jawara-internationals-2024/");
    await page.evaluate(() => document.fonts.ready);

    for (const selector of [".flag-block", ".challenge-rows > div:has(.challenge-flag)"]) {
      const row = page.locator(selector).first();
      const details = row.locator("details.flag");
      const summary = details.locator("summary");
      const copy = details.locator(".flag-copy");

      await row.scrollIntoViewIfNeeded();
      await summary.tap();
      await expect(details).toHaveJSProperty("open", true);

      const metrics = await details.evaluate((el) => {
        const s = el.querySelector<HTMLElement>("summary")!;
        const c = el.querySelector<HTMLElement>(".flag-copy")!;
        const sr = s.getBoundingClientRect();
        const cr = c.getBoundingClientRect();
        const hitSummary = document.elementFromPoint(sr.left + sr.width / 2, sr.top - 6);
        const hitCopy = document.elementFromPoint(cr.left + cr.width / 2, cr.top - 6);
        return {
          summaryH: sr.height,
          copyH: cr.height,
          hitSummary: hitSummary === s || s.contains(hitSummary),
          hitCopy: hitCopy === c || c.contains(hitCopy),
          overflow: document.documentElement.scrollWidth - innerWidth,
        };
      });

      expect(metrics.summaryH, `${selector} Hide height`).toBeLessThanOrEqual(30);
      expect(metrics.copyH, `${selector} flag box height`).toBeLessThanOrEqual(30);
      expect(metrics.hitSummary, `${selector} extended Hide tap area`).toBe(true);
      expect(metrics.hitCopy, `${selector} extended flag copy tap area`).toBe(true);
      expect(metrics.overflow, `${selector} overflow`).toBeLessThanOrEqual(1);

      const copied = copy.evaluate((el) => new Promise<boolean>((resolve) => {
        el.addEventListener("click", () => resolve(true), { once: true });
        setTimeout(() => resolve(false), 500);
      }));
      const cr = (await copy.boundingBox())!;
      await page.touchscreen.tap(cr.x + cr.width / 2, cr.y - 6);
      expect(await copied, `${selector} tap above copy triggers button`).toBe(true);

      const sr = (await summary.boundingBox())!;
      await page.touchscreen.tap(sr.x + sr.width / 2, sr.y - 6);
      await expect(details, `${selector} tap above Hide closes flag`).toHaveJSProperty("open", false);
    }
  });
});
