/**
 * Outside work: bounded collections and the floating player.
 *
 * The server renders every entry, so the page still has all of them without
 * this module. With it, the queue shows one fixed window of four rows and the
 * shelf snaps to measured pages. Adding a song or a book therefore adds a page,
 * never height, and the whole collection stays countable from its header.
 */

import type { LivePlayerApi, PlayerState } from "./player/playerSession";

export const TRACK_PAGE_SIZE = 4;

type Track = {
  row: HTMLElement;
  pick: HTMLButtonElement;
  num: HTMLElement;
  name: HTMLElement;
  open: HTMLAnchorElement;
  title: string;
  artist: string;
  cover: string;
  audio: string;
  href: string;
};

const pad = (value: number, width: number) => String(value).padStart(width, "0");
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

function motionAllowed() {
  return !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function mountOutside(root: HTMLElement, player: LivePlayerApi, signal: AbortSignal) {
  const need = <T extends Element>(selector: string) => {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`Outside: missing ${selector}`);
    return element;
  };

  const tracksRoot = need<HTMLElement>("[data-tracks]");
  const trackPrev = need<HTMLButtonElement>("[data-track-prev]");
  const trackNext = need<HTMLButtonElement>("[data-track-next]");
  const trackRange = need<HTMLElement>("[data-track-range]");

  const record = need<HTMLAnchorElement>("[data-record]");
  const sleeve = need<HTMLImageElement>("[data-sleeve]");
  const grooves = need<HTMLElement>("[data-grooves]");
  const shelfRail = need<HTMLElement>("[data-shelf]");
  const shelfPrev = need<HTMLButtonElement>("[data-shelf-prev]");
  const shelfNext = need<HTMLButtonElement>("[data-shelf-next]");
  const shelfRange = need<HTMLElement>("[data-shelf-range]");

  let tracks: Track[] = [];
  let page = 0;
  let current = -1;
  let artRevision = 0;
  let spin: Animation | undefined;
  let state: PlayerState = "ready";

  function collect() {
    return Array.from(tracksRoot.querySelectorAll<HTMLElement>("[data-track]")).flatMap((row) => {
      const pick = row.querySelector<HTMLButtonElement>(".pick");
      const num = row.querySelector<HTMLElement>(".num");
      const name = row.querySelector<HTMLElement>(".name");
      const open = row.querySelector<HTMLAnchorElement>(".open");
      if (!pick || !num || !name || !open) return [];
      const title = row.dataset.title ?? name.textContent ?? "";
      return [
        {
          row,
          pick,
          num,
          name,
          open,
          title,
          artist: row.dataset.artist ?? "",
          cover: row.dataset.cover ?? "",
          audio: row.dataset.src ?? "",
          href: row.dataset.href ?? open.href,
        },
      ];
    });
  }

  function pageCount() {
    return Math.max(1, Math.ceil(tracks.length / TRACK_PAGE_SIZE));
  }

  function rangeLabel(first: number, last: number, total: number) {
    const width = Math.max(2, String(total).length);
    const from = pad(first + 1, width);
    const to = pad(last, width);
    return `${first + 1 === last ? to : `${from}–${to}`} / ${pad(total, width)}`;
  }

  function renderTracks(reveal = false) {
    const total = tracks.length;
    const width = Math.max(2, String(total).length);
    const start = page * TRACK_PAGE_SIZE;
    const end = Math.min(total, start + TRACK_PAGE_SIZE);

    tracks.forEach((track, index) => {
      track.row.hidden = index < start || index >= end;
      track.num.textContent = pad(index + 1, width);
    });

    trackRange.textContent = total ? rangeLabel(start, end, total) : "0 / 0";
    trackPrev.disabled = page <= 0;
    trackNext.disabled = page >= pageCount() - 1;

    if (reveal && motionAllowed()) {
      tracks
        .filter((track) => !track.row.hidden)
        .forEach((track, index) =>
          track.row.animate(
            [
              { opacity: 0, transform: "translateY(6px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 220, delay: index * 24, easing: "cubic-bezier(.2,.7,.2,1)" },
          ),
        );
    }

    markRows();
  }

  function markRows() {
    const on = state === "playing" || state === "loading";
    tracks.forEach((track, index) => {
      const isCurrent = index === current;
      track.row.toggleAttribute("data-current", isCurrent);
      if (isCurrent) track.row.setAttribute("aria-current", "true");
      else track.row.removeAttribute("aria-current");
      track.pick.setAttribute(
        "aria-label",
        track.audio
          ? `${isCurrent && on ? "Pause" : "Play"} ${track.title} by ${track.artist}`
          : `No audio for ${track.title}`,
      );
    });
  }

  function updateArt(direction: number) {
    const track = tracks[current];
    if (!track) return;
    record.href = track.href;
    record.setAttribute("aria-label", `Open ${track.title} by ${track.artist}`);
    sleeve.alt = track.title;
    if (sleeve.getAttribute("src") === track.cover) return;

    sleeve.src = track.cover;
    const revision = ++artRevision;
    const settle = () => {
      if (revision !== artRevision || !direction || !motionAllowed()) return;
      sleeve.animate(
        [
          { transform: `translateX(${direction * -10}%) rotate(${direction * -6}deg)`, opacity: 0.35 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 445, easing: "cubic-bezier(.18,.8,.23,1)" },
      );
    };
    sleeve.decode().then(settle, settle);
  }

  /* ---- shelf ---- */

  const shelfCards = () => Array.from(shelfRail.querySelectorAll<HTMLAnchorElement>("[data-book]"));

  function shelfStep() {
    const cards = shelfCards();
    if (cards.length > 1) return cards[1]!.offsetLeft - cards[0]!.offsetLeft;
    if (cards.length === 1) {
      const gap = parseFloat(getComputedStyle(shelfRail).columnGap || "0") || 0;
      return cards[0]!.getBoundingClientRect().width + gap;
    }
    return 0;
  }

  function shelfPageSize() {
    const step = shelfStep();
    if (!step) return 1;
    const gap = parseFloat(getComputedStyle(shelfRail).columnGap || "0") || 0;
    return Math.max(1, Math.floor((shelfRail.clientWidth + gap + 1) / step));
  }

  function shelfSync() {
    const total = shelfCards().length;
    const size = shelfPageSize();
    const step = shelfStep();
    const maxScroll = Math.max(0, shelfRail.scrollWidth - shelfRail.clientWidth);
    const first = step
      ? clamp(Math.round(shelfRail.scrollLeft / step), 0, Math.max(0, total - size))
      : 0;
    const last = Math.min(total, first + size);
    const width = Math.max(2, String(total).length);

    if (!total) {
      shelfRange.textContent = "0 books";
    } else {
      const from = pad(first + 1, width);
      const to = pad(last, width);
      shelfRange.textContent = `${first + 1 === last ? to : `${from}–${to}`} / ${pad(total, width)}`;
    }
    shelfPrev.disabled = shelfRail.scrollLeft <= 1;
    shelfNext.disabled = shelfRail.scrollLeft >= maxScroll - 1;
  }

  function shelfMove(direction: number) {
    const step = shelfStep();
    if (!step) return;
    const maxScroll = Math.max(0, shelfRail.scrollWidth - shelfRail.clientWidth);
    const pageWidth = shelfPageSize() * step;
    const pages = Math.max(1, Math.ceil(maxScroll / pageWidth));
    const at = Math.round(shelfRail.scrollLeft / pageWidth);
    const target = Math.min(clamp(at + direction, 0, pages) * pageWidth, maxScroll);
    shelfRail.scrollTo({ left: target, behavior: motionAllowed() ? "smooth" : "auto" });
  }

  shelfPrev.addEventListener("click", () => shelfMove(-1));
  shelfNext.addEventListener("click", () => shelfMove(1));
  shelfRail.addEventListener("scrollend", shelfSync);
  let shelfTick = false;
  shelfRail.addEventListener(
    "scroll",
    () => {
      if (shelfTick) return;
      shelfTick = true;
      requestAnimationFrame(() => {
        shelfTick = false;
        shelfSync();
      });
    },
    { passive: true },
  );
  const shelfObserver = new ResizeObserver(shelfSync);
  shelfObserver.observe(shelfRail);
  shelfSync();

  /* ---- controls ---- */

  tracksRoot.addEventListener("click", (event) => {
    const target = event.target as Element | null;
    const pick = target?.closest<HTMLButtonElement>(".pick");
    if (!pick) return;
    const row = pick.closest<HTMLElement>("[data-track]");
    if (!row) return;
    const index = tracks.findIndex((track) => track.row === row);
    if (index >= 0) player.activate(index);
  });

  trackPrev.addEventListener("click", () => {
    if (page <= 0) return;
    page--;
    renderTracks(true);
  });
  trackNext.addEventListener("click", () => {
    if (page >= pageCount() - 1) return;
    page++;
    renderTracks(true);
  });

  if (typeof grooves.animate === "function") {
    spin = grooves.animate(
      [{ rotate: "0deg" }, { rotate: "360deg" }],
      { duration: 14000, iterations: Infinity, easing: "linear" },
    );
    spin.pause();
  }
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", (event) => {
    if (event.matches) spin?.pause();
    else if (state === "playing" || state === "loading") spin?.play();
  }, { signal });

  /* ---- start ---- */

  tracks = collect();
  tracks.forEach((track) => {
    track.pick.disabled = false;
  });

  const unsubscribe = player.subscribe((snapshot) => {
    const changed = snapshot.index !== current;
    if (!changed && state === snapshot.state) return;
    const previous = current;
    current = snapshot.index;
    state = snapshot.state;
    const active = state === "playing" || state === "loading";
    root.dataset.playing = String(active);
    if (active && motionAllowed()) spin?.play();
    else spin?.pause();

    if (changed) {
      page = Math.floor(current / TRACK_PAGE_SIZE);
      updateArt(previous < 0 ? 0 : Math.sign(current - previous));
      renderTracks();
    } else {
      markRows();
    }
  });

  signal.addEventListener("abort", () => {
    unsubscribe();
    shelfObserver.disconnect();
    spin?.cancel();
  }, { once: true });
}
