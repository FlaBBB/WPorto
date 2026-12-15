/**
 * Motion for the document surfaces.
 *
 * A rule for everything in this file: content is visible before this module
 * runs. Nothing is hidden in CSS waiting for JavaScript — the entrance
 * animations are created here with `fill: "backwards"`, so a failed module
 * leaves a complete, readable page behind it.
 *
 * The page is an instrument, so the motion is mechanical: lines rise out of
 * their mask, the index answers the pointer, the filter snaps the matrix into
 * its new shape. Functional state (progress, current section, filters) is set
 * even under reduced motion; only the animation is skipped.
 */

type Cleanup = () => void;

const EASE = "cubic-bezier(0.22, 0.72, 0.18, 1)";

function motionAllowed(): boolean {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/* -------------------------------------------------------------------------
   Entrance
   ------------------------------------------------------------------------- */

function entrance(): Cleanup {
  const supportsAnimate = typeof Element.prototype.animate === "function";
  if (!supportsAnimate) return () => {};

  const animations: Animation[] = [];

  // Headlines rise out of their mask, line by line.
  const lines = Array.from(document.querySelectorAll<HTMLElement>("[data-line]"));
  lines.forEach((line, index) => {
    animations.push(
      line.animate(
        [
          { transform: "translate3d(0, 112%, 0)" },
          { transform: "translate3d(0, 0, 0)" },
        ],
        {
          duration: 900,
          delay: 90 + index * 80,
          easing: "cubic-bezier(0.16, 1, 0.3, 1)",
          fill: "backwards",
        },
      ),
    );
  });

  // Everything else settles a short distance after the line it belongs to.
  const items = Array.from(
    document.querySelectorAll<HTMLElement>("[data-in]"),
  ).filter((element) => element.offsetParent !== null);
  items.forEach((element, index) => {
    const extra = Number(element.dataset.delay ?? 0) * 1000;
    animations.push(
      element.animate(
        [
          { opacity: 0, transform: "translate3d(0, 18px, 0)" },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ],
        {
          duration: 720,
          delay: 180 + Math.min(index * 45, 320) + extra,
          easing: EASE,
          fill: "backwards",
        },
      ),
    );
  });

  return () => animations.forEach((animation) => animation.cancel());
}

/* -------------------------------------------------------------------------
   Progress and the section readout
   ------------------------------------------------------------------------- */

function progress(): Cleanup {
  const bar = document.querySelector<HTMLElement>("[data-doc-progress]");
  const spineBar = document.querySelector<HTMLElement>("[data-doc-spine-progress]");
  if (!bar && !spineBar) return () => {};

  let frame = 0;
  const update = () => {
    frame = 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    if (bar) bar.style.transform = `scaleX(${value.toFixed(4)})`;
    if (spineBar) spineBar.style.transform = `scaleY(${value.toFixed(4)})`;
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();

  return () => {
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    if (frame) cancelAnimationFrame(frame);
  };
}

function readout(): Cleanup {
  const label = document.querySelector<HTMLElement>("[data-doc-now]");
  const sections = Array.from(
    document.querySelectorAll<HTMLElement>("[data-label]"),
  );
  if (!label || sections.length === 0) return () => {};

  let current = sections[0];
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const next = entry.target as HTMLElement;
        if (next === current) continue;
        current = next;
        label.textContent = current.dataset.label ?? "";
        label.animate(
          [
            { opacity: 0, transform: "translateY(4px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 320, easing: EASE },
        );
      }
    },
    { rootMargin: "-35% 0px -55% 0px", threshold: 0 },
  );
  sections.forEach((section) => observer.observe(section));
  label.textContent = sections[0].dataset.label ?? "Top";

  return () => observer.disconnect();
}

/* -------------------------------------------------------------------------
   Work: the index answers the pointer with its own plate
   ------------------------------------------------------------------------- */

function workPreview(): Cleanup {
  const index = document.querySelector<HTMLElement>("[data-work-index]");
  const panel = document.querySelector<HTMLElement>("[data-work-preview]");
  if (!index || !panel) return () => {};

  const images = Array.from(panel.querySelectorAll<HTMLImageElement>("img"));
  const reduced = !motionAllowed();
  let shown = false;
  let pointerX = 0;
  let pointerY = 0;
  let currentX = 0;
  let currentY = 0;
  let frame = 0;

  const place = () => {
    frame = 0;
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;
    const maxX = window.innerWidth - width - 16;
    const maxY = window.innerHeight - height - 16;
    const targetX = Math.min(maxX, Math.max(16, pointerX + 28));
    const targetY = Math.min(maxY, Math.max(16, pointerY - height / 2));
    currentX = reduced ? targetX : currentX + (targetX - currentX) * 0.18;
    currentY = reduced ? targetY : currentY + (targetY - currentY) * 0.18;
    panel.style.transform = `translate3d(${currentX.toFixed(1)}px, ${currentY.toFixed(1)}px, 0)`;
    if (Math.abs(targetX - currentX) > 0.4 || Math.abs(targetY - currentY) > 0.4) {
      frame = requestAnimationFrame(place);
    }
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(place);
  };

  const activate = (id: string | undefined) => {
    for (const image of images) {
      image.dataset.active = image.dataset.preview === id ? "true" : "false";
    }
    panel.dataset.shown = id ? "true" : "false";
    shown = Boolean(id);
  };

  const onMove = (event: PointerEvent) => {
    pointerX = event.clientX;
    pointerY = event.clientY;
    schedule();
  };
  const onEnter = (event: PointerEvent) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>("[data-preview]");
    if (!row) return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!shown) {
      currentX = pointerX + 28;
      currentY = pointerY - panel.offsetHeight / 2;
    }
    activate(row.dataset.preview);
    schedule();
  };
  const onLeave = () => activate(undefined);
  const onFocus = (event: FocusEvent) => {
    const row = (event.target as HTMLElement).closest<HTMLElement>("[data-preview]");
    if (!row) return;
    const box = row.getBoundingClientRect();
    pointerX = box.right;
    pointerY = box.top + box.height / 2;
    activate(row.dataset.preview);
    schedule();
  };
  const onBlur = () => activate(undefined);

  index.addEventListener("pointermove", onMove);
  index.addEventListener("pointerover", onEnter);
  index.addEventListener("pointerleave", onLeave);
  index.addEventListener("focusin", onFocus);
  index.addEventListener("focusout", onBlur);

  return () => {
    index.removeEventListener("pointermove", onMove);
    index.removeEventListener("pointerover", onEnter);
    index.removeEventListener("pointerleave", onLeave);
    index.removeEventListener("focusin", onFocus);
    index.removeEventListener("focusout", onBlur);
    if (frame) cancelAnimationFrame(frame);
  };
}

