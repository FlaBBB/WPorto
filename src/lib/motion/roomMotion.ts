import { EASE, motionAllowed } from "./motion";

// All effects start from real, already readable DOM. Nothing needs a scroll
// listener per section, a frame-by-frame JS loop or a duplicate heading.
function play(
  el: Element | null,
  frames: Keyframe[],
  ms: number,
  delay = 0,
  easing = EASE,
  bucket?: Animation[],
) {
  if (!el || !motionAllowed()) return;
  const anim = el.animate(frames, { duration: ms, delay, easing, fill: "backwards" });
  if (bucket) bucket.push(anim);
  return anim;
}

function rise(el: Element, delay: number, y = 14, bucket?: Animation[]) {
  play(
    el,
    [{ opacity: 0, transform: `translate3d(0,${y}px,0)` }, { opacity: 1, transform: "none" }],
    480,
    delay,
    EASE,
    bucket,
  );
}

function cut(el: Element, reverse: boolean, delay: number, ms = 600, bucket?: Animation[]) {
  play(
    el,
    [
      { clipPath: reverse ? "inset(-10% 0 -10% 100%)" : "inset(-10% 100% -10% 0)" },
      { clipPath: "inset(-10% 0 -10% 0)" },
    ],
    ms,
    delay,
    "cubic-bezier(.22,.72,.2,1)",
    bucket,
  );
}

// The same letters travel between two existing words. Ghost nodes and pair
// geometry are created once and cached across cycles to avoid DOM churn and
// repeated getBoundingClientRect() calls every 3.1s.
function createRelay(chain: HTMLElement) {
  type Pair = {
    start: HTMLElement;
    end: HTMLElement;
    ghost: HTMLSpanElement;
    dx: number;
    wrap: boolean;
  };

  const pairs: Pair[] = [];
  for (const start of chain.querySelectorAll<HTMLElement>(".chain-out")) {
    const end = chain.querySelector<HTMLElement>(`.chain-in[data-join="${start.dataset.join}"]`);
    if (!end) continue;
    const ghost = document.createElement("span");
    ghost.className = "join-flight";
    ghost.setAttribute("aria-hidden", "true");
    ghost.dataset.letters = start.textContent ?? "";
    ghost.style.opacity = "0";
    // A pseudo-element keeps the chain's textContent unchanged for copy/paste.
    start.appendChild(ghost);
    pairs.push({ start, end, ghost, dx: 0, wrap: false });
  }

  let dirty = true;
  const measure = () => {
    dirty = false;
    const reads = pairs.map((pair) => ({
      a: pair.start.getBoundingClientRect(),
      b: pair.end.getBoundingClientRect(),
      h: pair.start.offsetHeight,
    }));
    pairs.forEach((pair, i) => {
      const r = reads[i]!;
      pair.dx = r.b.left - r.a.left;
      pair.wrap = Math.abs(r.b.top - r.a.top) > r.h / 2;
    });
  };

  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => { dirty = true; }) : null;
  observer?.observe(chain);
  document.fonts?.ready?.then(() => { dirty = true; });

  let active: Animation[] = [];
  let timer = 0;
  let stopped = false;

  const cancelActive = () => {
    for (const anim of active) anim.cancel();
    active = [];
  };

  const runCycle = () => {
    if (stopped || !motionAllowed()) return;
    cancelActive();
    if (dirty) measure();
    let maxEnd = 0;
    pairs.forEach((pair, i) => {
      const delay = 180 + i * 560;
      const land = play(
        pair.end,
        [{ transform: "scale(1)" }, { transform: "scale(1.13)" }, { transform: "scale(1)" }],
        265,
        delay + 455,
      );
      if (land) active.push(land);
      maxEnd = Math.max(maxEnd, delay + 720);
      if (pair.wrap) {
        const lift = play(
          pair.start,
          [{ transform: "none" }, { transform: "translate3d(0,-.14em,0)" }, { transform: "none" }],
          440,
          delay,
        );
        if (lift) active.push(lift);
        return;
      }
      const travel = pair.ghost.animate(
        [
          { transform: "translate3d(0,0,0)", opacity: 0 },
          { transform: "translate3d(0,0,0)", opacity: 1, offset: 0.08 },
          { transform: `translate3d(${pair.dx * 0.54}px,-.55em,0)`, opacity: 1, offset: 0.52 },
          { transform: `translate3d(${pair.dx}px,0,0)`, opacity: 1 },
        ],
        { duration: 525, delay, easing: "cubic-bezier(.42,0,.22,1)" },
      );
      active.push(travel);
    });
    // Self-scheduling timer prevents drift or overlapping flights after throttling.
    timer = window.setTimeout(runCycle, Math.max(3100, maxEnd + 900));
  };

  runCycle();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    observer?.disconnect();
    cancelActive();
    for (const pair of pairs) pair.ghost.remove();
  };
}

