/**
 * Motion for the five production pages.
 *
 * The contract the rest of the site already keeps: nothing is hidden in CSS
 * waiting for this module. The entrance is created here with `fill: "backwards"`,
 * so a failed script leaves a complete page behind it. Under reduced motion the
 * page is settled by the stylesheet and only the choreography is skipped.
 *
 * Three things move here, in the order a visitor meets them:
 *
 * 1. The page-change cover. A bloom closes from the press, the sheet holds while
 *    the next document loads its assets, then the bloom opens from the same
 *    point on arrival. Only plain left clicks on same-origin documents are
 *    intercepted; modified clicks, new tabs and in-page anchors keep the
 *    browser's own behaviour.
 * 2. The entrance. Type sets itself into the page (each line rises out of its
 *    own mask), plates and artwork come into register behind it, and everything
 *    else settles. It starts when the cover opens, never behind it: an entrance
 *    played behind a sheet is an entrance nobody sees.
 * 3. Scroll choreography. Sections mark themselves as they come into view
 *    (`data-inview`), which the stylesheets use to draw rules, register plates
 *    and step numbers. One IntersectionObserver does this for every page.
 */

import {
  COVER_MS,
  EASE,
  REVEAL_MS,
  after,
  clearIrisPending,
  motionAllowed,
  readIrisPending,
  type IrisPending,
} from "./motion";

/** Marks this document as running motion; the entrance poses are gated on it. */
const ROOT_CLASS = "night-motion";

function coverage(): void {
  const bar = document.querySelector<HTMLElement>("[data-progress]");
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

/**
 * Sections announce themselves once, and never go back.
 *
 * A section is "in view" from the moment its top edge crosses 82% of the
 * viewport, which is roughly when it starts to be worth looking at. Nothing is
 * hidden before that: `data-inview` draws rules and settles poses the stylesheet
 * declares only for elements that are still waiting.
 */
function sections(): void {
  const targets = Array.from(document.querySelectorAll<HTMLElement>("[data-section]"));
  if (targets.length === 0) return;
  const root = document.documentElement;

  if (typeof IntersectionObserver !== "function") {
    for (const target of targets) target.setAttribute("data-inview", "");
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const element = entry.target as HTMLElement;
        element.setAttribute("data-inview", "");
        /* the shell's own furniture reads the same signal */
        root.setAttribute("data-started", "");
      }
    },
    { rootMargin: "0px 0px -18% 0px", threshold: 0 },
  );

  for (const target of targets) {
    /* a section already on screen at load is in view without waiting a frame */
    if (target.getBoundingClientRect().top < window.innerHeight * 0.82) {
      target.setAttribute("data-inview", "");
    } else {
      observer.observe(target);
    }
  }
  root.setAttribute("data-started", "");
}

/**
 * The entrance, choreographed by role rather than by document order.
 *
 * Type is what the visitor came for, so it arrives first and it arrives as
 * print: each headed line rises out of its own mask on a short stagger. Plates
 * and artwork follow, entering register. Everything else settles under them.
 */
