import { EASE } from "../motion/motion";
import { mountSelectionMotion } from "./selectionMotion";

const activeMotion = "(max-width: 700px) and (prefers-reduced-motion: no-preference)";

/** Pull the index back towards the rail. Do not capture taps or vertical
 * scrolling, including in the short landscape version of the menu. */
export function mountIndexPull(menu: HTMLElement, close: () => void, signal: AbortSignal) {
  const motion = matchMedia(activeMotion);
  let start: PointerEvent | undefined;
  let distance = 0;
  let pulling = false;
  let suppressTap = false;
  menu.addEventListener("pointerdown", (event) => {
    suppressTap = false;
    if (!event.isPrimary || event.button !== 0 || event.pointerType === "mouse") return;
    start = event;
    distance = 0;
  }, { signal });

  menu.addEventListener("pointermove", (event) => {
    if (!start || event.pointerId !== start.pointerId) return;
    const dx = event.clientX - start.clientX;
    if (!pulling) {
      if (Math.abs(dx) < 10) return;
      if (dx < 0 || dx < Math.abs(event.clientY - start.clientY)) {
        start = undefined;
        return;
      }
      menu.setPointerCapture(event.pointerId);
      pulling = true;
    }
    distance = Math.max(0, Math.min(1, dx / window.innerWidth));
    if (motion.matches) {
      menu.setAttribute("data-pulling", "");
      const inset = Math.max(0, innerHeight / 2 - 54) * distance;
      menu.style.clipPath = `inset(${inset}px 0 ${inset}px ${(innerWidth - 36) * distance}px)`;
    }
  }, { signal });

  const release = (event: PointerEvent) => {
    if (!start || event.pointerId !== start.pointerId) return;
    start = undefined;
    if (!pulling) return;
    pulling = false;
    suppressTap = true;
    menu.removeAttribute("data-pulling");
    menu.style.removeProperty("clip-path");
    if (event.type === "pointerup" && distance > .24) close();
  };
  menu.addEventListener("pointerup", release, { signal });
  menu.addEventListener("pointercancel", release, { signal });
  menu.addEventListener("lostpointercapture", (event) => {
    if (event.target === menu) release(event);
  }, { signal });
  menu.addEventListener("click", (event) => {
    if (!suppressTap || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
  }, { signal, capture: true });
}

/** Press to proof the ink at your fingertip. Release to print the sheet.
 * No pointer capture on the vertical axis until the browser grants the drag. */
function mountPrint(plate: HTMLElement, signal: AbortSignal) {
  const button = plate.querySelector<HTMLButtonElement>(".m-ink-control")!;
  const inks = plate.querySelectorAll<HTMLElement>(".m-ink-pass");
  const motion = matchMedia(activeMotion);
  let printed = false;
  let start: PointerEvent | null = null;
  let box: DOMRect;
  let dragged = false;
  let center = "50% 50%";

  function stamp(radius: string) {
    for (const ink of inks) ink.style.clipPath = `circle(${radius} at ${center})`;
  }

  function proof(event: PointerEvent) {
    if (!motion.matches) return;
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    center = `${x}px ${y}px`;
    // Keep a finished print intact while deciding between a pan and a tap.
    stamp(printed ? "150%" : "44px");
  }

  function settle(next: boolean) {
    start = null;
    plate.removeAttribute("data-pulling");
    printed = next;
    button.setAttribute("aria-pressed", String(next));
    stamp(next ? "150%" : "0px");
  }

  button.hidden = false;
  button.addEventListener("click", (event) => {
    plate.setAttribute("data-touched", "");
    if (!event.detail) center = "50% 50%";
    if (!dragged || !event.detail) settle(!printed);
    dragged = false;
  }, { signal });
  button.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    plate.setAttribute("data-touched", "");
    plate.setAttribute("data-pulling", "");
    dragged = false;
    start = event;
    box = button.getBoundingClientRect();
    proof(event);
  }, { signal });
  button.addEventListener("pointermove", (event) => {
    if (start?.pointerId !== event.pointerId) return;
    const dx = Math.abs(event.clientX - start.clientX);
    if (!dragged && dx < 6) return;
    if (!dragged) {
      button.setPointerCapture(event.pointerId);
      dragged = true;
    }
    proof(event);
  }, { signal });
  button.addEventListener("pointerup", (event) => {
    if (start?.pointerId !== event.pointerId) return;
    const distance = Math.abs(event.clientX - start.clientX);
    settle(dragged && distance > box.width * .14 ? !printed : printed);
  }, { signal });
  const cancel = (event: PointerEvent) => {
    if (start?.pointerId === event.pointerId) settle(printed);
  };
  button.addEventListener("pointercancel", cancel, { signal });
  button.addEventListener("lostpointercapture", cancel, { signal });
}

