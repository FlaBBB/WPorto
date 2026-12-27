/**
 * Project the selected button's interval onto each label. The two boundaries
 * interpolate together in CSS, so the light and dark text stay legible even
 * partway through a swipe. No per-frame layout measurements are needed.
 */
export function mountSelectionMotion(root: HTMLElement, signal: AbortSignal) {
  if (signal.aborted || !("ResizeObserver" in window)) return;

  for (const group of root.querySelectorAll<HTMLElement>(".m-filters, .m-segments, .m-book-filters")) {
    const buttons = [...group.querySelectorAll("button")];
    const underline = group.classList.contains("m-book-filters");
    const marker = document.createElement("span");
    marker.className = "m-sel-marker";
    marker.setAttribute("aria-hidden", "true");
    group.append(marker);
    // The ink layer isn't a second set of controls or a second tab stop.
    const labels = underline ? [] : buttons.map((button) => {
      const label = document.createElement("span");
      label.textContent = button.textContent;
      marker.append(label);
      return label;
    });

    function sync(move: boolean) {
      const selected = buttons.findIndex((button) => button.getAttribute("aria-pressed") === "true");
      const bounds = group.getBoundingClientRect();
      if (selected < 0 || !bounds.width) return;
      const boxes = buttons.map((button) => button.getBoundingClientRect());
      const active = boxes[selected]!;
      for (const [i, label] of labels.entries()) {
        label.style.left = boxes[i]!.left - bounds.left + "px";
        label.style.width = boxes[i]!.width + "px";
      }
      marker.toggleAttribute("data-slide", move);
      marker.style.clipPath = `inset(0 ${bounds.right - active.right}px 0 ${active.left - bounds.left}px)`;
      group.setAttribute("data-m-sel-motion", "");
    }

    const resize = new ResizeObserver(() => sync(false));
    const selection = new MutationObserver(() => sync(true));
    resize.observe(group);
    for (const button of buttons) {
      resize.observe(button);
      selection.observe(button, { attributes: true, attributeFilter: ["aria-pressed"] });
    }
    sync(false);
    signal.addEventListener("abort", () => {
      selection.disconnect();
      resize.disconnect();
      marker.remove();
      group.removeAttribute("data-m-sel-motion");
    }, { once: true });
  }
}