// The letter demo repeats while visible and pauses when off-screen, hidden,
// or under reduced motion.
function loopInView(
  signal: AbortSignal,
  el: HTMLElement,
  start: () => () => void,
) {
  if (!("IntersectionObserver" in window)) return;
  const quiet = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let away = false;
  let stop: (() => void) | undefined;
  const sync = () => {
    const run =
      !signal.aborted && visible && !document.hidden && !away && !quiet.matches && motionAllowed();
    if (run && !stop) stop = start();
    if (!run && stop) {
      stop();
      stop = undefined;
    }
  };
  sync();
  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.2;
      sync();
    },
    { threshold: 0.2 },
  );
  observer.observe(el);
  signal.addEventListener(
    "abort",
    () => {
      observer.disconnect();
      stop?.();
      stop = undefined;
    },
    { once: true },
  );
  document.addEventListener("visibilitychange", sync, { signal });
  window.addEventListener("pagehide", () => { away = true; sync(); }, { signal });
  window.addEventListener("pageshow", () => { away = false; sync(); }, { signal });
  quiet.addEventListener("change", sync, { signal });
}

// A single moving highlight follows the current row, including keyboard focus.
// Row boxes and list borders are cached so rapid hovering incurs zero forced
// style recalc or layout thrash while staying pixel-accurate at fractional zoom.
function followRows(list: HTMLElement, signal: AbortSignal) {
  const band = document.createElement("span");
  band.className = "row-ink";
  band.setAttribute("aria-hidden", "true");
  list.appendChild(band);

  type Rect = { left: number; top: number; width: number; height: number };
  const links = Array.from(list.querySelectorAll<HTMLAnchorElement>("a"));
  let boxes = new Map<HTMLAnchorElement, Rect>();
  let borderLeft = 0;
  let borderTop = 0;
  let dirty = true;
  let current: HTMLAnchorElement | null = null;
  let restBox: Rect | null = null;
  let visualFrom: Rect | null = null;
  let visualTo: Rect | null = null;
  let slide: Animation | undefined;

  const commitRest = (box: Rect) => {
    band.style.left = `${box.left}px`;
    band.style.top = `${box.top}px`;
    band.style.width = `${box.width}px`;
    band.style.height = `${box.height}px`;
    band.style.transform = "";
    restBox = box;
  };

  const toTransform = (target: Rect, base: Rect) => {
    const dx = target.left - base.left;
    const dy = target.top - base.top;
    const sx = base.width ? target.width / base.width : 1;
    const sy = base.height ? target.height / base.height : 1;
    return `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
  };

  const lerpBox = (a: Rect, b: Rect, t: number): Rect => ({
    left: a.left + (b.left - a.left) * t,
    top: a.top + (b.top - a.top) * t,
    width: a.width + (b.width - a.width) * t,
    height: a.height + (b.height - a.height) * t,
  });

  const readTranslate = (el: Element): [number, number] | null => {
    const tf = getComputedStyle(el).transform;
    if (!tf || tf === "none" || typeof DOMMatrixReadOnly === "undefined") return [0, 0];
    const m = new DOMMatrixReadOnly(tf);
    // Only pure 2D translation can be subtracted without distorting box size.
    if (m.a !== 1 || m.b !== 0 || m.c !== 0 || m.d !== 1) return null;
    return [m.m41, m.m42];
  };

  const measure = () => {
    const style = getComputedStyle(list);
    borderLeft = parseFloat(style.borderLeftWidth) || 0;
    borderTop = parseFloat(style.borderTopWidth) || 0;
    const listShift = readTranslate(list);
    const linkShifts = links.map(readTranslate);
    const listBox = list.getBoundingClientRect();
    const linkBoxes = links.map((link) => link.getBoundingClientRect());
    const [listTx, listTy] = listShift ?? [0, 0];
    let hasNonTranslation = listShift === null;
    boxes = new Map();
    links.forEach((link, i) => {
      const r = linkBoxes[i]!;
      const shift = linkShifts[i];
      if (!shift) hasNonTranslation = true;
      const [tx, ty] = shift ?? [0, 0];
      // Subtract active entrance transforms (e.g. rise()) so hovering mid-entrance
      // never caches a shifted row rect that persists until the next resize/zoom.
      boxes.set(link, {
        left: r.left - tx - (listBox.left - listTx) - borderLeft,
        top: r.top - ty - (listBox.top - listTy) - borderTop,
        width: r.width,
        height: r.height,
      });
    });
    dirty = hasNonTranslation;
    if (current) {
      const updated = boxes.get(current) ?? null;
      if (updated) {
        slide?.cancel();
        slide = undefined;
        commitRest(updated);
        visualFrom = visualTo = updated;
      }
    }
  };

  function aim(link: HTMLAnchorElement | null, force = false) {
    if (!link || !motionAllowed()) {
      band.style.opacity = "0";
      current = null;
      return;
    }
    if (!force && link === current && !dirty) return;
    if (dirty) measure();
    const next = boxes.get(link);
    if (!next) return;

    // First appearance or forced resize commit: snap cleanly to real row size.
    if (!restBox || !current || force) {
      slide?.cancel();
      slide = undefined;
      commitRest(next);
      visualFrom = visualTo = next;
      band.style.opacity = "1";
      current = link;
      return;
    }

    // Read interpolated position mathematically from the running animation —
    // zero getBoundingClientRect() and zero layout writes during rapid hover.
    let from = visualTo ?? restBox;
    if (slide?.playState === "running" && visualFrom && visualTo) {
      const p = Number(slide.effect?.getComputedTiming().progress ?? 1);
      from = lerpBox(visualFrom, visualTo, Number.isFinite(p) ? p : 1);
    }

    const base = restBox;
    slide?.cancel();
    visualFrom = from;
    visualTo = next;
    const anim = band.animate(
      [
        { transform: toTransform(from, base) },
        { transform: toTransform(next, base) },
      ],
      { duration: 260, easing: "cubic-bezier(.18,.8,.24,1)", fill: "forwards" },
    );
    slide = anim;
    // Commit real resting width/height only once settled, keeping fractional
    // zoom dividers pixel-accurate without dirtying layout on every hover.
    anim.onfinish = () => {
      if (slide !== anim) return;
      slide = undefined;
      commitRest(next);
      visualFrom = visualTo = next;
      anim.cancel();
    };
    band.style.opacity = "1";
    current = link;
  }

  for (const link of links) {
    link.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch") aim(link); }, { signal });
    link.addEventListener("focus", () => aim(link), { signal });
  }
  list.addEventListener("pointerleave", () => aim(list.querySelector("a:focus-visible")), { signal });
  list.addEventListener("focusout", (e) => {
    if (!list.contains(e.relatedTarget as Node | null)) aim(null);
  }, { signal });

  const markDirty = () => {
    dirty = true;
    if (current) aim(current, true);
  };

  document.fonts?.ready?.then(() => {
    if (!signal.aborted) markDirty();
  });
  document.fonts?.addEventListener?.("loadingdone", markDirty, { signal });

  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(markDirty);
    observer.observe(list);
    signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  }
  signal.addEventListener("abort", () => {
    slide?.cancel();
  }, { once: true });
}

function section(el: HTMLElement, beat: number, bucket: Animation[]) {
  const all = (selector: string) => Array.from(el.querySelectorAll<HTMLElement>(selector));
  if (el.matches(".entry, .chapter")) el.classList.add("ink-arrival");
  all("[data-line]").forEach((line, i) => {
    const delay = beat + 64 * i;
    if (el.matches(".entry,.chapter") || el.querySelector("#ch-h,#w-h")) {
      cut(line, el.matches("#wordychain,.entry:not(.entry--acid)"), delay + 95, 600, bucket);
    } else if (el.querySelector("#work-h")) {
      play(
        line,
        [{ transform: `translate3d(${i ? "28%" : "-28%"},0,0)`, opacity: 0 }, { transform: "none", opacity: 1 }],
        660,
        delay,
        EASE,
        bucket,
      );
    } else {
      play(
        line,
        [{ transform: "translate3d(0,.54em,0)", opacity: 0 }, { transform: "none", opacity: 1 }],
        610,
        delay,
        EASE,
        bucket,
      );
    }
  });
  // On a phone the entire writeup shares one prose container. Fading that
  // layer after the navigation reveal blanks even the destination chapter.
  const phoneArticle = el.classList.contains("article-body") && matchMedia("(max-width: 700px)").matches;
  all("[data-in]").forEach((item, i) => {
    if (phoneArticle && item.classList.contains("prose")) return;
    rise(item, beat + 110 + Math.min(i * 50, 150), 14, bucket);
  });
  all(".index a").forEach((link, i) => cut(link, false, beat + 115 + 72 * i, 475, bucket));
  // `.song` must exclude hidden queue pages (40 of 44 rows are hidden); otherwise
  // rows on pages 2+ wait 858ms–2.6s at opacity 0 before appearing.
  all(".feature-copy, .tease > div, .song:not([hidden])").forEach((item, i) =>
    rise(item, beat + 94 + i * 58, 10, bucket),
  );
  all(".door .x2-cta, section > h2#challenges-title, section > h2#writing-title").forEach((item, i) =>
    cut(item, i > 0, beat + 95 + i * 64, 600, bucket),
  );
  all(".tease img").forEach((art) => cut(art, false, beat, 780, bucket));
  // Generous revealed margins keep Caveat's slanted overhang on "B" and the
  // underline from being sliced off and popping when clip-path releases.
  all(".alias-stamp").forEach((stamp) =>
    play(
      stamp,
      [{ clipPath: "inset(-18% 100% -26% -12%)" }, { clipPath: "inset(-18% -32% -26% -12%)" }],
      430,
      beat + 220,
      "cubic-bezier(.22,.72,.2,1)",
      bucket,
    ),
  );
  all("#x2-contact-h").forEach((name) => cut(name, false, beat, 590, bucket));
  all(".platter").forEach((record) =>
    play(
      record,
      [
        { transform: "rotate(-14deg) translate3d(-8%,0,0)", opacity: 0 },
        { transform: "rotate(-4deg) translate3d(0,0,0)", opacity: 1, offset: 0.73 },
        { transform: "rotate(-5deg)" },
      ],
      740,
      beat,
      EASE,
      bucket,
    ),
  );
  all(".rail a").forEach((book, i) => {
    if (i < 7) rise(book, beat + 45 * i, 20, bucket);
  });
}

// Watch the actual material as it reaches the reader, even inside long chapters.
export function startRooms(delay: number, animateVisible: boolean, signal: AbortSignal) {
  if (signal.aborted) return;
  const root = document.documentElement;
  root.classList.add("night-motion");
  root.setAttribute("data-started", "");
  const enabled = typeof Element.prototype.animate === "function";
  const active: Animation[] = [];
  signal.addEventListener("abort", () => {
    for (const anim of active) anim.cancel();
    active.length = 0;
  }, { once: true });

  const hasMobilePage = Boolean(document.querySelector("#main > .m-page"));
  const mobileMQ = window.matchMedia("(max-width: 700px)");
  const isHiddenDesktop = (el: Element) =>
    hasMobilePage && mobileMQ.matches && Boolean(el.closest("#main > :not(.m-page)"));

  const enter = (el: HTMLElement, beat: number) => {
    if (el.hasAttribute("data-inview")) return;
    el.setAttribute("data-inview", "");
    if (!enabled || !motionAllowed() || el.getBoundingClientRect().bottom < 0) return;
    if (el.matches(".selected > div > section, .archive > section")) {
      const i = Array.prototype.indexOf.call(el.parentElement!.children, el);
      const lag = beat + (el.closest(".selected") ? i * 85 : 0);
      const title = el.querySelector("h3");
      if (title) {
        title.style.setProperty("--beat", lag + "ms");
        title.classList.add("read-head");
        cut(title, false, lag, 510, active);
      }
      const rows = el.closest(".selected") ? "p,small" : "a";
      el.querySelectorAll(rows).forEach((child, j) => {
        rise(child, lag + 60 + Math.min(j, 5) * 33, 8, active);
      });
    } else {
      section(el, beat, active);
    }
  };

  // Always wire the visible shared contact footer (and articles without .m-page).
  const allTargets = Array.from(
    document.querySelectorAll<HTMLElement>(
      "#contact, [data-section], .selected > div > section, .archive > section, [data-outside] > section",
    ),
  );
  const observeTargets = (list: HTMLElement[], local: AbortSignal, allowAnimate: boolean) => {
    if (!list.length) return;
    const observer =
      "IntersectionObserver" in window
        ? new IntersectionObserver(
            (entries, current) => {
              for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                current.unobserve(entry.target);
                enter(entry.target as HTMLElement, 0);
              }
            },
            { threshold: 0 },
          )
        : null;
    local.addEventListener("abort", () => observer?.disconnect(), { once: true });
    const visible = list.map((el) => ({ el, top: el.getBoundingClientRect().top }));
    for (const { el, top } of visible) {
      if (el.hasAttribute("data-inview")) continue;
      if (top < innerHeight) {
        if (allowAnimate) enter(el, delay);
      } else {
        observer?.observe(el);
      }
    }
  };

  const sharedTargets = hasMobilePage
    ? allTargets.filter((el) => !el.closest("#main > :not(.m-page)"))
    : allTargets;
  const desktopTargets = hasMobilePage
    ? allTargets.filter((el) => Boolean(el.closest("#main > :not(.m-page)")))
    : [];
  observeTargets(sharedTargets, signal, animateVisible);

  if (!enabled) return;
  // Native hashes and history still own the destination. Only a deliberate
  // same-page jump gets smooth scrolling, never a fresh deep link.
  document.addEventListener(
    "click",
    (event) => {
      const link = (event.target as Element | null)?.closest?.("a[href^='#']");
      if (
        !link ||
        event.defaultPrevented ||
        !motionAllowed() ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }
      root.classList.add("local-jump");
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("local-jump")));
    },
    { signal },
  );

  let desktop: AbortController | undefined;
  let desktopMountedOnce = false;
  const syncDesktop = () => {
    if (signal.aborted) return;
    if (hasMobilePage && mobileMQ.matches) {
      desktop?.abort();
      desktop = undefined;
      return;
    }
    if (desktop) return;
    desktop = new AbortController();
    const local = desktop.signal;
    const allowAnimate = !desktopMountedOnce && animateVisible;
    desktopMountedOnce = true;

    if (desktopTargets.length) observeTargets(desktopTargets, local, allowAnimate);

    document.querySelectorAll<HTMLElement>(".index, .archive, .more-list").forEach((list) => {
      if (!isHiddenDesktop(list)) followRows(list, local);
    });
    // Long chapters trigger their one-shot explanatory diagram when the visual
    // itself enters view rather than when the chapter header peeks at the bottom.
    const demos = Array.from(document.querySelectorAll<HTMLElement>("[data-demo]")).filter(
      (demo) => !demo.hasAttribute("data-demo-inview") && !isHiddenDesktop(demo),
    );
    if (demos.length && "IntersectionObserver" in window) {
      const demoObserver = new IntersectionObserver(
        (entries, current) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            current.unobserve(entry.target);
            entry.target.setAttribute("data-demo-inview", "");
          }
        },
        { threshold: 0.2 },
      );
      local.addEventListener("abort", () => demoObserver.disconnect(), { once: true });
      const demoTops = demos.map((demo) => ({ demo, top: demo.getBoundingClientRect().top }));
      for (const { demo, top } of demoTops) {
        if (top < innerHeight * 0.92) {
          demo.setAttribute("data-demo-inview", "");
        } else {
          demoObserver.observe(demo);
        }
      }
    } else {
      for (const demo of demos) demo.setAttribute("data-demo-inview", "");
    }
    // The letter demo lives in the WordyChain room, using the room's own list.
    const chain = document.querySelector<HTMLElement>("#wordychain .chain");
    if (chain && !isHiddenDesktop(chain)) loopInView(local, chain, () => createRelay(chain));
  };

  syncDesktop();
  if (hasMobilePage) mobileMQ.addEventListener("change", syncDesktop, { signal });
  signal.addEventListener("abort", () => {
    desktop?.abort();
    desktop = undefined;
  }, { once: true });
}
