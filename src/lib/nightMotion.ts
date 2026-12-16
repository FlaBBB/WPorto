/**
 * Motion for the night pages.
 *
 * The same contract as the rest of the site: nothing is hidden in CSS waiting
 * for this module. The entrance is created here with `fill: "backwards"`, so a
 * failed script leaves a complete page behind it. Functional state — progress,
 * filters, the chapter rail — is set even under reduced motion; only the
 * choreography is skipped.
 */

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

function motionAllowed(): boolean {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function entrance(): void {
  if (typeof Element.prototype.animate !== "function") return;

  const lines = Array.from(document.querySelectorAll<HTMLElement>("[data-line]"));
  lines.forEach((line, index) => {
    line.animate(
      [
        { transform: "translate3d(0, 112%, 0)" },
        { transform: "translate3d(0, 0, 0)" },
      ],
      {
        duration: 950,
        delay: 80 + index * 85,
        easing: EASE,
        fill: "backwards",
      },
    );
  });

  const items = Array.from(document.querySelectorAll<HTMLElement>("[data-in]"));
  items.forEach((element, index) => {
    const extra = Number(element.dataset.delay ?? 0) * 1000;
    element.animate(
      [
        { opacity: 0, transform: "translate3d(0, 18px, 0)" },
        { opacity: 1, transform: "translate3d(0, 0, 0)" },
      ],
      {
        duration: 760,
        delay: 160 + Math.min(index * 45, 300) + extra,
        easing: EASE,
        fill: "backwards",
      },
    );
  });
}

function scrollReveals(): void {
  if (typeof Element.prototype.animate !== "function") return;
  if (typeof IntersectionObserver !== "function") return;

  const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
  if (targets.length === 0) return;

  const vh = window.innerHeight;
  const pending = targets.filter((element) => element.getBoundingClientRect().top > vh * 0.92);
  if (pending.length === 0) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const element = entry.target as HTMLElement;
        observer.unobserve(element);
        if (!motionAllowed()) continue;

        const delay = Number(element.dataset.revealDelay ?? 0) * 1000;
        const shift = Number(element.dataset.revealY ?? 18);
        const startOpacity = Number(element.dataset.revealOpacity ?? 0.25);
        element.animate(
          [
            { opacity: startOpacity, transform: `translate3d(0, ${shift}px, 0)` },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          {
            duration: 760,
            delay,
            easing: EASE,
            fill: "backwards",
          },
        );
      }
    },
    { threshold: 0.12 },
  );

  for (const element of pending) observer.observe(element);
}

function progress(): void {
  const bar = document.querySelector<HTMLElement>("[data-night-progress]");
  if (!bar) return;

  let frame = 0;
  const update = () => {
    frame = 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = `scaleX(${value.toFixed(4)})`;
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();
}

function spotlight(): void {
  const heroes = Array.from(document.querySelectorAll<HTMLElement>("[data-spot]"));
  for (const hero of heroes) {
    const move = (event: PointerEvent) => {
      const box = hero.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * 100;
      const y = ((event.clientY - box.top) / box.height) * 100;
      hero.style.setProperty("--px", `${x.toFixed(2)}%`);
      hero.style.setProperty("--py", `${y.toFixed(2)}%`);
    };
    hero.addEventListener("pointermove", move, { passive: true });
  }
}

function filterMatrix(): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-filter]"));
  const matrix = document.querySelector<HTMLElement>("[data-matrix]");
  if (buttons.length === 0 || !matrix) return;

  const rows = Array.from(matrix.querySelectorAll<HTMLElement>("[data-challenge]"));
  const groups = Array.from(matrix.querySelectorAll<HTMLElement>("[data-event]"));
  const counter = document.querySelector<HTMLElement>("[data-matrix-count]");
  const reduced = !motionAllowed();

  const apply = (value: string, animate: boolean) => {
    for (const row of rows) {
      row.hidden = value !== "all" && row.dataset.family !== value;
    }

    let total = 0;
    for (const group of groups) {
      const visible = group.querySelectorAll<HTMLElement>("[data-challenge]:not([hidden])");
      group.hidden = visible.length === 0;
      total += visible.length;
      const meta = group.querySelector<HTMLElement>(".n-event-meta");
      if (meta) {
        const shown = visible.length;
        const all = Number(group.dataset.total ?? shown);
        meta.textContent =
          shown === all
            ? `${shown} challenge${shown === 1 ? "" : "s"}`
            : `${shown} of ${all} challenges`;
      }
    }

    if (counter) counter.textContent = `${total} shown`;

    if (animate && !reduced) {
      rows
        .filter((row) => !row.hidden)
        .forEach((row, index) => {
          row.animate(
            [
              { opacity: 0, transform: "translateY(6px)" },
              { opacity: 1, transform: "translateY(0)" },
            ],
            { duration: 420, delay: index * 18, easing: EASE, fill: "backwards" },
          );
        });
    }
  };

  const onClick = (event: Event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-filter]");
    if (!button) return;
    for (const other of buttons) {
      other.setAttribute("aria-pressed", other === button ? "true" : "false");
    }
    apply(button.dataset.filter ?? "all", true);
  };

  for (const button of buttons) button.addEventListener("click", onClick);
  apply("all", false);
}

