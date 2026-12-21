/** The shell owns navigation. Each page sets its own entrance rhythm. */
import type Swup from "swup";
import { startRooms } from "./roomMotion";
import {
  COVER_MS,
  REVEAL_MS,
  after,
  clearIrisPending,
  motionAllowed,
  readIrisPending,
  readStore,
} from "./motion";

/** Marks this document as running motion; the entrance poses are gated on it. */
const ROOT_CLASS = "night-motion";

function coverage(): void {
  const bar = document.querySelector<HTMLElement>("[data-progress]");
  if (!bar) return;
  // Scroll-driven animation handles progress off-main-thread where supported.
  if (typeof CSS !== "undefined" && CSS.supports?.("animation-timeline: scroll(root)")) return;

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

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", measure, { passive: true });
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(measure).observe(document.body);
  }
  update();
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

function closeCover(overlay: HTMLElement, trigger?: Event) {
  const event = trigger instanceof MouseEvent && trigger.detail ? trigger : null;
  const box = overlay.getBoundingClientRect();
  const x = event ? ((event.clientX - box.left) / box.width) * 100 : 50;
  const y = event ? ((event.clientY - box.top) / box.height) * 100 : trigger instanceof MouseEvent ? 42 : 50;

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

  return { x, y };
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
    cleanupTimer = window.setTimeout(() => overlay.removeAttribute("data-animate"), delay);
  };

  const open = () => {
    overlay.setAttribute("data-animate", "");
    void overlay.offsetWidth;
    overlay.setAttribute("data-state", "idle");
    scheduleCleanup(REVEAL_MS + 100);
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

  const pending = store.iris ?? readIrisPending();
  if (pending) clearIrisPending();

  if (pending && overlay.dataset.state === "covered" && motionAllowed()) {
    /*
      Arriving covered: hold the sheet until the document can be looked at. Both
      waits are capped, and a module that never runs is caught by the inline
      script's own timeout.
    */
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    // Let the browser paint a full circle before it starts to shrink.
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
    overlay.removeAttribute("data-animate");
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

    const { x, y } = closeCover(overlay, event);
    try {
      sessionStorage.setItem("n-iris-pending", JSON.stringify({ x, y, at: Date.now() }));
    } catch {
      // Without the hand-off the next page simply arrives uncovered.
    }

    navigateTimer = window.setTimeout(() => window.location.assign(href), COVER_MS);

    /*
      A cancelled navigation (Esc, a stopped load) never unloads this document,
      so nothing would ever open the cover again. Give the page back.
    */
    recoveryTimer = window.setTimeout(() => {
      leaving = false;
      clearIrisPending();
      if (overlay.dataset.state !== "covered") return;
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
    coverage();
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

// Swup fetches the next document while the existing iris closes.
export function attachVisitMotion(swup: Swup) {
  const overlay = document.querySelector<HTMLElement>(".pc-cover");
  if (!overlay) return;
  let cleanup = 0;
  const release = () => {
    overlay.dataset.state = "idle";
    clearTimeout(cleanup);
    cleanup = window.setTimeout(() => overlay.removeAttribute("data-animate"), REVEAL_MS + 100);
  };
  swup.hooks.on("animation:out:await", (visit) => {
    if (!motionAllowed()) return;
    clearTimeout(cleanup);
    closeCover(overlay, visit.trigger.event);
    cleanup = window.setTimeout(release, 8000);
    return after(COVER_MS);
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
