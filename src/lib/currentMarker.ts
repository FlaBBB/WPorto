// On Outside, mark its parent when the phone bar hides the page link.
// Observe the actual layout so there is only one breakpoint, in CSS.
export function keepCurrentVisible(): void {
  const outside = document.querySelector<HTMLElement>('#x2-nav [data-doc="outside"][aria-current]');
  const about = document.querySelector<HTMLElement>('#x2-nav [data-doc="about"]');
  if (!outside || !about) return;

  const update = () => {
    if (outside.getClientRects().length) {
      about.removeAttribute("aria-current");
      outside.setAttribute("aria-current", "page");
    } else {
      outside.removeAttribute("aria-current");
      about.setAttribute("aria-current", "location");
    }
  };

  update();
  new ResizeObserver(update).observe(outside);
}