function chapterRail(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-chapter-link]"));
  const chapters = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter-id]"));
  if (links.length === 0 || chapters.length === 0) return;

  let currentId = "";
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const id = (entry.target as HTMLElement).dataset.chapterId ?? "";
        if (id === currentId) continue;
        currentId = id;
        for (const link of links) {
          const active = link.dataset.chapterLink === id;
          link.classList.toggle("is-current", active);
          if (active) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        }
      }
    },
    { rootMargin: "-18% 0px -68% 0px", threshold: 0 },
  );
  chapters.forEach((chapter) => observer.observe(chapter));
}

const IRIS_KEY = "n-iris-pending";

type IrisPending = { x: string; y: string; at: number };

function readIrisPending(): IrisPending | null {
  try {
    const raw = sessionStorage.getItem(IRIS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<IrisPending>;
    if (typeof parsed.x !== "string" || typeof parsed.y !== "string" || typeof parsed.at !== "number") {
      return null;
    }
    return { x: parsed.x, y: parsed.y, at: parsed.at };
  } catch {
    return null;
  }
}

function after(ms: number): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  window.setTimeout(resolve, ms);
  return promise;
}

function onWindowLoad(): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  window.addEventListener("load", () => resolve(), { once: true });
  return promise;
}

/** Resolves when the browser can paint the image, not merely when it arrived. */
function settleImage(image: HTMLImageElement): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  if (typeof image.decode === "function") {
    // `decode` also starts a lazy image that has not been requested yet.
    image.decode().then(() => resolve(), () => resolve());
    return promise;
  }
  if (image.complete) {
    resolve();
    return promise;
  }
  image.addEventListener("load", () => resolve(), { once: true });
  image.addEventListener("error", () => resolve(), { once: true });
  return promise;
}

function waitForImage(href: string): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  const image = new Image();
  image.addEventListener("load", () => resolve(), { once: true });
  image.addEventListener("error", () => resolve(), { once: true });
  image.src = href;
  return promise;
}

/**
 * The artwork the load event does not account for: plates painted as inline
 * background images, and lazy images inside the opening view. Both are exactly
 * what used to pop in after the page, so hold the cover until they have
 * arrived. Failures resolve too — a missing plate must not strand the page.
 */
