// On Outside, mark its parent when the phone bar hides the page link.
// Observe the actual layout so there is only one breakpoint, in CSS.
export function keepCurrentVisible(signal: AbortSignal): void {
  const outside = document.querySelector<HTMLElement>('#x2-nav [data-doc="outside"][aria-current]');
  const about = document.querySelector<HTMLElement>('#x2-nav [data-doc="about"]');
  if (!outside || !about) return;

  const mobile = window.matchMedia("(max-width: 700px)");
  let observer: ResizeObserver | undefined;

  const update = () => {
    if (mobile.matches) {
      // The phone SPINE rail/index owns the current marker and names Outside
      // honestly; the hidden desktop bar does not pretend Outside is About.
      observer?.disconnect();
      observer = undefined;
      about.removeAttribute("aria-current");
      outside.removeAttribute("aria-current");
      return;
    }
    if (!observer) {
      observer = new ResizeObserver(update);
      observer.observe(outside);
    }
    if (outside.getClientRects().length) {
      about.removeAttribute("aria-current");
      outside.setAttribute("aria-current", "page");
    } else {
      outside.removeAttribute("aria-current");
      about.setAttribute("aria-current", "location");
    }
  };

  update();
  mobile.addEventListener("change", update, { signal });
  signal.addEventListener("abort", () => {
    observer?.disconnect();
    observer = undefined;
  }, { once: true });
}
