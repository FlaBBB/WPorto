/** The scoreboard is often wider than 1300px. Keep the inspected point
 * stationary while scaling, without taking over vertical scroll or pinch. */
export function mountLoupe(article: HTMLElement, mq: MediaQueryList, signal: AbortSignal) {
  const image = article.querySelector<HTMLImageElement>(".article-cover img");
  if (!image) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = "m-loupe";
  button.setAttribute("aria-label", "Zoom result image");
  if (image.alt) button.setAttribute("aria-description", image.alt);
  const original = image.style.transformOrigin;
  let pointer: PointerEvent | null = null;
  let rect: DOMRect;
  let zoomed = false;
  let x = 50;
  let y = 50;
  let dragged = false;
  let handled = false;
  let wasZoomed = false;

  const aim = (left: number, top: number) => {
    x = Math.max(0, Math.min(100, left));
    y = Math.max(0, Math.min(100, top));
    image.style.transformOrigin = `${x}% ${y}%`;
  };
  function zoom(on: boolean) {
    zoomed = on;
    button.setAttribute("aria-pressed", String(on));
  }
  button.addEventListener("pointerdown", (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    rect = button.getBoundingClientRect();
    pointer = e;
    dragged = false;
    handled = false;
    wasZoomed = zoomed;
    if (!zoomed) aim((e.clientX - rect.left) * 100 / rect.width, (e.clientY - rect.top) * 100 / rect.height);
  }, { signal });
  button.addEventListener("pointermove", (e) => {
    if (!pointer || pointer.pointerId !== e.pointerId) return;
    if (!dragged) {
      const dx = Math.abs(e.clientX - pointer.clientX);
      if (dx < 7 || dx < Math.abs(e.clientY - pointer.clientY)) return;
      dragged = true;
      button.setPointerCapture(e.pointerId);
      button.setAttribute("data-panning", "");
      zoom(true);
    }
    aim((e.clientX - rect.left) * 100 / rect.width, (e.clientY - rect.top) * 100 / rect.height);
  }, { signal });
  const release = (e: PointerEvent) => {
    if (pointer?.pointerId !== e.pointerId) return;
    if (e.type === "pointercancel") {
      zoom(wasZoomed);
    } else if (e.pointerType === "touch" && !dragged &&
      Math.hypot(e.clientX - pointer.clientX, e.clientY - pointer.clientY) < 8) {
      // Chromium can swallow the click immediately after a horizontal pan.
      // Finalize a stationary tap here and consume its optional follow-up click.
      zoom(!zoomed);
      handled = true;
    }
    pointer = null;
    button.removeAttribute("data-panning");
  };
  button.addEventListener("pointerup", release, { signal });
  button.addEventListener("pointercancel", release, { signal });
  button.addEventListener("click", (e) => {
    if (!e.detail) aim(50, 50);
    if ((!handled && !dragged) || !e.detail) zoom(!zoomed);
    handled = dragged = false;
  }, { signal });
  button.addEventListener("keydown", (e) => {
    if (e.key === "Escape") zoom(false);
    if (!zoomed || !e.key.startsWith("Arrow")) return;
    e.preventDefault();
    aim(x + (e.key === "ArrowLeft" ? -12 : e.key === "ArrowRight" ? 12 : 0),
        y + (e.key === "ArrowUp" ? -12 : e.key === "ArrowDown" ? 12 : 0));
  }, { signal });

  function restore() {
    if (!button.parentNode || !image) return;
    button.replaceWith(image);
    image.style.transformOrigin = original;
  }
  function sync() {
    if (!mq.matches || !image) return restore();
    zoom(false);
    image.replaceWith(button);
    button.append(image);
  }
  sync();
  mq.addEventListener("change", sync, { signal });
  signal.addEventListener("abort", restore, { once: true });
}
