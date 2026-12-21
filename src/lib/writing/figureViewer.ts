type Target = { x: number; y: number; w: number; h: number };
type Pin = { label: string; targets: Target[] };

function bounds(targets: Target[]) {
  const left = Math.min(...targets.map(t => t.x));
  const right = Math.max(...targets.map(t => t.x + t.w));
  const top = Math.min(...targets.map(t => t.y));
  const bottom = Math.max(...targets.map(t => t.y + t.h));
  return { x: (left + right) / 200, y: (top + bottom) / 200, w: (right - left) / 100, h: (bottom - top) / 100 };
}

/** One dialog per article. Positions are percentages of the actual image, including after zoom. */
export function mountFigureViewer(article: HTMLElement, signal: AbortSignal) {
  const dialog = article.querySelector<HTMLDialogElement>("#figure-dialog");
  if (!dialog?.showModal) return;

  const viewport = dialog.querySelector<HTMLElement>(".viewer-viewport")!;
  const plane = dialog.querySelector<HTMLElement>(".viewer-image")!;
  const image = plane.querySelector("img")!;
  const overlay = plane.querySelector<HTMLElement>(".viewer-overlay")!;
  const key = dialog.querySelector<HTMLOListElement>(".viewer-key")!;
  const toggle = dialog.querySelector<HTMLButtonElement>("[data-annotations]")!;
  const fit = dialog.querySelector<HTMLButtonElement>("[data-fit]")!;
  const minus = dialog.querySelector<HTMLButtonElement>('[data-step="-1"]')!;
  const plus = dialog.querySelector<HTMLButtonElement>('[data-step="1"]')!;
  const scales = [1, 1.5, 2, 3, 4, 6];
  let step = 0;
  let selected: ReturnType<typeof bounds> | undefined;

  const center = (x: number, y: number) => {
    viewport.scrollLeft = x * plane.offsetWidth - viewport.clientWidth / 2;
    viewport.scrollTop = y * plane.offsetHeight - viewport.clientHeight / 2;
  };

  function zoom(next: number) {
    const focus = overlay.hidden ? undefined : selected;
    const focusX = focus?.x ?? (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth;
    const focusY = focus?.y ?? (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight;
    step = next;
    plane.style.setProperty("--scale", String(scales[step]));
    viewport.classList.toggle("is-enlarged", step > 0);
    fit.textContent = step ? scales[step] + "×" : "Fit";
    minus.disabled = step === 0;
    plus.disabled = step === scales.length - 1;
    center(focusX, focusY);
  }

  function renderPins(pins: Pin[]) {
    overlay.replaceChildren();
    key.replaceChildren();
    selected = undefined;
    toggle.hidden = key.hidden = overlay.hidden = !pins.length;
    toggle.setAttribute("aria-pressed", "true");

    const groups = pins.map((pin, i) => {
      const area = bounds(pin.targets);
      const number = String(i + 1).padStart(2, "0");
      const badge = document.createElement("span");
      badge.textContent = number;

      const item = document.createElement("li");
      const label = document.createElement("button");
      label.type = "button";
      label.append(badge, pin.label);
      item.append(label);
      key.append(item);

      const marks = pin.targets.map(({ x, y, w, h }, j) => {
        const mark = document.createElement("button");
        mark.type = "button";
        mark.className = w ? "viewer-mark is-box" : "viewer-mark";
        mark.style.left = x + "%";
        mark.style.top = y + "%";
        if (w) {
          mark.style.width = w + "%";
          mark.style.height = h + "%";
          if (x >= 12) mark.classList.add("badge-left");
          else if (y < 12) mark.classList.add("badge-inside");
        }
        const part = pin.targets.length > 1 ? `, target ${j + 1} of ${pin.targets.length}` : "";
        mark.setAttribute("aria-label", number + " " + pin.label + part);
        mark.append(badge.cloneNode(true));
        overlay.append(mark);
        return mark;
      });

      const controls = [label, ...marks];
      for (const button of controls) {
        button.setAttribute("aria-pressed", "false");
        for (const event of ["pointerenter", "pointerleave", "focus", "blur"]) {
          button.addEventListener(event, () => {
            const highlight = event === "pointerenter" || event === "focus";
            for (const el of controls) el.classList.toggle("is-highlighted", highlight);
          });
        }
        button.addEventListener("click", () => {
          selected = selected === area ? undefined : area;
          for (const group of groups) {
            for (const el of group.controls) el.setAttribute("aria-pressed", String(group.area === selected));
          }
          // Include every target of the chosen annotation when already zoomed in.
          if (selected && step) {
            let next = step;
            const maxScale = Math.min(viewport.clientWidth / (area.w * plane.offsetWidth),
              viewport.clientHeight / (area.h * plane.offsetHeight)) * scales[step] * .9;
            while (next && scales[next] > maxScale) next--;
            zoom(next);
          }
          if (button !== label) label.scrollIntoView({ block: "nearest" });
        });
      }
      return { controls, area };
    });
  }

  article.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const source = event.target instanceof Element && event.target.closest<HTMLAnchorElement>("a[data-zoom]");
    if (!source) return;
    event.preventDefault();
    const figure = source.closest("figure")!;
    const thumb = source.querySelector("img")!;
    image.alt = thumb.alt;
    image.src = source.href;
    plane.style.setProperty("--ratio", String(thumb.naturalWidth / thumb.naturalHeight || thumb.width / thumb.height || 1));
    dialog.querySelector(".viewer-number")!.textContent = figure.querySelector(".fig-no")!.textContent;
    dialog.querySelector(".viewer-caption")!.textContent = figure.querySelector(".fig-cap")!.textContent;
    renderPins(JSON.parse(source.dataset.pins ?? "[]"));
    dialog.showModal();
    key.parentElement!.scrollTop = 0;
    zoom(0);
  }, { signal });

  image.addEventListener("load", () => {
    plane.style.setProperty("--ratio", String(image.naturalWidth / image.naturalHeight));
  }, { signal });
  toggle.addEventListener("click", () => {
    overlay.hidden = key.hidden = !overlay.hidden;
    toggle.setAttribute("aria-pressed", String(!overlay.hidden));
  }, { signal });
  plus.addEventListener("click", () => zoom(step + 1), { signal });
  minus.addEventListener("click", () => zoom(step - 1), { signal });
  fit.addEventListener("click", () => zoom(0), { signal });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || (event.target instanceof Element && event.target.closest("[data-close-dialog]"))) dialog.close();
  }, { signal });

  // Touch and keyboard use native scrolling. Mouse users can also grab the image.
  let drag: { x: number; y: number } | null = null;
  viewport.addEventListener("pointerdown", (event) => {
    if (!step || event.pointerType !== "mouse" || event.button !== 0 || !(event.target instanceof Element)) return;
    if (!plane.contains(event.target)) return;
    drag = { x: event.clientX + viewport.scrollLeft, y: event.clientY + viewport.scrollTop };
  }, { signal });
  viewport.addEventListener("pointermove", (event) => {
    if (!drag || event.pointerType !== "mouse" || !(event.buttons & 1)) return;
    // A press on an annotation is still a click until the mouse actually moves.
    if (!viewport.hasPointerCapture(event.pointerId)) {
      const dx = drag.x - viewport.scrollLeft - event.clientX;
      const dy = drag.y - viewport.scrollTop - event.clientY;
      if (Math.hypot(dx, dy) < 4) return;
      viewport.setPointerCapture(event.pointerId);
    }
    viewport.scrollLeft = drag.x - event.clientX;
    viewport.scrollTop = drag.y - event.clientY;
  }, { signal });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    viewport.addEventListener(event, () => { drag = null; }, { signal });
  }
  signal.addEventListener("abort", () => dialog.close(), { once: true });
}