function entrance(): void {
  if (typeof Element.prototype.animate !== "function") return;

  const seen = new Set<Element>();
  document.documentElement.classList.add(ROOT_CLASS);

  const hide = (element: Element) => {
    if (seen.has(element)) return;
    seen.add(element);
    element.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: 620, delay: 40, easing: EASE, fill: "backwards" },
    );
  };

  const lines = Array.from(document.querySelectorAll<HTMLElement>("[data-line]"));
  lines.forEach((line, index) => {
    /* a line that belongs to a later section waits for that section */
    if (line.closest("[data-section]:not([data-inview])")) return;
    hide(line);
    line.animate(
      [
        { transform: "translate3d(0, 112%, 0)" },
        { transform: "translate3d(0, 0, 0)" },
      ],
      { duration: 1050, delay: 60 + index * 90, easing: EASE, fill: "backwards" },
    );
  });

  const plates = Array.from(document.querySelectorAll<HTMLElement>("[data-plate]"));
  plates.forEach((plate, index) => {
    if (plate.closest("[data-section]:not([data-inview])")) return;
    hide(plate);
    plate.animate(
      [
        /* out of register: larger and off its own centre, then printed true */
        { transform: "translate3d(0, 26px, 0) scale(1.035)", opacity: 0 },
        { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
      ],
      { duration: 1150, delay: 190 + index * 120, easing: EASE, fill: "backwards" },
    );
  });

  const rules = Array.from(document.querySelectorAll<HTMLElement>("[data-rule]"));
  rules.forEach((rule, index) => {
    if (rule.closest("[data-section]:not([data-inview])")) return;
    rule.animate(
      [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
      { duration: 760, delay: 120 + index * 70, easing: EASE, fill: "backwards" },
    );
  });

  const items = Array.from(document.querySelectorAll<HTMLElement>("[data-in]"));
  items.forEach((element, index) => {
    if (seen.has(element)) return;
    if (element.closest("[data-section]:not([data-inview])")) return;
    hide(element);
    element.animate(
      [
        { transform: "translate3d(0, 16px, 0)" },
        { transform: "translate3d(0, 0, 0)" },
      ],
      { duration: 820, delay: 240 + Math.min(index * 55, 440), easing: EASE, fill: "backwards" },
    );
  });
}

/**
 * Stagger inside a section that arrives by scrolling.
 *
 * A section is one observer hit, but its children should not land as a block:
 * each `[data-in]` that has not been animated yet gets its own short delay,
 * counted from its position among the section's waiting children.
 */
function sectionEntrances(): void {
  if (typeof IntersectionObserver !== "function") return;
  if (!motionAllowed()) return;

  const waiting = Array.from(document.querySelectorAll<HTMLElement>("[data-section]:not([data-inview])"));
  if (waiting.length === 0) return;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const section = entry.target as HTMLElement;
        observer.unobserve(section);
        if (!motionAllowed()) continue;
        const children = Array.from(section.querySelectorAll<HTMLElement>("[data-in], [data-line], [data-plate]"));
        children.forEach((child, index) => {
          const delay = 60 + index * 70;
          if (child.hasAttribute("data-line")) {
            child.animate(
              [
                { transform: "translate3d(0, 112%, 0)" },
                { transform: "translate3d(0, 0, 0)" },
              ],
              { duration: 900, delay, easing: EASE, fill: "backwards" },
            );
          } else if (child.hasAttribute("data-plate")) {
            child.animate(
              [
                { transform: "translate3d(0, 22px, 0) scale(1.03)", opacity: 0 },
                { transform: "translate3d(0, 0, 0) scale(1)", opacity: 1 },
              ],
              { duration: 1000, delay, easing: EASE, fill: "backwards" },
            );
          } else {
            child.animate(
              [
                { transform: "translate3d(0, 16px, 0)", opacity: 0 },
                { transform: "translate3d(0, 0, 0)", opacity: 1 },
              ],
              { duration: 760, delay, easing: EASE, fill: "backwards" },
            );
          }
        });
      }
    },
    { rootMargin: "0px 0px -18% 0px", threshold: 0 },
  );

  for (const section of waiting) observer.observe(section);
}

/** Resolves when the browser can paint the image, not only when it arrived. */
function settleImage(image: HTMLImageElement): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  if (typeof image.decode === "function") {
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

function onWindowLoad(): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  if (document.readyState === "complete") {
    resolve();
    return promise;
  }
  window.addEventListener("load", () => resolve(), { once: true });
  return promise;
}

/**
 * The artwork the load event does not account for: the plate painted in the
 * opening view, and any lazy image already inside it. Both are exactly what
 * used to pop in after the page, so the reveal waits for them. Failures resolve
 * too — a missing plate must not strand the page.
 */
function settleArtwork(): Promise<void> {
  const inView = (element: Element) => {
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0;
  };
  const loads: Promise<void>[] = [];
  for (const image of Array.from(document.querySelectorAll<HTMLImageElement>("img"))) {
    if (inView(image)) loads.push(settleImage(image));
  }
  return Promise.all(loads).then(() => undefined);
}

/**
 * The page-change cover.
 *
 * Resolves once the page can be looked at, which is the moment the entrance may
 * start. Under reduced motion the cover is never shown and navigation is the
 * browser's own, immediate, path.
 */