/* -------------------------------------------------------------------------
   Challenges: the matrix filters, and stays in shape
   ------------------------------------------------------------------------- */

function filterMatrix(): Cleanup {
  const buttons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-filter]"),
  );
  const matrix = document.querySelector<HTMLElement>("[data-matrix]");
  if (buttons.length === 0 || !matrix) return () => {};

  const rows = Array.from(matrix.querySelectorAll<HTMLElement>("[data-challenge]"));
  const groups = Array.from(matrix.querySelectorAll<HTMLElement>("[data-event]"));
  const counter = document.querySelector<HTMLElement>("[data-matrix-count]");
  const reduced = !motionAllowed();

  const apply = (value: string, animate: boolean) => {
    for (const row of rows) {
      const match =
        value === "all" || row.dataset.family === value;
      row.hidden = !match;
    }
    let total = 0;
    for (const group of groups) {
      const visible = group.querySelectorAll<HTMLElement>("[data-challenge]:not([hidden])");
      group.hidden = visible.length === 0;
      total += visible.length;
      const meta = group.querySelector<HTMLElement>(".d-event-meta");
      if (meta) {
        const shown = visible.length;
        const total = Number(group.dataset.total ?? shown);
        meta.textContent =
          shown === total
            ? `${shown} challenge${shown === 1 ? "" : "s"}`
            : `${shown} of ${total} challenges`;
      }
    }
    if (counter) counter.textContent = `${total} shown`;

    if (animate && !reduced) {
      const visible = rows.filter((row) => !row.hidden);
      visible.forEach((row, index) => {
        row.animate(
          [
            { opacity: 0, transform: "translateY(7px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          {
            duration: 420,
            delay: index * 20,
            easing: EASE,
            fill: "backwards",
          },
        );
      });
      for (const group of groups) {
        if (group.hidden) continue;
        group.animate(
          [
            { opacity: 0.4, transform: "translateY(4px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 360, easing: EASE, fill: "backwards" },
        );
      }
    }
  };

  const onClick = (event: Event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-filter]");
    if (!button) return;
    const value = button.dataset.filter ?? "all";
    for (const other of buttons) {
      other.setAttribute("aria-pressed", other === button ? "true" : "false");
    }
    apply(value, true);
  };

  for (const button of buttons) {
    button.addEventListener("click", onClick);
  }
  apply("all", false);

  return () => {
    for (const button of buttons) button.removeEventListener("click", onClick);
  };
}

/* -------------------------------------------------------------------------
   Article: the chapter rail follows the reading position
   ------------------------------------------------------------------------- */

function chapterRail(): Cleanup {
  const links = Array.from(
    document.querySelectorAll<HTMLAnchorElement>("[data-chapter-link]"),
  );
  const chapters = Array.from(
    document.querySelectorAll<HTMLElement>("[data-chapter-id]"),
  );
  if (links.length === 0 || chapters.length === 0) return () => {};

  let currentId = "";
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const id = (entry.target as HTMLElement).dataset.chapterId ?? "";
        if (id === currentId) continue;
        currentId = id;
        for (const link of links) {
          const active = link.dataset.chapterLink === id;
          link.classList.toggle("is-current", active);
          if (active) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        }
      }
    },
    { rootMargin: "-18% 0px -68% 0px", threshold: 0 },
  );
  chapters.forEach((chapter) => observer.observe(chapter));

  return () => observer.disconnect();
}

/* -------------------------------------------------------------------------
   Boot
   ------------------------------------------------------------------------- */

export function initDocMotion(): void {
  try {
    progress();
    readout();
    chapterRail();

    // Hover and filtering are state, not decoration: they run for everyone,
    // with their animation skipped under reduced motion.
    workPreview();
    filterMatrix();

    if (motionAllowed()) {
      document.documentElement.classList.add("doc-motion");
      entrance();
    }
  } catch (error) {
    /*
      A motion failure must never take the page with it. Everything is already
      visible; the only loss is the choreography.
    */
    document.documentElement.classList.remove("doc-motion");
  }
}