function settleArtwork(): Promise<void> {
  const inView = (element: Element) => {
    const rect = element.getBoundingClientRect();
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom > 0 &&
      rect.top < window.innerHeight &&
      rect.right > 0 &&
      rect.left < window.innerWidth
    );
  };

  const loads: Promise<void>[] = [];

  for (const image of Array.from(document.images)) {
    if (!inView(image)) continue;
    loads.push(settleImage(image));
  }

  for (const element of Array.from(document.querySelectorAll<HTMLElement>('[style*="url("]'))) {
    if (!inView(element)) continue;
    const style = element.getAttribute("style") ?? "";
    for (const match of style.matchAll(/url\((['"]?)([^'")]+)\1\)/g)) {
      loads.push(waitForImage(new URL(match[2], location.href).href));
    }
  }

  return Promise.all(loads).then(() => undefined);
}

function clearIrisPending(): void {
  try {
    sessionStorage.removeItem(IRIS_KEY);
  } catch {
    // Storage can be denied; the cover is cosmetic either way.
  }
}

/**
 * The page change: a bloom closes from the click, the sheet holds while the
 * next document loads its assets, then the bloom opens from the same point on
 * arrival.
 *
 * Only plain left clicks on same-origin documents are intercepted; modified
 * clicks, new tabs, downloads and in-page anchors keep the browser's own
 * behaviour, and under reduced motion navigation stays immediate.
 *
 * The cover ships with every document, so the arriving page can raise it
 * before its first paint (inline script in the shell). The hand-off is one
 * sessionStorage entry: the origin, and the click's clock so the press mark
 * keeps its phase across the gap.
 */
function iris(): Promise<void> {
  const overlay = document.querySelector<HTMLElement>(".n-iris");
  if (!overlay) return Promise.resolve();

  const reveal = Promise.withResolvers<void>();
  let settled = false;

  /*
    Taking the cover down is the moment the page can be looked at, so it is
    also the moment the entrance has to start: running it while the sheet is up
    spends the animation where nobody can see it, and the reveal shows only its
    last frames. Resolves once, for `entrance` and `scrollReveals`.
  */
  const open = () => {
    if (settled) return;
    settled = true;
    overlay.setAttribute("data-animate", "");
    void overlay.offsetWidth;
    overlay.dataset.state = "idle";
    window.setTimeout(() => overlay.removeAttribute("data-animate"), 400);
    reveal.resolve();
  };

  const snap = () => {
    if (settled) return;
    settled = true;
    overlay.removeAttribute("data-animate");
    overlay.dataset.state = "idle";
    reveal.resolve();
  };

  /*
    Arriving covered: hold the sheet until the document can be looked at. The
    load event is the images, scripts and stylesheets; fonts settle on their
    own. Both waits are capped, and a module that never runs is caught by the
    shell's own timeout.
  */
  const pending = readIrisPending();
  if (pending) clearIrisPending();
  if (pending && overlay.dataset.state === "covered" && motionAllowed()) {
    const loaded = document.readyState === "complete" ? Promise.resolve() : onWindowLoad();
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    const ready = Promise.all([loaded, fonts, settleArtwork(), after(320)]);
    Promise.race([ready, after(9000)]).then(open);
  } else {
    snap();
  }

  // A page restored from the back/forward cache kept the cover it left with.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    clearIrisPending();
    snap();
  });

  let leaving = false;

  document.addEventListener("click", (event) => {
    if (leaving || !motionAllowed() || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const link = (event.target as Element | null)?.closest?.("a");
    if (!link) return;
    const href = link.getAttribute("href");
    if (!href || !href.startsWith("/") || href.startsWith("//")) return;
    if (link.target && link.target !== "_self") return;
    if (link.hasAttribute("download")) return;
    if (href.split("#")[0] === location.pathname) return;

    event.preventDefault();
    leaving = true;

    // Percentages of the overlay's own box, so the bloom starts under the
    // pointer even when a scrollbar narrows the viewport.
    const box = overlay.getBoundingClientRect();
    const keyboard = event.detail === 0;
    const x = keyboard ? 50 : ((event.clientX - box.left) / box.width) * 100;
    const y = keyboard ? 45 : ((event.clientY - box.top) / box.height) * 100;
    const originX = `${x.toFixed(2)}%`;
    const originY = `${y.toFixed(2)}%`;

    try {
      sessionStorage.setItem(IRIS_KEY, JSON.stringify({ x: originX, y: originY, at: Date.now() }));
    } catch {
      // Without the hand-off the next page simply arrives uncovered.
    }

    /*
      Two commits before the cover moves. The first points the resting bloom at
      the click while it still cannot transition, so the centre cannot
      interpolate; the second arms the transition while the radius is zero, so
      the sheet grows from the pointer rather than from 50% 50%.
    */
    overlay.removeAttribute("data-animate");
    overlay.style.setProperty("--ox", originX);
    overlay.style.setProperty("--oy", originY);
    void overlay.offsetWidth;
    overlay.setAttribute("data-animate", "");
    void overlay.offsetWidth;
    overlay.dataset.state = "covered";

    window.setTimeout(() => {
      window.location.assign(href);
    }, 440);

    /*
      A cancelled navigation (Esc, a stopped load) never unloads this document,
      so nothing would ever open the cover again. Give the page back.
    */
    window.setTimeout(() => {
      if (overlay.dataset.state !== "covered") return;
      clearIrisPending();
      overlay.removeAttribute("data-animate");
      overlay.dataset.state = "idle";
    }, 8000);
  });

  return reveal.promise;
}

/**
 * Work's reel: on a wide screen the vertical scroll drives the track sideways,
 * which is what makes the three plates a reel instead of a list. The section
 * ships as a native horizontal scroller and is only upgraded when the script
 * runs, so a failed module still leaves every plate reachable.
 */
function reel(): void {
  const section = document.querySelector<HTMLElement>("[data-reel]");
  const sticky = section?.querySelector<HTMLElement>(".reel-sticky");
  const track = document.querySelector<HTMLElement>("[data-reel-track]");
  if (!section || !sticky || !track) return;

  const items = Array.from(track.querySelectorAll<HTMLElement>(".reel-item"));
  if (items.length === 0) return;

  const wide = window.matchMedia("(min-width: 901px)");
  let frame = 0;

  const isLive = () => wide.matches;

  const resetStickyScroll = () => {
    if (sticky.scrollLeft !== 0) sticky.scrollLeft = 0;
    if (sticky.scrollTop !== 0) sticky.scrollTop = 0;
  };

  const scrollYForSlide = (index: number): number => {
    const range = section.offsetHeight - window.innerHeight;
    const sectionTop = window.scrollY + section.getBoundingClientRect().top;
    if (items.length <= 1 || range <= 0) return sectionTop;
    const clamped = Math.min(items.length - 1, Math.max(0, index));
    return sectionTop + (clamped / (items.length - 1)) * range;
  };

  const update = () => {
    frame = 0;
    if (!isLive()) return;
    resetStickyScroll();
    const distance = track.scrollWidth - sticky.clientWidth;
    const range = section.offsetHeight - window.innerHeight;
    if (distance <= 0 || range <= 0) return;
    const progress = Math.min(1, Math.max(0, -section.getBoundingClientRect().top / range));
    track.style.transform = `translate3d(${(-progress * distance).toFixed(1)}px, 0, 0)`;
  };

  const schedule = () => {
    if (!frame && isLive()) frame = requestAnimationFrame(update);
  };

  const syncSlide = (index: number, behavior: ScrollBehavior) => {
    if (!isLive()) return;
    resetStickyScroll();
    const targetY = scrollYForSlide(index);
    window.scrollTo({ top: targetY, behavior });
    if (behavior === "auto" || behavior === "instant") {
      update();
    }
  };

  const syncHash = (behavior: ScrollBehavior) => {
    if (!isLive()) return;
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (!id) return;
    if (id === section.id) {
      syncSlide(0, behavior);
      return;
    }
    const index = items.findIndex((item) => item.id === id);
    if (index >= 0) syncSlide(index, behavior);
  };

  const applyMode = () => {
    if (wide.matches) {
      section.classList.add("reel--live");
      resetStickyScroll();
      update();
    } else {
      section.classList.remove("reel--live");
      track.style.transform = "";
      resetStickyScroll();
    }
  };

  // Prevent browser scroll-into-view from mutating overflow-hidden sticky scrollLeft on Tab or hash jumps.
  sticky.addEventListener("scroll", () => {
    if (isLive()) resetStickyScroll();
  });

  section.addEventListener("focusin", (event) => {
    if (!isLive()) return;
    const target = event.target as HTMLElement | null;
    const item = target?.closest<HTMLElement>(".reel-item");
    if (!item || target === item) return;
    const index = items.indexOf(item);
    if (index < 0) return;
    syncSlide(index, "instant");
  });

  document.addEventListener("click", (event) => {
    if (!isLive() || event.defaultPrevented) return;
    const anchor = (event.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="#"]');
    if (!anchor) return;
    const id = anchor.getAttribute("href")?.slice(1) ?? "";
    if (!id) return;

    const index = id === section.id ? 0 : items.findIndex((item) => item.id === id);
    if (index < 0) return;

    event.preventDefault();
    if (window.location.hash !== `#${id}`) {
      history.pushState(null, "", `#${id}`);
    }
    syncSlide(index, motionAllowed() ? "smooth" : "auto");

    if (event.detail === 0) {
      const slide = items[index];
      if (!slide.hasAttribute("tabindex")) slide.tabIndex = -1;
      slide.focus({ preventScroll: true });
    }
  });

  window.addEventListener("hashchange", () => syncHash("instant"));
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  wide.addEventListener("change", applyMode);

  applyMode();
  if (window.location.hash) {
    requestAnimationFrame(() => syncHash("instant"));
  }
}

export function initNightMotion(): void {
  try {
    progress();
    reel();
    const revealed = iris();
    spotlight();
    filterMatrix();
    chapterRail();

    if (motionAllowed()) {
      document.documentElement.classList.add("night-motion");
      /*
        An entrance played behind the sheet is an entrance nobody sees. The
        reveal covers for its first ~110ms — the circle has to fall from 150%
        to the far corner before a pixel shows — so the entrance starts just
        after that, and its motion lands on a page that is already appearing.
      */
      revealed.then(() => after(150)).then(() => {
        entrance();
        scrollReveals();
      });
    }
  } catch {
    document.documentElement.classList.remove("night-motion");
  }
}
