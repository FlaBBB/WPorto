import { songs } from "../../data/outside";
import {
  mediaDuration,
  readSession,
  saveSession,
  type SavedTrack,
  type LivePlayerApi,
  type PlayerSnapshot,
  type PlayerState,
} from "./playerSession";

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

// The player outlives page visits. Never retain a page's rows or artwork here.
export function createMusicPlayer(audio: HTMLAudioElement): LivePlayerApi {
  const tracks: SavedTrack[] = songs.map(song => ({ ...song, audio: song.audio ?? "" }));
  let current = 0;
  let state: PlayerState = "ready";
  let hasStarted = false;
  let pendingSeek: { time: number; duration: number } | null = null;
  let resumeAfterPending = false;
  let switchingSource = false;
  let fallbackAbort: AbortController | null = null;
  let blobUrl: string | null = null;
  let blobFor: string | null = null;
  let lastSave = 0;
  const liveListeners = new Set<(state: PlayerSnapshot) => void>();

  function setState(next: PlayerState) {
    state = next;
    syncMediaState();
    publish();
  }

  function trackDuration() {
    return mediaDuration(audio.duration);
  }

  // Hosts that ignore Range requests give the media element no seekable range,
  // and assigning currentTime there snaps playback back to the start.
  function seekableOnSource(target: number) {
    if (target <= 0) return true;
    const track = tracks[current];
    if (blobUrl && blobFor === track?.audio) return true;
    const ranges = audio.seekable;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.end(i) > ranges.start(i) && target >= ranges.start(i) && target <= ranges.end(i)) {
        return true;
      }
    }
    return false;
  }

  function cancelFallback() {
    fallbackAbort?.abort();
    fallbackAbort = null;
    resumeAfterPending = false;
    switchingSource = false;
  }

  function releaseBlob() {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = null;
    blobFor = null;
  }

  function updateProgress() {
    if (pendingSeek != null) return;
    publish();
    persist();
  }

  function snapshot(): PlayerSnapshot {
    return {
      index: current,
      track: tracks[current]!,
      time: pendingSeek?.time ?? audio.currentTime,
      duration: pendingSeek?.duration ?? trackDuration(),
      state,
      queueLength: tracks.length,
    };
  }

  // A paused seek may be the final media event. Never drop the last position.
  function publish() {
    const value = snapshot();
    for (const listener of liveListeners) listener(value);
  }

  function persist(force = false) {
    if (!hasStarted || pendingSeek != null) return;
    const track = tracks[current];
    if (!track) return;
    const now = performance.now();
    if (!force && now - lastSave < 900) return;
    lastSave = now;
    saveSession({
      track,
      time: Number.isFinite(audio.currentTime) ? audio.currentTime : 0,
      duration: trackDuration(),
      started: true,
      at: Date.now(),
    });
  }

  function clearSource() {
    audio.pause();
    audio.removeAttribute("src");
    try {
      audio.load();
    } catch {}
  }

  function useSource(track: SavedTrack, restart: boolean) {
    const source = blobUrl && blobFor === track.audio ? blobUrl : track.audio;
    if (audio.getAttribute("src") !== source) {
      audio.pause();
      audio.src = source;
      return;
    }
    if (restart) audio.currentTime = 0;
  }

  function play() {
    const track = tracks[current];
    if (!track?.audio) {
      setState("empty");
      return;
    }
    hasStarted = true;
    useSource(track, false);
    if (audio.error) audio.load();
    setState("loading");
    persist(true);
    audio.play().catch(() => {
      if (state === "loading" && tracks[current] === track) {
        setState(audio.error ? "error" : "ready");
      }
    });
  }

  function pause() {
    resumeAfterPending = false;
    audio.pause();
    setState("paused");
    persist(true);
  }

  function select(index: number, autoplay: boolean) {
    const track = tracks[index];
    if (!track) return;
    const changed = index !== current;
    current = index;

    if (changed) {
      cancelFallback();
      pendingSeek = null;
      audio.pause();
      if (track.audio) {
        useSource(track, true);
        releaseBlob();
        setState("ready");
      } else {
        clearSource();
        releaseBlob();
        setState("empty");
      }
      updateMediaMeta(track);
    }

    if (hasStarted) persist(true);
    if (autoplay) {
      if (track.audio) play();
      else setState("empty");
    }
  }

  function step(direction: 1 | -1) {
    const total = tracks.length;
    for (let offset = 1; offset <= total; offset++) {
      const index = (current + direction * offset + total) % total;
      if (tracks[index]?.audio) {
        select(index, true);
        return;
      }
    }
  }

  function activate(index: number) {
    if (index === current) {
      if (!tracks[index]?.audio) {
        setState("empty");
        return;
      }
      if (audio.paused) play();
      else pause();
      return;
    }
    select(index, true);
  }

  function syncMediaState() {
    if (!("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.playbackState =
        state === "playing" || state === "loading" ? "playing" : "paused";
    } catch {}
  }

  function updateMediaMeta(track: SavedTrack) {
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

  function requestSeekableSource(target: number) {
    const track = tracks[current];
    const duration = trackDuration() || pendingSeek?.duration || 0;
    if (!track?.audio || !duration) return;
    const time = clamp(target, 0, duration);
    pendingSeek = { time, duration };
    publish();
    if (fallbackAbort) return;
    if (blobUrl && blobFor === track.audio) return;
    const controller = new AbortController();
    fallbackAbort = controller;
    const fetchTrack = track;
    fetch(fetchTrack.audio, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.blob();
      })
      .then((blob) => {
        if (controller.signal.aborted || tracks[current] !== fetchTrack) return;
        fallbackAbort = null;
        const url = URL.createObjectURL(blob);
        releaseBlob();
        blobUrl = url;
        blobFor = fetchTrack.audio;
        const wasPlaying = !audio.paused && !audio.ended;
        resumeAfterPending = wasPlaying;
        switchingSource = true;
        audio.pause();
        audio.preload = "metadata";
        audio.src = url;
        audio.load();
        setState(wasPlaying ? "loading" : "paused");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        fallbackAbort = null;
        if (tracks[current] !== fetchTrack) return;
        pendingSeek = null;
        updateProgress();
      });
  }

  function seekTo(seconds: number) {
    const length = trackDuration();
    if (!length) {
      if (pendingSeek) {
        const duration = pendingSeek.duration || 0;
        pendingSeek = {
          time: clamp(seconds, 0, duration || seconds),
          duration,
        };
        publish();
      }
      return;
    }
    const target = clamp(seconds, 0, length);
    if (!seekableOnSource(target)) {
      requestSeekableSource(target);
      return;
    }
    cancelFallback();
    pendingSeek = null;
    audio.currentTime = target;
    updateProgress();
    persist(true);
  }

  audio.addEventListener("loadedmetadata", () => {
    if (pendingSeek != null) {
      const length = trackDuration() || pendingSeek.time;
      const target = clamp(pendingSeek.time, 0, length);
      if (!seekableOnSource(target)) {
        switchingSource = false;
        requestSeekableSource(target);
        return;
      }
      audio.currentTime = target;
      pendingSeek = null;
    }
    switchingSource = false;
    updateProgress();
    if (resumeAfterPending) {
      resumeAfterPending = false;
      play();
    }
  });
  audio.addEventListener("durationchange", updateProgress);
  audio.addEventListener("timeupdate", () => {
    if (state === "loading" && !audio.paused && !audio.seeking) setState("playing");
    updateProgress();
  });
  audio.addEventListener("playing", () => setState("playing"));
  audio.addEventListener("play", () => {
    if (state !== "loading") setState("loading");
  });
  audio.addEventListener("waiting", () => {
    if (!audio.paused) setState("loading");
  });
  audio.addEventListener("ended", () => step(1));
  audio.addEventListener("pause", () => {
    if (switchingSource) return;
    if (audio.paused && !audio.ended && (state === "playing" || state === "loading")) setState("paused");
  });
  audio.addEventListener("error", () => {
    if (!audio.getAttribute("src")) return;
    setState("error");
  });
  window.addEventListener("pagehide", () => persist(true));

  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.setActionHandler("play", play);
      navigator.mediaSession.setActionHandler("pause", pause);
      navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
      navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
      navigator.mediaSession.setActionHandler("seekto", (details) => {
        if (details.seekTime == null) return;
        seekTo(details.seekTime);
      });
    } catch {}
  }

  const saved = readSession();
  let restored = false;
  if (saved) {
    const index = tracks.findIndex(
      (track) => track.audio === saved.track.audio || track.href === saved.track.href,
    );
    if (index >= 0) {
      current = index;
      hasStarted = true;
      restored = true;
      const track = tracks[current];
      if (track?.audio) {
        pendingSeek = saved;
        audio.preload = "metadata";
        audio.src = track.audio;
        audio.load();
      }
    }
  }

  const currentTrack = tracks[current] ?? tracks[0];
  if (currentTrack) {
    updateMediaMeta(currentTrack);
    setState(restored ? "paused" : currentTrack.audio ? "ready" : "empty");
  }

  return {
    subscribe(listener) {
      liveListeners.add(listener);
      listener(snapshot());
      return () => {
        liveListeners.delete(listener);
      };
    },
    activate,
    play,
    pause,
    next: () => step(1),
    previous: () => step(-1),
    seek: seekTo,
  };
}
