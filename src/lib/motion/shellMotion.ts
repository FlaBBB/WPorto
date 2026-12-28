/** The shell owns navigation. Each page sets its own entrance rhythm. */
import type Swup from "swup";
import { previewVariant } from "../mobile/indexPreview";
import { startRooms } from "./roomMotion";
import {
  COVER_MS,
  type IrisPending,
  REVEAL_MS,
  after,
  clearIrisPending,
  motionAllowed,
  readIrisPending,
  readStore,
} from "./motion";

/** Marks this document as running motion; the entrance poses are gated on it. */
const ROOT_CLASS = "night-motion";

function coverage(signal: AbortSignal): void {
  const bar = document.querySelector<HTMLElement>("[data-progress]");
  if (!bar) return;
  // Scroll-driven animation handles progress off-main-thread where supported.
  if (typeof CSS !== "undefined" && CSS.supports?.("animation-timeline: scroll(root)")) return;

  const mobile = window.matchMedia("(max-width: 700px)");
  let local: AbortController | undefined;

  const sync = () => {
    if (mobile.matches || signal.aborted) {
      local?.abort();
      local = undefined;
      return;
    }
    if (local) return;
    local = new AbortController();
    const s = local.signal;
    let frame = 0;
    let max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const update = () => {
      frame = 0;
      const value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = `scaleX(${value.toFixed(4)})`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const measure = () => {
      max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      schedule();
    };

    window.addEventListener("scroll", schedule, { passive: true, signal: s });
    window.addEventListener("resize", measure, { passive: true, signal: s });
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(measure);
      ro.observe(document.body);
      s.addEventListener("abort", () => ro.disconnect(), { once: true });
    }
    s.addEventListener("abort", () => {
      if (frame) cancelAnimationFrame(frame);
    }, { once: true });
    update();
  };

  sync();
  mobile.addEventListener("change", sync, { signal });
  signal.addEventListener("abort", () => {
    local?.abort();
    local = undefined;
  }, { once: true });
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

/**
 * The artwork the load event does not account for: the plate painted in the
 * opening view, and any lazy image already inside it. Both are exactly what
 * used to pop in after the page, so the reveal waits for them. Failures resolve
 * too — a missing plate must not strand the page.
 */
function settleArtwork(): Promise<void> {
  const vh = window.innerHeight;
  const images = Array.from(document.querySelectorAll<HTMLImageElement>("img"));
  const rects = images.map((img) => img.getBoundingClientRect());
  const loads: Promise<void>[] = [];
  for (let i = 0; i < images.length; i++) {
    const rect = rects[i]!;
    if (rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < vh && rect.right > 0) {
      loads.push(settleImage(images[i]!));
    }
  }
  return Promise.all(loads).then(() => undefined);
}

const TITLE_LIFT = "11";

function closeDuration(pending: Omit<IrisPending, "at">) {
  if (!pending.index) return COVER_MS;
  return pending.index.variant === TITLE_LIFT ? 335 : 220;
}

// Measure the destination after the swap. Home opens onto the existing
// illustration, whose height depends on both screen size and safe area.
function aimTitle(overlay: HTMLElement) {
  if (overlay.dataset.indexVariant !== TITLE_LIFT) return;
  if (overlay.dataset.indexLabel === "Home") {
    const plate = document.querySelector(".m-page .m-home-plate")?.getBoundingClientRect();
    if (!plate?.width || !plate.height || plate.bottom <= 0 || plate.top >= innerHeight) return;
    const box = overlay.getBoundingClientRect();
    overlay.setAttribute("data-home-landing", "");
    overlay.style.setProperty("--art-left", (plate.left - box.left) + "px");
    overlay.style.setProperty("--art-right", (plate.right - box.left) + "px");
    overlay.style.setProperty("--art-top", (plate.top - box.top) + "px");
    overlay.style.setProperty("--art-bottom", (plate.bottom - box.top) + "px");
    return;
  }
  const heading = document.querySelector<HTMLElement>(".m-page .m-h1");
  const node = heading?.firstChild;
  if (!heading || !node || node.textContent?.trim() !== overlay.dataset.indexLabel) return;
  const bounds = heading.getBoundingClientRect();
  if (bounds.height <= 0 || bounds.top < 0 || bounds.bottom > innerHeight) return;
  heading.dataset.titleLanding = "";
  overlay.style.setProperty("--land-left", bounds.left + "px");
  overlay.style.setProperty("--land-y", (bounds.top + bounds.height / 2) + "px");
  overlay.style.setProperty("--land-font", getComputedStyle(heading).fontSize);
}

function resetCover(overlay: HTMLElement) {
  overlay.removeAttribute("data-animate");
  overlay.removeAttribute("data-index-label");
  overlay.removeAttribute("data-index-variant");
  overlay.removeAttribute("data-index-preview");
  overlay.removeAttribute("data-index-depart");
  overlay.removeAttribute("data-home-landing");
  for (const prop of [
    "slot-left", "slot-right", "slot-text", "slot-font", "land-left", "land-y", "land-font",
    "art-left", "art-right", "art-top", "art-bottom",
  ]) {
    overlay.style.removeProperty("--" + prop);
  }
  overlay.style.removeProperty("--index-height");
  overlay.style.removeProperty("--index-word");
}

function closeCover(overlay: HTMLElement, trigger?: Event, link?: Element): Omit<IrisPending, "at"> {
  const event = trigger instanceof MouseEvent && trigger.detail ? trigger : null;
  const box = overlay.getBoundingClientRect();
  const x = event ? ((event.clientX - box.left) / box.width) * 100 : 50;
  let y = event ? ((event.clientY - box.top) / box.height) * 100 : trigger instanceof MouseEvent ? 42 : 50;
  let index: IrisPending["index"];
  resetCover(overlay);

  // Anchor the opening to the whole line, even when the arrow was tapped.
  // A short landscape menu may have scrolled inside its own container.
  if (link?.matches("[data-m-index-item]") && matchMedia("(max-width: 700px)").matches) {
    const row = link.getBoundingClientRect();
    const title = link.querySelector("span");
    const label = title?.textContent?.trim();
    if (label && row.height) {
      index = { label, height: row.height };
      const preview = previewVariant();
      if (preview !== null) {
        index.preview = preview;
        overlay.dataset.indexPreview = preview;
      }
      const variant = preview ?? TITLE_LIFT;
      if (variant && variant !== "0") {
        index.variant = variant;
        if (title && Number(variant) >= 11) {
          const slot = {
            left: row.left - box.left,
            right: box.right - row.right,
            text: title.getBoundingClientRect().left - box.left,
            font: parseFloat(getComputedStyle(title).fontSize),
          };
          index.slot = slot;
          overlay.style.removeProperty("--cover-delay");
          for (const [key, value] of Object.entries(slot)) {
            overlay.style.setProperty("--slot-" + key, value + "px");
          }
        }
        if (variant === "8") overlay.style.setProperty("--index-word", JSON.stringify(label));
        overlay.dataset.indexVariant = variant;
        overlay.dataset.indexDepart = "";
      }
      y = ((row.top + row.height / 2 - box.top) / box.height) * 100;
      overlay.dataset.indexLabel = label;
      overlay.style.setProperty("--index-height", row.height + "px");
    }
  }

  /*
    Commit the new geometry before enabling transitions, then animate only
    the state change. Both navigation paths share this starting frame.
  */
  overlay.style.setProperty("--ox", `${x.toFixed(2)}%`);
  overlay.style.setProperty("--oy", `${y.toFixed(2)}%`);
  void overlay.offsetWidth;
  overlay.setAttribute("data-animate", "");
  void overlay.offsetWidth;
  overlay.setAttribute("data-state", "covered");

  return { x, y, index };
}

/**
 * The page-change cover.
 *
 * Resolves once the page can be looked at, which is the moment the entrance may
 * start. Under reduced motion the cover is never shown and navigation is the
 * browser's own, immediate, path.
 */
function cover(usingSwup: () => boolean): Promise<void> {
  const { promise, resolve: done } = Promise.withResolvers<void>();
  const overlay = document.querySelector<HTMLElement>(".pc-cover");
  const store = readStore();

  if (!overlay) {
    done();
    return promise;
  }

  let leaving = false;
  let cleanupTimer = 0;
  let navigateTimer = 0;
  let recoveryTimer = 0;
  const clearTimers = () => {
    window.clearTimeout(cleanupTimer);
    window.clearTimeout(navigateTimer);
    window.clearTimeout(recoveryTimer);
  };

  const scheduleCleanup = (delay: number) => {
    window.clearTimeout(cleanupTimer);
    cleanupTimer = window.setTimeout(() => resetCover(overlay), delay);
  };

  const open = () => {
    aimTitle(overlay);
    overlay.setAttribute("data-animate", "");
    void overlay.offsetWidth;
    overlay.setAttribute("data-state", "idle");
    scheduleCleanup(REVEAL_MS + 100);
    done();
  };

  const snap = () => {
    resetCover(overlay);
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

  const pending = store.iris ?? readIrisPending();
  if (pending) clearIrisPending();

  if (pending && overlay.dataset.state === "covered" && motionAllowed()) {
    /*
      Arriving covered: hold the sheet until the document can be looked at. Both
      waits are capped, and a module that never runs is caught by the inline
      script's own timeout.
    */
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    // Paint the complete cover before the panels or circle move.
    // Only fonts and visible art gate the reveal. No minimum loading pause.
    const painted = new Promise<void>(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const ready = Promise.all([painted, fonts, settleArtwork()]);
    Promise.race([ready, after(320)]).then(once(open));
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
    clearTimers();
    leaving = false;
    clearIrisPending();
    revealed = false;
    if (!motionAllowed() || !overlay.isConnected) {
      once(snap)();
      return;
    }
    resetCover(overlay);
    overlay.style.setProperty("--ox", "50%");
    overlay.style.setProperty("--oy", "50%");
    void overlay.offsetWidth;
    overlay.setAttribute("data-state", "covered");
    void overlay.offsetWidth;
    // Paint the full sheet before the transition starts. A restored document
    // activates under a busy main thread; opening in the same task can skip the
    // visible frames the reveal is supposed to show.
    requestAnimationFrame(() => requestAnimationFrame(() => once(open)()));
  });

  document.addEventListener("click", (event) => {
    if (usingSwup() || leaving || !motionAllowed() || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const link = (event.target as Element | null)?.closest?.("a");
    if (!link) return;
    const href = link.getAttribute("href");
    if (!href || !href.startsWith("/") || href.startsWith("//")) return;
    if (link.target && link.target !== "_self") return;
    if (link.hasAttribute("download")) return;
    if (href.split("#")[0] === location.pathname) return;

    event.preventDefault();
    clearTimers();
    if (!revealed) once(done)();
    leaving = true;

    const pending = closeCover(overlay, event, link);
    try {
      sessionStorage.setItem("n-iris-pending", JSON.stringify({ ...pending, at: Date.now() }));
    } catch {
      // Without the hand-off the next page simply arrives uncovered.
    }

    navigateTimer = window.setTimeout(() => window.location.assign(href), closeDuration(pending));

    /*
      A cancelled navigation (Esc, a stopped load) never unloads this document,
      so nothing would ever open the cover again. Give the page back.
    */
    recoveryTimer = window.setTimeout(() => {
      leaving = false;
      clearIrisPending();
      if (overlay.dataset.state !== "covered") return;
      resetCover(overlay);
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
    readStore().reduced = query.matches;
    document.documentElement.classList.toggle("motion-off", query.matches);
    if (query.matches) {
      delete document.documentElement.dataset.entrance;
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

export function initShellMotion(signal: AbortSignal, usingSwup: () => boolean): void {
  try {
    watchPreference();
    coverage(signal);
    const arriving = document.querySelector(".pc-cover")?.getAttribute("data-state") === "covered";
    const store = readStore();
    const opening = cover(usingSwup);
    store.ready = true;
    opening.then(() => {
      if (arriving && motionAllowed()) {
        // Yield one frame so the iris reveal commits its first shrinking step
        // before entrance animations start allocating layers.
        requestAnimationFrame(() => {
          if (signal.aborted) return;
          document.documentElement.dataset.entrance = "covered";
          startRooms(68, true, signal);
        });
        return;
      }
      startRooms(0, store.firstFrame === false, signal);
    });
  } catch {
    document.documentElement.classList.remove(ROOT_CLASS);
  }
}

// Swup fetches the next document while the cover closes.
export function attachVisitMotion(swup: Swup) {
  const overlay = document.querySelector<HTMLElement>(".pc-cover");
  if (!overlay) return;
  let cleanup = 0;
  const release = () => {
    aimTitle(overlay);
    overlay.dataset.state = "idle";
    clearTimeout(cleanup);
    cleanup = window.setTimeout(() => resetCover(overlay), REVEAL_MS + 100);
  };
  swup.hooks.on("animation:out:await", (visit) => {
    if (!motionAllowed()) return;
    clearTimeout(cleanup);
    const pending = closeCover(overlay, visit.trigger.event, visit.trigger.el);
    cleanup = window.setTimeout(release, 8000);
    return after(closeDuration(pending));
  });
  swup.hooks.before("content:replace", () => {
    delete document.documentElement.dataset.entrance;
  });
  swup.hooks.on("page:view", async () => {
    if (overlay.dataset.state !== "covered") return;
    await Promise.race([settleArtwork(), after(320)]);
    if (motionAllowed()) document.documentElement.dataset.entrance = "covered";
    release();
  });
  swup.hooks.on("visit:abort", release);
  swup.hooks.on("visit:fail", release);
}
