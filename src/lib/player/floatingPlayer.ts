/**
 * The floating player.
 *
 * Placement is fixed to the viewport, bottom-right by default. Dragging writes
 * a transform directly (1:1, no transition while the pointer is down) and only
 * commits a right/bottom anchor on release; the title/artwork, minimized cover,
 * and arrow keys share one clamp. The layout is per browser, the track session
 * is per tab.
 */

import {
  clock,
  mediaDuration,
  type LivePlayerApi,
  type PlayerSnapshot,
  type PlayerState,
  type SavedTrack,
} from "./playerSession";
import { EASE, motionAllowed } from "../motion/motion";
import { songThumb } from "../../data/outsideMedia";

const stateLabel: Record<PlayerState, string> = {
  ready: "Ready",
  playing: "Now playing",
  paused: "Paused",
  loading: "Loading",
  error: "Track unavailable",
  empty: "No audio",
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

function rubberBand(value: number, min: number, max: number) {
  if (value < min) return min + (value - min) * 0.18;
  if (value > max) return max + (value - max) * 0.18;
  return value;
}

type DockLayout = {
  right: number | null;
  bottom: number | null;
  minimized: boolean;
};

const LAYOUT_KEY = "outside-dock-layout-v2";
const DEFAULT: DockLayout = { right: null, bottom: null, minimized: true };

function readLayout(): DockLayout {
  try {
    const raw = localStorage.getItem(LAYOUT_KEY);
    if (!raw) return DEFAULT;
    const value = JSON.parse(raw) as Partial<DockLayout>;
    return {
      right: Number.isFinite(value.right) ? Number(value.right) : null,
      bottom: Number.isFinite(value.bottom) ? Number(value.bottom) : null,
      minimized: value.minimized === true,
    };
  } catch {
    return DEFAULT;
  }
}

function writeLayout(layout: DockLayout) {
  try {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout));
  } catch {}
}