/** Preserve the positions of nearby items while filtering a list or a grid.
 * Measure at the action, never on the scroll path. */
export function changeRows(rows: HTMLElement[], update: () => void) {
  if (!matchMedia(activeMotion).matches || !Element.prototype.animate) return update();
  const before = rows.map((row) => row.hidden ? null : row.getBoundingClientRect());
  // Keep the interrupted visual positions above, but measure clean endpoints.
  for (const row of rows) {
    for (const anim of row.getAnimations()) {
      if (anim.id === "mobile-list") anim.cancel();
    }
  }
  update();
  const after = rows.map((row) => row.hidden ? null : row.getBoundingClientRect());
  let entering = 0;
  rows.forEach((row, i) => {
    const box = after[i];
    if (!box || box.top >= innerHeight || box.bottom < 0) return;
    const old = before[i];
    if (old?.top === box.top && old.left === box.left) return;
    // A long jump across the archive would fly through unrelated titles.
    const dx = old == null ? 0 : old.left - box.left;
    const dy = old == null ? 0 : old.top - box.top;
    const adjacent = old != null && Math.abs(dy) < box.height * 1.5;
    row.animate([
      adjacent ? { transform: `translate(${dx}px, ${dy}px)` } : { transform: "translateX(14px)", opacity: .2 },
      { transform: "none", opacity: 1 },
    ], { id: "mobile-list", duration: 245, easing: EASE, delay: adjacent ? 0 : Math.min(entering++, 4) * 24, fill: "backwards" });
  });
}

export function turnPage(element: HTMLElement | null, direction = 1) {
  if (!element?.animate || !matchMedia(activeMotion).matches) return;
  for (const anim of element.getAnimations()) if (anim.id === "mobile-step") anim.cancel();
  element.animate([
    { transform: `translateX(${direction * 14}px)`, opacity: .25 },
    { transform: "none", opacity: 1 },
  ], { id: "mobile-step", duration: 255, easing: EASE });
}

export function mountPrintMotion(root: HTMLElement, signal: AbortSignal) {
  const plate = root.querySelector<HTMLElement>(".m-home-plate");
  if (plate) mountPrint(plate, signal);
  const origin = root.querySelector<HTMLDetailsElement>(".m-origin");
  if (origin && location.hash === "#name" && matchMedia("(max-width: 700px)").matches) {
    origin.open = true;
    origin.scrollIntoView({ block: "center" });
  }
  const enabled = matchMedia(activeMotion);
  let current: AbortController | undefined;

  function sync() {
    current?.abort();
    if (!enabled.matches) return;
    current = new AbortController();
    const local = current.signal;
    mountSelectionMotion(root, local);

    // The full stop on 404 is already blue. Give it a little momentum
    // towards each touch, without introducing any new controls.
    const dot = root.querySelector<HTMLElement>(".m-missing-404 b");
    if (dot) {
      let bounce: Animation | undefined;
      root.addEventListener("pointerdown", (event) => {
        if (!event.isPrimary) return;
        const dx = (event.clientX / innerWidth - .5) * 48;
        bounce?.cancel();
        bounce = dot.animate([
          { transform: "none" },
          { transform: `translate(${dx}px, -.32em) scale(1.3)`, offset: .42 },
          { transform: "scaleY(.72)", offset: .8 },
          { transform: "none" },
        ], { duration: 460, easing: "ease-in-out" });
      }, { signal: local });
      local.addEventListener("abort", () => bounce?.cancel(), { once: true });
    }

    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting || local.aborted) continue;
        target.setAttribute("data-printed", "");
        observer.unobserve(target);
      }
    });
    for (const item of root.querySelectorAll(".m-award-year, .m-entry, .m-more")) {
      observer.observe(item);
    }
    local.addEventListener("abort", () => observer.disconnect(), { once: true });
  }
  sync();
  enabled.addEventListener("change", sync, { signal });
  signal.addEventListener("abort", () => current?.abort(), { once: true });
}