function cover(): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  const overlay = document.querySelector<HTMLElement>(".pc-cover");
  const store = (window as unknown as { __motion?: { ready?: boolean; iris?: IrisPending | null } }).__motion;

  const done = () => {
    if (store) store.ready = true;
    resolve();
  };

  if (!overlay) {
    done();
    return promise;
  }

  const open = () => {
    overlay.setAttribute("data-animate", "");
    void overlay.offsetWidth;
    overlay.setAttribute("data-state", "idle");
    window.setTimeout(() => overlay.removeAttribute("data-animate"), REVEAL_MS + 80);
    done();
  };

  const snap = () => {
    overlay.removeAttribute("data-animate");
    overlay.setAttribute("data-state", "idle");
    done();
  };

  /* the reveal is armed once, so a late callback cannot reopen a closed page */
  let revealed = false;
  const once = (fn: () => void) => () => {
    if (revealed) return;
    revealed = true;
    fn();
  };

  const pending = readIrisPending();
  if (pending) clearIrisPending();

  if (pending && overlay.dataset.state === "covered" && motionAllowed()) {
    /*
      Arriving covered: hold the sheet until the document can be looked at. Both
      waits are capped, and a module that never runs is caught by the inline
      script's own timeout.
    */
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    const ready = Promise.all([onWindowLoad(), fonts, settleArtwork(), after(240)]);
    Promise.race([ready, after(9000)]).then(once(open));
  } else {
    once(snap)();
  }

  /*
    Back and forward.

    A document restored from the back/forward cache is handed back exactly as it
    was left, and that is the problem: it can be carrying the half-closed cover
    it had when the visitor navigated away. The old night shell answered this
    with `snap()` — the cover simply vanished, so a restored page appeared with
    no reveal at all, and a half-closed one showed the page through a hole.

    This does the opposite. The cover is first put fully up, in a state that has
    no transition of its own, and then the ordinary reveal runs from the centre
    of the screen. A restore therefore looks like a page arriving — with real
    decreasing radii — which is what the transition promises everywhere else.
    The centre is the documented fallback when no press point exists.
  */
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    clearIrisPending();
    revealed = false;
    if (!motionAllowed() || !overlay.isConnected) {
      once(snap)();
      return;
    }
    overlay.removeAttribute("data-animate");
    overlay.style.setProperty("--ox", "50%");
    overlay.style.setProperty("--oy", "50%");
    void overlay.offsetWidth;
    overlay.setAttribute("data-state", "covered");
    void overlay.offsetWidth;
    once(open)();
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

    /* percentages of the cover's own box, so it opens under the pointer */
    const box = overlay.getBoundingClientRect();
    const keyboard = event.detail === 0;
    const x = keyboard ? 50 : ((event.clientX - box.left) / box.width) * 100;
    const y = keyboard ? 42 : ((event.clientY - box.top) / box.height) * 100;

    try {
      sessionStorage.setItem("n-iris-pending", JSON.stringify({ x, y, at: Date.now() }));
    } catch {
      // Without the hand-off the next page simply arrives uncovered.
    }

    /*
      Two commits before the cover moves. The first points the resting bloom at
      the press while it cannot transition, so the centre cannot interpolate;
      the second arms the transition while the radius is still zero.
    */
    overlay.removeAttribute("data-animate");
    overlay.style.setProperty("--ox", `${x.toFixed(2)}%`);
    overlay.style.setProperty("--oy", `${y.toFixed(2)}%`);
    void overlay.offsetWidth;
    overlay.setAttribute("data-animate", "");
    void overlay.offsetWidth;
    overlay.setAttribute("data-state", "covered");

    window.setTimeout(() => window.location.assign(href), COVER_MS);

    /*
      A cancelled navigation (Esc, a stopped load) never unloads this document,
      so nothing would ever open the cover again. Give the page back.
    */
    window.setTimeout(() => {
      if (overlay.dataset.state !== "covered") return;
      clearIrisPending();
      overlay.removeAttribute("data-animate");
      overlay.setAttribute("data-state", "idle");
    }, 8000);
  });

  /*
    The page was navigated away by something other than a click — Back, Forward,
    a history button. Nothing hands a point over, so the arriving document
    opens from the centre. That is the fallback the brief names, and it is
    handled on the receiving side (a missing origin reads as 50%/50%).
  */

  return promise;
}

/**
 * Follow a live preference change.
 *
 * Switching motion off mid-page settles every animated element where it stands;
 * switching it back on does not replay the entrance, because the visitor asked
 * for the page they are already reading.
 */
function watchPreference(): void {
  let query: MediaQueryList;
  try {
    query = window.matchMedia("(prefers-reduced-motion: reduce)");
  } catch {
    return;
  }
  const apply = () => {
    const store = (window as unknown as { __motion?: { reduced: boolean } }).__motion;
    if (store) store.reduced = query.matches;
    document.documentElement.toggleAttribute("data-motion", !query.matches);
    document.documentElement.classList.toggle("motion-off", query.matches);
    if (query.matches) {
      for (const animation of document.getAnimations()) {
        const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
        if (target instanceof Element && !target.closest(".pc-cover")) {
          try {
            animation.finish();
          } catch {}
        }
      }
    }
  };
  apply();
  query.addEventListener("change", apply);
}

export function initShellMotion(): void {
  try {
    watchPreference();
    coverage();
    sections();

    const revealed = cover();
    if (motionAllowed()) {
      /*
        The reveal covers for its first ~110ms — the circle has to fall from
        150% to the far corner before a pixel shows — so the entrance starts
        just after that, and its motion lands on a page already appearing.
      */
      revealed.then(() => after(120)).then(() => {
        entrance();
        sectionEntrances();
      });
    }
  } catch {
    document.documentElement.classList.remove(ROOT_CLASS);
  }
}
