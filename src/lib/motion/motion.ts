/**
 * The one motion switch, and the one store of what the last page left behind.
 *
 * Living in its own module means the shell's *inline* pre-paint script and the
 * deferred `pageMotion` bundle agree on the same keys and the same rules. The
 * inline script cannot import this file (it runs before the module graph), so it
 * reads the same `window.__motion` object literal that `bootShell` writes; the
 * shapes here are the contract between the two.
 */

/** The sessionStorage key the iris hands its origin through. */
export const IRIS_KEY = "n-iris-pending";

/**
 * What the departing page says to the page that is arriving.
 *
 * `x`/`y` are percentages of the cover's own box, so the bloom opens exactly
 * under the pointer even when a scrollbar narrows the viewport. `at` is the
 * press clock: the registration mark on the covering sheet keeps its phase
 * across the document swap instead of restarting.
 */
export type IrisPending = {
  x: number;
  y: number;
  at: number;
  /** Site Index carries the pressed row across the document boundary. */
  index?: {
    label: string;
    height: number;
    variant?: string;
    preview?: string;
    slot?: { left: number; right: number; text: number; font: number };
  };
};

/** Session facts shared by the pre-paint script and the motion module. */
export type MotionStore = {
  /** Set by the pre-paint script when the reduced-motion preference is on. */
  reduced: boolean;
  /** Where the covering sheet has to open from, if the previous page left one. */
  iris: IrisPending | null;
  /** True once the module is wired — the host's safety net stops waiting. */
  ready?: boolean;
  /** The first opportunity to render the uncovered document has passed. */
  firstFrame?: boolean;
};

const KEY = "__motion";

export function readStore(): MotionStore {
  const host = window as unknown as Record<string, MotionStore | undefined>;
  const existing = host[KEY];
  if (existing) return existing;
  const created: MotionStore = {
    reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    iris: null,
  };
  host[KEY] = created;
  return created;
}

/** True when the visitor asked the system for less motion. Follows live changes. */
export function motionAllowed(): boolean {
  return !readStore().reduced;
}

/**
 * The ease the transitions share: a long, slow-out cubic. Fast at the press,
 * almost still at the end, so movement settles instead of stopping.
 */
export const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

/** Milliseconds the sheet takes to close from the pointer. */
export const COVER_MS = 340;
/** The last stretch slows down as the new page settles. */
export const REVEAL_MS = 460;

export function readIrisPending(): IrisPending | null {
  try {
    const raw = sessionStorage.getItem(IRIS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<IrisPending>;
    if (
      typeof parsed.x !== "number" ||
      typeof parsed.y !== "number" ||
      typeof parsed.at !== "number" ||
      !Number.isFinite(parsed.x) ||
      !Number.isFinite(parsed.y)
    ) {
      return null;
    }
    return { x: parsed.x, y: parsed.y, at: parsed.at };
  } catch {
    return null;
  }
}

export function clearIrisPending(): void {
  try {
    sessionStorage.removeItem(IRIS_KEY);
  } catch {
    // Storage can be denied; the cover is cosmetic either way.
  }
}

/** A promise that resolves after `ms`, registered through one shared timer. */
export function after(ms: number): Promise<void> {
  const { promise, resolve } = Promise.withResolvers<void>();
  window.setTimeout(resolve, ms);
  return promise;
}
