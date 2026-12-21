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

  const musicSection = need<HTMLElement>("#music");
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
  let sleeveAnim: Animation | undefined;
  let spin: Animation | undefined;
  let state: PlayerState = "ready";
  let musicVisible = true;
  const reducedMQ = matchMedia("(prefers-reduced-motion: reduce)");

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
      const hidden = index < start || index >= end;
      track.row.hidden = hidden;
      if (!hidden) {
        const thumb = track.row.querySelector<HTMLImageElement>("img");
        if (thumb && thumb.loading === "lazy") thumb.loading = "eager";
      }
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
              { opacity: 0, transform: "translate3d(0,6px,0)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 220, delay: index * 24, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" },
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

    sleeveAnim?.cancel();
    sleeve.src = track.cover;
    const revision = ++artRevision;
    const settle = () => {
      if (revision !== artRevision || !direction || !motionAllowed()) return;
      sleeveAnim?.cancel();
      sleeveAnim = sleeve.animate(
        [
          { transform: `translate3d(${direction * -10}%,0,0) rotate(${direction * -6}deg)`, opacity: 0.35 },
          { transform: "none", opacity: 1 },
        ],
        { duration: 445, easing: "cubic-bezier(.18,.8,.23,1)" },
      );
    };
    sleeve.decode().then(settle, settle);
  }

  function syncSpin() {
    const active = state === "playing" || state === "loading";
    const animate = active && musicVisible && !document.hidden && !reducedMQ.matches;
    root.dataset.playing = String(active);
    root.dataset.musicVisible = String(musicVisible && !document.hidden);
    if (animate) {
      grooves.style.willChange = "transform";
      spin?.play();
    } else {
      spin?.pause();
      grooves.style.willChange = "";
    }
  }

  /* ---- shelf (metrics cached on ResizeObserver for zero-thrash scrolling) ---- */

  const cards = Array.from(shelfRail.querySelectorAll<HTMLAnchorElement>("[data-book]"));
  let shelfTotal = cards.length;
  let shelfStepPx = 0;
  let shelfSize = 1;
  let shelfMaxScroll = 0;
  let shelfRangeText = "";
  let shelfTick = 0;

  function measureShelf() {
    shelfTotal = cards.length;
    if (cards.length > 1) {
      shelfStepPx = cards[1]!.offsetLeft - cards[0]!.offsetLeft;
    } else if (cards.length === 1) {
      const gap = parseFloat(getComputedStyle(shelfRail).columnGap || "0") || 0;
      shelfStepPx = cards[0]!.getBoundingClientRect().width + gap;
    } else {
      shelfStepPx = 0;
    }
    const gap = shelfStepPx ? parseFloat(getComputedStyle(shelfRail).columnGap || "0") || 0 : 0;
    shelfSize = shelfStepPx ? Math.max(1, Math.floor((shelfRail.clientWidth + gap + 1) / shelfStepPx)) : 1;
    shelfMaxScroll = Math.max(0, shelfRail.scrollWidth - shelfRail.clientWidth);
  }

  function shelfSync() {
    const left = shelfRail.scrollLeft;
    const first = shelfStepPx
      ? clamp(Math.round(left / shelfStepPx), 0, Math.max(0, shelfTotal - shelfSize))
      : 0;
    const last = Math.min(shelfTotal, first + shelfSize);
    const width = Math.max(2, String(shelfTotal).length);
    const nextText = !shelfTotal
      ? "0 books"
      : `${first + 1 === last ? pad(last, width) : `${pad(first + 1, width)}–${pad(last, width)}`} / ${pad(shelfTotal, width)}`;

    if (nextText !== shelfRangeText) {
      shelfRangeText = nextText;
      shelfRange.textContent = nextText;
    }
    const prevDisabled = left <= 1;
    const nextDisabled = left >= shelfMaxScroll - 1;
    if (shelfPrev.disabled !== prevDisabled) shelfPrev.disabled = prevDisabled;
    if (shelfNext.disabled !== nextDisabled) shelfNext.disabled = nextDisabled;
  }

  function shelfMove(direction: number) {
    if (!shelfStepPx) return;
    const pageWidth = shelfSize * shelfStepPx;
    const pages = Math.max(1, Math.ceil(shelfMaxScroll / pageWidth));
    const at = Math.round(shelfRail.scrollLeft / pageWidth);
    const target = Math.min(clamp(at + direction, 0, pages) * pageWidth, shelfMaxScroll);
    shelfRail.scrollTo({ left: target, behavior: motionAllowed() ? "smooth" : "auto" });
  }

  shelfPrev.addEventListener("click", () => shelfMove(-1), { signal });
  shelfNext.addEventListener("click", () => shelfMove(1), { signal });
  shelfRail.addEventListener("scrollend", shelfSync, { signal });
  shelfRail.addEventListener(
    "scroll",
    () => {
      if (shelfTick) return;
      shelfTick = requestAnimationFrame(() => {
        shelfTick = 0;
        shelfSync();
      });
    },
    { passive: true, signal },
  );
  const shelfObserver = new ResizeObserver(() => {
    measureShelf();
    shelfSync();
  });
  shelfObserver.observe(shelfRail);
  measureShelf();
  shelfSync();

  /* ---- controls ---- */

  tracksRoot.addEventListener(
    "click",
    (event) => {
      const target = event.target as Element | null;
      const pick = target?.closest<HTMLButtonElement>(".pick");
      if (!pick) return;
      const row = pick.closest<HTMLElement>("[data-track]");
      if (!row) return;
      const index = tracks.findIndex((track) => track.row === row);
      if (index >= 0) player.activate(index);
    },
    { signal },
  );

  trackPrev.addEventListener(
    "click",
    () => {
      if (page <= 0) return;
      page--;
      renderTracks(true);
    },
    { signal },
  );
  trackNext.addEventListener(
    "click",
    () => {
      if (page >= pageCount() - 1) return;
      page++;
      renderTracks(true);
    },
    { signal },
  );

  if (typeof grooves.animate === "function") {
    spin = grooves.animate(
      [{ rotate: "0deg" }, { rotate: "360deg" }],
      { duration: 14000, iterations: Infinity, easing: "linear" },
    );
    spin.pause();
  }

  // Pause vinyl and equalizer animations whenever #music is offscreen or hidden.
  const musicObserver =
    "IntersectionObserver" in window
      ? new IntersectionObserver(
          ([entry]) => {
            musicVisible = entry.isIntersecting;
            syncSpin();
          },
          { threshold: 0 },
        )
      : null;
  musicObserver?.observe(musicSection);
  document.addEventListener("visibilitychange", syncSpin, { signal });
  reducedMQ.addEventListener?.("change", syncSpin, { signal });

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
    syncSpin();

    if (changed) {
      page = Math.floor(current / TRACK_PAGE_SIZE);
      updateArt(previous < 0 ? 0 : Math.sign(current - previous));
      renderTracks();
    } else {
      markRows();
    }
  });

  signal.addEventListener(
    "abort",
    () => {
      unsubscribe();
      shelfObserver.disconnect();
      musicObserver?.disconnect();
      if (shelfTick) cancelAnimationFrame(shelfTick);
      sleeveAnim?.cancel();
      spin?.cancel();
      grooves.style.willChange = "";
    },
    { once: true },
  );
}
