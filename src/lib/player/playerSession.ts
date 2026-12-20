// Session storage is only needed when the document itself reloads.
export type PlayerState = "ready" | "playing" | "paused" | "loading" | "error" | "empty";

export type SavedTrack = {
  title: string;
  artist: string;
  cover: string;
  audio: string;
  href: string;
};

export type SavedSession = {
  track: SavedTrack;
  time: number;
  duration: number;
  started: boolean;
  at: number;
};

export type PlayerSnapshot = {
  track: SavedTrack;
  time: number;
  duration: number;
  state: PlayerState;
  index: number;
  queueLength: number;
};

export type LivePlayerApi = {
  subscribe: (listener: (state: PlayerSnapshot) => void) => () => void;
  activate: (index: number) => void;
  play: () => void;
  pause: () => void;
  next: () => void;
  previous: () => void;
  seek: (seconds: number) => void;
};

// Bump when the saved track shape changes; stale sessions are simply ignored.
const KEY = "outside-player-v2";

export function mediaDuration(seconds: number) {
  return Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
}

export function clock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function readSession(): SavedSession | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<SavedSession>;
    const track = value.track as Partial<SavedTrack> | undefined;
    if (!value.started || !track) return null;
    if (!track.title || !track.artist || !track.audio || !track.href) return null;
    return {
      track: {
        title: track.title,
        artist: track.artist,
        cover: track.cover ?? "",
        audio: track.audio,
        href: track.href,
      },
      time: Number.isFinite(value.time) ? Math.max(0, Number(value.time)) : 0,
      duration: mediaDuration(Number(value.duration)),
      started: true,
      at: Number.isFinite(value.at) ? Number(value.at) : 0,
    };
  } catch {
    return null;
  }
}

export function saveSession(session: SavedSession): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session));
  } catch {}
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}