export function mountFloatingPlayer(root: HTMLElement, api: LivePlayerApi) {
  const need = <T extends Element>(selector: string) => {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`Floating player: missing ${selector}`);
    return element;
  };

  const covers = Array.from(root.querySelectorAll<HTMLImageElement>("[data-dock-cover]"));
  const playButtons = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-dock-play]"));
  const fullPlay = need<HTMLButtonElement>("[data-dock-full] [data-dock-play]");
  const miniCover = need<HTMLButtonElement>("[data-dock-expand]");
  const miniProgress = need<HTMLElement>("[data-dock-mini-progress]");
  const miniFill = need<SVGElement>("[data-dock-mini-fill]");
  const title = need<HTMLElement>("[data-dock-title]");
  const artist = need<HTMLElement>("[data-dock-artist]");
  const state = need<HTMLElement>("[data-dock-state]");
  const live = need<HTMLElement>("[data-dock-live]");
  const previousButton = need<HTMLButtonElement>("[data-dock-prev]");
  const nextButton = need<HTMLButtonElement>("[data-dock-next]");
  const time = need<HTMLElement>("[data-dock-time]");
  const duration = need<HTMLElement>("[data-dock-duration]");
  const fill = need<HTMLElement>("[data-dock-fill]");
  const dot = need<HTMLElement>("[data-dock-dot]");
  const seek = need<HTMLInputElement>("[data-dock-seek]");
  const dragzone = need<HTMLElement>("[data-dock-dragzone]");
  const minimizeButton = need<HTMLButtonElement>("[data-dock-minimize]");

  const mobile = matchMedia("(max-width: 700px)");
  const openMusic = need<HTMLAnchorElement>("[data-dock-open]");
  const moveLabel = dragzone.getAttribute("aria-label")!;
  const moveTitle = dragzone.title;
  const moveDescription = miniCover.getAttribute("aria-description")!;
  function syncMode() {
    openMusic.href = mobile.matches ? "/outside/#m-music" : "/outside/#music";
    if (mobile.matches) {
      dragzone.removeAttribute("tabindex");
      dragzone.removeAttribute("aria-label");
      dragzone.removeAttribute("title");
      miniCover.removeAttribute("aria-description");
    } else {
      dragzone.tabIndex = 0;
      dragzone.setAttribute("aria-label", moveLabel);
      dragzone.title = moveTitle;
      miniCover.setAttribute("aria-description", moveDescription);
    }
  }
  syncMode();
  mobile.addEventListener("change", syncMode);

  const layout = readLayout();
  let right = layout.right;
  let bottom = layout.bottom;
  let minimized = layout.minimized;

  root.dataset.minimized = String(minimized);
  document.documentElement.classList.toggle("dock-minimized", minimized);
  if (right != null && bottom != null) {
    root.style.right = `${right}px`;
    root.style.bottom = `${bottom}px`;
  }

  let currentTrack: SavedTrack | null = null;
  let durationValue = 0;
  let lastTime = 0;
  let lastPosition = 0;
  let lastPercent = 0;
  let lastFillPosition = -1;
  let lastDashOffset = "";
  let lastAdvancing = false;
  let lastNavDisabled: boolean | undefined;
  let lastSeekDisabled: boolean | undefined;
  let lastAriaPercent = -1;
  let seekHeld = false;
  let resizeFrame = 0;

  function saveLayout() {
    writeLayout({ right, bottom, minimized });
  }

  function applyPosition(nextRight: number, nextBottom: number) {
    right = nextRight;
    bottom = nextBottom;
    root.style.right = `${right}px`;
    root.style.bottom = `${bottom}px`;
    saveLayout();
  }

  function clampPosition() {
    if (mobile.matches || right == null || bottom == null) return;
    const box = root.getBoundingClientRect();
    const maxRight = Math.max(8, innerWidth - box.width - 8);
    const maxBottom = Math.max(8, innerHeight - box.height - 8);
    const nextRight = clamp(right, 8, maxRight);
    const nextBottom = clamp(bottom, 8, maxBottom);
    if (nextRight !== right || nextBottom !== bottom) {
      right = nextRight;
      bottom = nextBottom;
      saveLayout();
    }
    root.style.right = `${right}px`;
    root.style.bottom = `${bottom}px`;
  }

  function showDock() {
    root.hidden = false;
    clampPosition();
    document.documentElement.classList.add("has-player-dock");
  }

  // On the phone the same album moves between the rail and the transport.
  // Both endpoints are measured, including any interrupted trip.
  let trip: Animation | undefined;
  const mini = need<HTMLElement>("[data-dock-mini]");
  const full = need<HTMLElement>("[data-dock-full]");
  const art = need<HTMLElement>(".dock-art");
  mobile.addEventListener("change", () => trip?.cancel());

  function setMinimized(next: boolean, focus = true) {
    const from = mobile.matches && motionAllowed() && !root.hidden && next !== minimized
      ? (minimized ? mini : art).getBoundingClientRect()
      : null;
    trip?.cancel();
    minimized = next;
    root.dataset.minimized = String(next);
    document.documentElement.classList.toggle("dock-minimized", next);
    if (next) {
      miniFill.classList.remove("advancing");
      lastAdvancing = false;
      const offset = String(100 - lastPercent);
      miniFill.style.strokeDashoffset = offset;
      lastDashOffset = offset;
    } else {
      fill.style.transform = `scaleX(${lastPosition})`;
      dot.style.transform = `translate3d(${lastPercent}%, 0, 0)`;
      lastFillPosition = lastPosition;
    }
    saveLayout();
    if (!root.hidden) clampPosition();
    if (focus) (next ? miniCover : fullPlay).focus({ preventScroll: true });
    if (from?.width && typeof root.animate === "function") {
      const target = next ? mini : full;
      const to = (next ? mini : art).getBoundingClientRect();
      const dx = from.left - to.left + (from.width - to.width) / 2;
      const dy = from.top - to.top + (from.height - to.height) / 2;
      const start = { transform: `translate3d(${dx}px,${dy}px,0)` };
      trip = target.animate(next ? [start, { transform: "none" }] : [
        { ...start, clipPath: "inset(36% 82% 15% 0)" },
        { transform: "none", clipPath: "inset(0)" },
      ], { duration: next ? 265 : 355, easing: EASE });
    }
  }

  function paint(
    nextState: PlayerState,
    track: SavedTrack,
    current: number,
    length: number,
    queueLength: number,
  ) {
    const changed = currentTrack?.audio !== track.audio || currentTrack?.title !== track.title;
    const active = nextState === "playing" || nextState === "loading";
    if (changed) {
      currentTrack = track;
      const thumb = songThumb(track.cover);
      for (const cover of covers) {
        if (cover.getAttribute("src") !== thumb) cover.src = thumb;
      }
      title.textContent = track.title;
      artist.textContent = track.artist;
      miniCover.setAttribute("aria-label", `Expand player: ${track.title} by ${track.artist}`);
      miniCover.title = `Expand player · ${track.title} - ${track.artist}`;
    }

    if (changed || root.dataset.state !== nextState) {
      state.textContent = stateLabel[nextState];
      root.dataset.state = nextState;
      root.dataset.playing = String(active);
      live.textContent = `${track.title} by ${track.artist}. ${stateLabel[nextState]}`;
      const playLabel = active ? "Pause" : nextState === "error" ? "Retry" : "Play";
      for (const button of playButtons) {
        button.setAttribute("aria-label", playLabel);
        button.title = playLabel;
        button.disabled = !track.audio;
      }
    }
    const navDisabled = queueLength <= 1;
    if (lastNavDisabled !== navDisabled) {
      lastNavDisabled = navDisabled;
      if (previousButton.disabled !== navDisabled) previousButton.disabled = navDisabled;
      if (nextButton.disabled !== navDisabled) nextButton.disabled = navDisabled;
    }

    const total = mediaDuration(length);
    durationValue = length > 0 ? total : 0;
    const seekDisabled = !durationValue || nextState === "error";
    if (lastSeekDisabled !== seekDisabled) {
      lastSeekDisabled = seekDisabled;
      if (seek.disabled !== seekDisabled) seek.disabled = seekDisabled;
    }
    const position = total > 0 ? clamp(current / total, 0, 1) : 0;
    const percent = position * 100;
    lastPosition = position;
    lastPercent = percent;
    const elapsed = clock(current);
    const durationText = total > 0 ? clock(total) : "--:--";
    const valueText = total > 0 ? `${elapsed} of ${durationText}` : "No audio";

    if (!minimized) {
      if (changed || position !== lastFillPosition) {
        lastFillPosition = position;
        fill.style.transform = `scaleX(${position})`;
        dot.style.transform = `translate3d(${percent}%, 0, 0)`;
      }
    } else {
      // Interpolate ordinary playback ticks only. Seeks and new songs snap into place.
      const advancing =
        !changed && nextState === "playing" && current > lastTime && current - lastTime < 0.5;
      if (lastAdvancing !== advancing) {
        lastAdvancing = advancing;
        miniFill.classList.toggle("advancing", advancing);
      }
      const dashOffset = String(100 - percent);
      if (lastDashOffset !== dashOffset) {
        lastDashOffset = dashOffset;
        miniFill.style.strokeDashoffset = dashOffset;
      }
    }
    lastTime = current;
    const roundedPercent = Math.round(percent);
    if (lastAriaPercent !== roundedPercent) {
      lastAriaPercent = roundedPercent;
      miniProgress.setAttribute("aria-valuenow", String(roundedPercent));
    }
    if (!seekHeld) {
      const nextSeek = String(Math.round(position * 1000));
      if (seek.value !== nextSeek) seek.value = nextSeek;
    }
    if (time.textContent !== elapsed) time.textContent = elapsed;
    if (duration.textContent !== durationText) duration.textContent = durationText;
    if (miniProgress.getAttribute("aria-valuetext") !== valueText) {
      miniProgress.setAttribute("aria-valuetext", valueText);
      seek.setAttribute("aria-valuetext", valueText);
    }
  }

  /* ---- direct manipulation ---- */

  function bindDrag(handle: HTMLElement, focusTarget: HTMLElement, onTap?: () => void) {
    let pointer = -1;
    let startX = 0;
    let startY = 0;
    let startRight = 0;
    let startBottom = 0;
    let width = 0;
    let height = 0;
    let dragging = false;
    let suppressClick = false;
    let moveFrame = 0;
    let pendingX = 0;
    let pendingY = 0;

    handle.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      if (mobile.matches) return;
      const box = root.getBoundingClientRect();
      pointer = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      startRight = innerWidth - box.right;
      startBottom = innerHeight - box.bottom;
      width = box.width;
      height = box.height;
      dragging = false;
      suppressClick = false;
      try {
        handle.setPointerCapture(pointer);
      } catch {}
      focusTarget.focus({ preventScroll: true });
    });

    handle.addEventListener("pointermove", (event) => {
      if (event.pointerId !== pointer) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!dragging && Math.hypot(dx, dy) < 3) return;
      if (!dragging) {
        dragging = true;
        root.dataset.dragging = "";
        root.style.willChange = "transform";
      }
      pendingX = dx;
      pendingY = dy;
      if (!moveFrame) {
        moveFrame = requestAnimationFrame(() => {
          moveFrame = 0;
          const maxRight = Math.max(8, innerWidth - width - 8);
          const maxBottom = Math.max(8, innerHeight - height - 8);
          const visualX = rubberBand(pendingX, startRight - maxRight, startRight - 8);
          const visualY = rubberBand(pendingY, startBottom - maxBottom, startBottom - 8);
          root.style.transform = `translate3d(${visualX}px, ${visualY}px, 0)`;
        });
      }
    });

    const finish = (event: PointerEvent, cancel: boolean) => {
      if (event.pointerId !== pointer) return;
      pointer = -1;
      if (moveFrame) {
        cancelAnimationFrame(moveFrame);
        moveFrame = 0;
      }
      root.style.willChange = "";
      if (!dragging) return;
      dragging = false;
      root.removeAttribute("data-dragging");
      root.style.transform = "";
      if (cancel) {
        suppressClick = true;
        window.setTimeout(() => (suppressClick = false), 0);
        return;
      }
      const maxRight = Math.max(8, innerWidth - width - 8);
      const maxBottom = Math.max(8, innerHeight - height - 8);
      const dx = clamp(event.clientX - startX, startRight - maxRight, startRight - 8);
      const dy = clamp(event.clientY - startY, startBottom - maxBottom, startBottom - 8);
      applyPosition(startRight - dx, startBottom - dy);
      suppressClick = true;
      window.setTimeout(() => (suppressClick = false), 0);
    };

    handle.addEventListener("pointerup", (event) => finish(event, false));
    handle.addEventListener("pointercancel", (event) => finish(event, true));
    handle.addEventListener("lostpointercapture", (event) => finish(event, true));
    handle.addEventListener("click", (event) => {
      if (suppressClick) {
        suppressClick = false;
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (onTap) {
        event.preventDefault();
        onTap();
      }
    });
  }

  function bindKeys(handle: HTMLElement) {
    handle.addEventListener("keydown", (event) => {
      if (mobile.matches) return;
      if (event.key === "Home") {
        event.preventDefault();
        right = bottom = null;
        root.style.removeProperty("right");
        root.style.removeProperty("bottom");
        saveLayout();
        return;
      }
      const step = event.shiftKey ? 48 : 12;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      const move = moves[event.key];
      if (!move) return;
      event.preventDefault();
      // Consecutive keys can arrive before the browser paints the previous move.
      const maxRight = Math.max(8, innerWidth - root.offsetWidth - 8);
      const maxBottom = Math.max(8, innerHeight - root.offsetHeight - 8);
      const rightNow = right ?? parseFloat(getComputedStyle(root).right);
      const bottomNow = bottom ?? parseFloat(getComputedStyle(root).bottom);
      applyPosition(
        clamp(rightNow - move[0], 8, maxRight),
        clamp(bottomNow - move[1], 8, maxBottom),
      );
    });
  }

  /* ---- shared controls ---- */

  minimizeButton.addEventListener("click", () => setMinimized(true));
  bindDrag(dragzone, dragzone);
  bindKeys(dragzone);
  bindDrag(miniCover, miniCover, () => setMinimized(false));
  bindKeys(miniCover);

  seek.addEventListener("pointerdown", () => {
    seekHeld = true;
  });
  seek.addEventListener("pointerup", () => {
    seekHeld = false;
  });
  seek.addEventListener("pointercancel", () => {
    seekHeld = false;
  });
  seek.addEventListener("change", () => {
    seekHeld = false;
  });
  seek.addEventListener("input", () => {
    if (durationValue <= 0) return;
    api.seek((Number(seek.value) / 1000) * durationValue);
  });

  window.addEventListener("resize", () => {
    if (root.hidden || resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      clampPosition();
    });
  }, { passive: true });

  api.subscribe((snapshot: PlayerSnapshot) => {
    paint(snapshot.state, snapshot.track, snapshot.time, snapshot.duration, snapshot.queueLength);
  });

  for (const button of playButtons) {
    button.addEventListener("click", () => {
      if (root.dataset.playing === "true") api.pause();
      else api.play();
    });
  }
  previousButton.addEventListener("click", api.previous);
  nextButton.addEventListener("click", api.next);
  showDock();
}
