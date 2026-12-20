/**
 * Outside lab: bounded collections and the preview player.
 *
 * The server renders every entry, so the page still has all of them without
 * this module. With it, the queue shows one fixed window of four rows and the
 * shelf snaps to measured pages. Adding a song or a book therefore adds a page,
 * never height, and the whole collection stays countable from its header.
 *
 * Audio is one element for the whole queue. A track without `preview` keeps the
 * artwork swap and leaves the transport pointing at its store link.
 */

export const TRACK_PAGE_SIZE = 4;

type PlayState = "ready" | "playing" | "paused" | "loading" | "error" | "empty";

type Track = {
  row: HTMLElement;
  pick: HTMLButtonElement;
  num: HTMLElement;
  name: HTMLElement;
  open: HTMLAnchorElement;
  title: string;
  artist: string;
  cover: string;
  preview: string;
  href: string;
};

const pad = (value: number, width: number) => String(value).padStart(width, "0");
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

function clock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function motionAllowed() {
  return !matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const applePreview = (track: Track) => track.preview.includes("itunes.apple.com");

export function mountOutsideLab(root: HTMLElement) {
  const need = <T extends Element>(selector: string) => {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`Outside lab: missing ${selector}`);
    return element;
  };

  const tracksRoot = need<HTMLElement>("[data-tracks]");
  const trackPrev = need<HTMLButtonElement>("[data-track-prev]");
  const trackNext = need<HTMLButtonElement>("[data-track-next]");
  const trackRange = need<HTMLElement>("[data-track-range]");

  const player = need<HTMLElement>("[data-player]");
  const audio = need<HTMLAudioElement>("[data-audio]");
  const record = need<HTMLAnchorElement>("[data-record]");
  const sleeve = need<HTMLImageElement>("[data-sleeve]");
  const grooves = need<HTMLElement>("[data-grooves]");
  const playButton = need<HTMLButtonElement>("[data-play]");
  const previousButton = need<HTMLButtonElement>("[data-prev]");
  const nextButton = need<HTMLButtonElement>("[data-next]");
  const seek = need<HTMLInputElement>("[data-seek]");
  const fill = need<HTMLElement>("[data-fill]");
  const dot = need<HTMLElement>("[data-dot]");
  const elapsed = need<HTMLElement>("[data-time]");
  const duration = need<HTMLElement>("[data-duration]");
  const stateLabel = need<HTMLElement>("[data-state-label]");
  const nowTitle = need<HTMLElement>("[data-now-title]");
  const nowArtist = need<HTMLElement>("[data-now-artist]");
  const sourceNote = need<HTMLElement>("[data-source-note]");
  const fullLink = need<HTMLAnchorElement>("[data-full]");

  const shelfRail = need<HTMLElement>("[data-shelf]");
  const shelfPrev = need<HTMLButtonElement>("[data-shelf-prev]");
  const shelfNext = need<HTMLButtonElement>("[data-shelf-next]");
  const shelfRange = need<HTMLElement>("[data-shelf-range]");

  const labCount = need<HTMLElement>("[data-lab-count]");
  const addTracks = need<HTMLButtonElement>("[data-add-tracks]");
  const addBooks = need<HTMLButtonElement>("[data-add-books]");
  const resetButton = need<HTMLButtonElement>("[data-reset]");

  // The originals, captured before the lab makes copies. Stress copies must
  // never become the source for the next round.
  const originalTrackRows = Array.from(tracksRoot.querySelectorAll<HTMLElement>("[data-track]"));
  const originalBookRows = Array.from(shelfRail.querySelectorAll<HTMLAnchorElement>("[data-book]"));

  let tracks: Track[] = [];
  let page = 0;
  let current = 0;
  let artRevision = 0;
  let spin: Animation | undefined;
  let seekHeld = false;

  const stateCopy: Record<PlayState, string> = {
    ready: "Ready",
    playing: "Now playing",
    paused: "Paused",
    loading: "Loading preview",
    error: "Preview unavailable",
    empty: "No preview set",
  };

  function setState(state: PlayState) {
    player.dataset.state = state;
    const active = state === "playing" || state === "loading";
    player.dataset.playing = String(active);
    root.dataset.playing = player.dataset.playing;
    stateLabel.textContent = stateCopy[state];

    const track = tracks[current];
    const hasPreview = Boolean(track?.preview);
    sourceNote.textContent =
      state === "error"
        ? "Preview failed"
        : !hasPreview
          ? "No preview"
          : applePreview(track!)
            ? "30s Apple Music preview"
            : "Preview";
    playButton.disabled = !hasPreview;
    seek.disabled = !hasPreview;

    if (spin && active && hasPreview) spin.play();
    else spin?.pause();

    syncPlayLabel();
    syncMediaState();
  }

  function syncPlayLabel() {
    const track = tracks[current];
    if (!track) return;
    const on = player.dataset.state === "playing" || player.dataset.state === "loading";
    const action = on ? "Pause" : "Play";
    playButton.setAttribute("aria-label", track.preview ? `${action} preview` : "Preview unavailable");
    track.pick.setAttribute(
      "aria-label",
      track.preview
        ? `${action} preview of ${track.title} by ${track.artist}`
        : `Preview unavailable for ${track.title}`,
    );
  }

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
          preview: row.dataset.preview ?? "",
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

    const anyPreview = tracks.some((track) => track.preview);
    previousButton.disabled = !anyPreview;
    nextButton.disabled = !anyPreview;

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
    const on = player.dataset.state === "playing" || player.dataset.state === "loading";
    tracks.forEach((track, index) => {
      const isCurrent = index === current;
      track.row.toggleAttribute("data-current", isCurrent);
      if (isCurrent) track.row.setAttribute("aria-current", "true");
      else track.row.removeAttribute("aria-current");
      track.pick.setAttribute(
        "aria-label",
        track.preview
          ? `${isCurrent && on ? "Pause" : "Play"} preview of ${track.title} by ${track.artist}`
          : `Preview unavailable for ${track.title}`,
      );
    });
    syncPlayLabel();
  }

  function updateNow(track: Track) {
    nowTitle.textContent = track.title;
    nowArtist.textContent = track.artist;
    fullLink.href = track.href;
    fullLink.textContent = track.preview ? "Full track ↗" : "Open on Apple Music ↗";
    fullLink.setAttribute("aria-label", `Open ${track.title} by ${track.artist} on Apple Music`);
    updateMediaMeta(track);
  }

  function updateArt(direction: number) {
    const track = tracks[current];
    if (!track) return;
    record.href = track.href;
    record.setAttribute("aria-label", `Open ${track.title} by ${track.artist} on Apple Music`);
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

  function resetProgress() {
    fill.style.transform = "scaleX(0)";
    dot.style.left = "0%";
    seek.value = "0";
    elapsed.textContent = "0:00";
    const track = tracks[current];
    duration.textContent = track ? (applePreview(track) ? "0:30" : "—:—") : "—:—";
  }

  function updateProgress() {
    const length = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    const position = length ? clamp(audio.currentTime / length, 0, 1) : 0;
    fill.style.transform = `scaleX(${position})`;
    dot.style.left = `${position * 100}%`;
    if (!seekHeld) seek.value = String(Math.round(position * 1000));
    const now = clock(audio.currentTime);
    if (elapsed.textContent !== now) elapsed.textContent = now;
    const track = tracks[current];
    const total = length
      ? clock(length)
      : track?.preview
        ? applePreview(track)
          ? "0:30"
          : "—:—"
        : "—:—";
    if (duration.textContent !== total) duration.textContent = total;
    seek.setAttribute("aria-valuetext", `${now} of ${total}`);
  }

  function clearSource() {
    audio.pause();
    audio.removeAttribute("src");
    try {
      audio.load();
    } catch {}
    resetProgress();
  }

  function useSource(track: Track, restart: boolean) {
    if (audio.getAttribute("src") !== track.preview) {
      audio.pause();
      audio.src = track.preview;
      resetProgress();
      return;
    }
    if (restart) {
      audio.currentTime = 0;
      resetProgress();
    }
  }

  function play() {
    const track = tracks[current];
    if (!track?.preview) {
      setState("empty");
      return;
    }
    useSource(track, false);
    setState("loading");
    audio.play().catch(() => {
      if (player.dataset.state === "loading") setState("ready");
    });
  }

  function pause() {
    audio.pause();
    setState("paused");
  }

  function select(index: number, autoplay: boolean) {
    const track = tracks[index];
    if (!track) return;
    const changed = index !== current;
    const direction = index < current ? -1 : 1;
    current = index;

    const nextPage = Math.floor(current / TRACK_PAGE_SIZE);
    if (nextPage !== page) {
      page = nextPage;
      renderTracks();
    }

    if (changed) {
      audio.pause();
      if (track.preview) {
        useSource(track, true);
        setState("ready");
      } else {
        clearSource();
        setState("empty");
      }
      updateArt(direction);
      updateNow(track);
    }

    renderTracks();
    if (autoplay) {
      if (track.preview) play();
      else setState("empty");
    }
  }

  function step(direction: 1 | -1) {
    const total = tracks.length;
    for (let offset = 1; offset <= total; offset++) {
      const index = (current + direction * offset + total) % total;
      if (tracks[index]?.preview) {
        select(index, true);
        return;
      }
    }
  }

  function activate(index: number) {
    if (index === current) {
      if (!tracks[index]?.preview) {
        setState("empty");
        return;
      }
      if (audio.paused) play();
      else pause();
      return;
    }
    select(index, true);
  }

  function refreshTracks() {
    tracks = collect();
    page = clamp(page, 0, pageCount() - 1);
    if (current >= tracks.length) current = 0;
    renderTracks();
  }

  function syncMediaState() {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.playbackState =
        player.dataset.state === "playing" || player.dataset.state === "loading" ? "playing" : "paused";
    } catch {}
  }

  function updateMediaMeta(track: Track) {
    if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: "Outside work",
        artwork: [{ src: new URL(track.cover, location.href).href, sizes: "680x680", type: "image/webp" }],
      });
    } catch {}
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
  new ResizeObserver(shelfSync).observe(shelfRail);
  shelfSync();

  /* ---- controls ---- */

  tracksRoot.addEventListener("click", (event) => {
    const target = event.target as Element | null;
    const pick = target?.closest<HTMLButtonElement>(".pick");
    if (!pick) return;
    const row = pick.closest<HTMLElement>("[data-track]");
    if (!row) return;
    const index = tracks.findIndex((track) => track.row === row);
    if (index >= 0) activate(index);
  });

  playButton.addEventListener("click", () => {
    if (audio.paused) play();
    else pause();
  });
  previousButton.addEventListener("click", () => step(-1));
  nextButton.addEventListener("click", () => step(1));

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

  seek.addEventListener("pointerdown", () => {
    seekHeld = true;
  });
  seek.addEventListener("pointerup", () => {
    seekHeld = false;
  });
  seek.addEventListener("change", () => {
    seekHeld = false;
  });
  seek.addEventListener("input", () => {
    const length = audio.duration;
    if (!Number.isFinite(length) || length <= 0) return;
    audio.currentTime = (Number(seek.value) / 1000) * length;
    updateProgress();
  });

  audio.addEventListener("loadedmetadata", updateProgress);
  audio.addEventListener("durationchange", updateProgress);
  audio.addEventListener("timeupdate", updateProgress);
  audio.addEventListener("playing", () => setState("playing"));
  audio.addEventListener("play", () => {
    if (player.dataset.state !== "loading") setState("loading");
  });
  audio.addEventListener("waiting", () => {
    if (!audio.paused) setState("loading");
  });
  audio.addEventListener("ended", () => step(1));
  audio.addEventListener("pause", () => {
    if (!audio.ended && player.dataset.state === "playing") setState("paused");
  });
  audio.addEventListener("error", () => {
    if (!audio.getAttribute("src")) return;
    setState("error");
  });

  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.setActionHandler("play", play);
      navigator.mediaSession.setActionHandler("pause", pause);
      navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
      navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
      navigator.mediaSession.setActionHandler("seekto", (details) => {
        if (details.seekTime == null) return;
        const length = audio.duration;
        audio.currentTime = Number.isFinite(length) ? clamp(details.seekTime, 0, length) : details.seekTime;
        updateProgress();
      });
    } catch {}
  }

  if (typeof grooves.animate === "function") {
    spin = grooves.animate(
      [{ rotate: "0deg" }, { rotate: "360deg" }],
      { duration: 14000, iterations: Infinity, easing: "linear" },
    );
    spin.pause();
  }
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener?.("change", (event) => {
    if (event.matches) spin?.pause();
    else if (player.dataset.state === "playing" || player.dataset.state === "loading") spin?.play();
  });

  /* ---- lab controls ---- */

  function copyMark(node: HTMLElement, host: HTMLElement) {
    const mark = document.createElement("span");
    mark.className = "copy-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = "copy";
    host.append(mark);
    node.dataset.copy = "";
  }

  function addTrackCopies(count: number) {
    for (let index = 0; index < count; index++) {
      const source = originalTrackRows[index % Math.max(1, originalTrackRows.length)];
      if (!source) return;
      const clone = source.cloneNode(true) as HTMLElement;
      clone.removeAttribute("hidden");
      clone.removeAttribute("data-current");
      clone.removeAttribute("aria-current");
      clone.querySelectorAll("button").forEach((button) => (button.disabled = false));
      const thumb = clone.querySelector<HTMLElement>(".thumb");
      if (thumb) copyMark(clone, thumb);
      tracksRoot.append(clone);
    }
  }

  function addBookCopies(count: number) {
    for (let index = 0; index < count; index++) {
      const source = originalBookRows[index % Math.max(1, originalBookRows.length)];
      if (!source) return;
      const clone = source.cloneNode(true) as HTMLAnchorElement;
      copyMark(clone, clone);
      shelfRail.append(clone);
    }
  }

  const shelfController = {
    reset() {
      shelfRail.scrollTo({ left: 0, behavior: "auto" });
      shelfSync();
    },
    count: () => shelfCards().length,
  };

  function updateLabCount() {
    const songCount = tracks.length;
    const bookCount = shelfController.count();
    labCount.textContent = `${songCount} ${songCount === 1 ? "track" : "tracks"} · ${bookCount} ${
      bookCount === 1 ? "book" : "books"
    }`;
  }

  addTracks.addEventListener("click", () => {
    addTrackCopies(8);
    refreshTracks();
    updateLabCount();
  });

  addBooks.addEventListener("click", () => {
    addBookCopies(8);
    shelfSync();
    updateLabCount();
  });

  resetButton.addEventListener("click", () => {
    audio.pause();
    clearSource();
    current = 0;
    page = 0;
    tracksRoot.querySelectorAll("[data-copy]").forEach((node) => node.remove());
    shelfRail.querySelectorAll("[data-copy]").forEach((node) => node.remove());
    refreshTracks();
    shelfController.reset();
    updateLabCount();
    if (tracks[0]) {
      updateArt(0);
      updateNow(tracks[0]);
      setState(tracks[0].preview ? "ready" : "empty");
    }
  });

  /* ---- start ---- */

  tracks = collect();
  tracks.forEach((track) => {
    track.pick.disabled = false;
  });
  renderTracks();
  if (tracks[0]) {
    updateArt(0);
    updateNow(tracks[0]);
    setState(tracks[0].preview ? "ready" : "empty");
  }
  resetProgress();
  updateLabCount();
}
