/**
 * Motion for the night pages.
 *
 * The same contract as the rest of the site: nothing is hidden in CSS waiting
 * for this module. The entrance is created here with `fill: "backwards"`, so a
 * failed script leaves a complete page behind it. Functional state — progress,
 * filters, the chapter rail — is set even under reduced motion; only the
 * choreography is skipped.
 */

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

function motionAllowed(): boolean {
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function entrance(): void {
  if (typeof Element.prototype.animate !== "function") return;

  const lines = Array.from(document.querySelectorAll<HTMLElement>("[data-line]"));
  lines.forEach((line, index) => {
    line.animate(
      [
        { transform: "translate3d(0, 112%, 0)" },
        { transform: "translate3d(0, 0, 0)" },
      ],
      {
        duration: 950,
        delay: 80 + index * 85,
        easing: EASE,
        fill: "backwards",
      },
    );
  });

  const items = Array.from(document.querySelectorAll<HTMLElement>("[data-in]"));
  items.forEach((element, index) => {
    const extra = Number(element.dataset.delay ?? 0) * 1000;
    element.animate(
      [
        { opacity: 0, transform: "translate3d(0, 18px, 0)" },
        { opacity: 1, transform: "translate3d(0, 0, 0)" },
      ],
      {
        duration: 760,
        delay: 160 + Math.min(index * 45, 300) + extra,
        easing: EASE,
        fill: "backwards",
      },
    );
  });
}

function progress(): void {
  const bar = document.querySelector<HTMLElement>("[data-night-progress]");
  if (!bar) return;

  let frame = 0;
  const update = () => {
    frame = 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = `scaleX(${value.toFixed(4)})`;
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();
}

function spotlight(): void {
  const heroes = Array.from(document.querySelectorAll<HTMLElement>("[data-spot]"));
  for (const hero of heroes) {
    const move = (event: PointerEvent) => {
      const box = hero.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * 100;
      const y = ((event.clientY - box.top) / box.height) * 100;
      hero.style.setProperty("--px", `${x.toFixed(2)}%`);
      hero.style.setProperty("--py", `${y.toFixed(2)}%`);
    };
    hero.addEventListener("pointermove", move, { passive: true });
  }
}

function filterMatrix(): void {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-filter]"));
  const matrix = document.querySelector<HTMLElement>("[data-matrix]");
  if (buttons.length === 0 || !matrix) return;

  const rows = Array.from(matrix.querySelectorAll<HTMLElement>("[data-challenge]"));
  const groups = Array.from(matrix.querySelectorAll<HTMLElement>("[data-event]"));
  const counter = document.querySelector<HTMLElement>("[data-matrix-count]");
  const reduced = !motionAllowed();

  const apply = (value: string, animate: boolean) => {
    for (const row of rows) {
      row.hidden = value !== "all" && row.dataset.family !== value;
    }

    let total = 0;
    for (const group of groups) {
      const visible = group.querySelectorAll<HTMLElement>("[data-challenge]:not([hidden])");
      group.hidden = visible.length === 0;
      total += visible.length;
      const meta = group.querySelector<HTMLElement>(".n-event-meta");
      if (meta) {
        const shown = visible.length;
        const all = Number(group.dataset.total ?? shown);
        meta.textContent =
          shown === all
            ? `${shown} challenge${shown === 1 ? "" : "s"}`
            : `${shown} of ${all} challenges`;
      }
    }

    if (counter) counter.textContent = `${total} shown`;

    if (animate && !reduced) {
      rows
        .filter((row) => !row.hidden)
        .forEach((row, index) => {
          row.animate(
            [
              { opacity: 0, transform: "translateY(6px)" },
              { opacity: 1, transform: "translateY(0)" },
            ],
            { duration: 420, delay: index * 18, easing: EASE, fill: "backwards" },
          );
        });
    }
  };

  const onClick = (event: Event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-filter]");
    if (!button) return;
    for (const other of buttons) {
      other.setAttribute("aria-pressed", other === button ? "true" : "false");
    }
    apply(button.dataset.filter ?? "all", true);
  };

  for (const button of buttons) button.addEventListener("click", onClick);
  apply("all", false);
}

function chapterRail(): void {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-chapter-link]"));
  const chapters = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter-id]"));
  if (links.length === 0 || chapters.length === 0) return;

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
}

/**
 * The page change is a bloom closing over the night, opened from the click.
 *
 * It only intercepts plain left clicks on same-origin documents; modified
 * clicks, new tabs, downloads and in-page anchors keep the browser's own
 * behaviour. Under reduced motion it is never created, so navigation is
 * immediate.
 */
function iris(): void {
  if (!motionAllowed()) return;

  const overlay = document.createElement("div");
  overlay.className = "n-iris";
  document.body.appendChild(overlay);
  let leaving = false;

  document.addEventListener("click", (event) => {
    if (leaving || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const link = (event.target as Element | null)?.closest?.("a");
    if (!link) return;
    const href = link.getAttribute("href");
    if (!href || !href.startsWith("/") || href.startsWith("//")) return;
    if (link.target && link.target !== "_self") return;
    if (link.hasAttribute("download")) return;
    if (href.split("#")[0] === location.pathname) return;

    event.preventDefault();
    leaving = true;

    const keyboard = event.detail === 0;
    overlay.style.setProperty("--ox", keyboard ? "50%" : `${((event.clientX / innerWidth) * 100).toFixed(2)}%`);
    overlay.style.setProperty("--oy", keyboard ? "45%" : `${((event.clientY / innerHeight) * 100).toFixed(2)}%`);
    overlay.dataset.on = "true";

    window.setTimeout(() => {
      window.location.assign(href);
    }, 440);
  });
}

/**
 * Work's reel: on a wide screen the vertical scroll drives the track sideways,
 * which is what makes the three plates a reel instead of a list. The section
 * ships as a native horizontal scroller and is only upgraded when the script
 * runs, so a failed module still leaves every plate reachable.
 */
function reel(): void {
  const section = document.querySelector<HTMLElement>("[data-reel]");
  const track = document.querySelector<HTMLElement>("[data-reel-track]");
  if (!section || !track) return;
  if (!window.matchMedia("(min-width: 901px)").matches) return;

  section.classList.add("reel--live");
  let frame = 0;

  const update = () => {
    frame = 0;
    const distance = track.scrollWidth - window.innerWidth;
    const range = section.offsetHeight - window.innerHeight;
    if (distance <= 0 || range <= 0) return;
    const progress = Math.min(1, Math.max(0, -section.getBoundingClientRect().top / range));
    track.style.transform = `translate3d(${(-progress * distance).toFixed(1)}px, 0, 0)`;
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  update();
}

export function initNightMotion(): void {
  try {
    progress();
    reel();
    iris();
    spotlight();
    filterMatrix();
    chapterRail();

    if (motionAllowed()) {
      document.documentElement.classList.add("night-motion");
      entrance();
    }
  } catch {
    document.documentElement.classList.remove("night-motion");
  }
}
