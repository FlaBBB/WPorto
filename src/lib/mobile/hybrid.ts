/**
 * Mobile HYBRID behaviour.
 *
 * Mounted by the shell on first load and after every Swup swap with the page's
 * AbortSignal. Everything is scoped to the mobile components (`.m-page`,
 * `#m-chrome`, article navigation); the desktop pages keep their own
 * scripts. The persistent `musicPlayer` is passed in so the cobalt index and
 * the Outside sleeves drive the same audio element across navigations.
 */
import { motionAllowed } from "../motion/motion";
import { songThumb } from "../../data/outsideMedia";
import type { LivePlayerApi, PlayerSnapshot, PlayerState } from "../player/playerSession";
import { changeRows, mountIndexPull, mountPrintMotion, turnPage } from "./printMotion";
import { mountMobileOutside } from "./outside";
import { mountIndexPreview } from "./indexPreview";
import { mountLoupe } from "./loupe";

const MOBILE_QUERY = "(max-width: 700px)";

type OverlayConfig = {
  overlay: HTMLElement;
  triggers: HTMLElement[];
  closes: HTMLElement[];
  inert: () => (HTMLElement | null)[];
  beforeOpen?: (trigger: HTMLElement) => void;
  onOpen?: () => void;
};

function setupOverlay(cfg: OverlayConfig, mq: MediaQueryList, signal: AbortSignal) {
  let open = false;
  let returning: Animation | undefined;
  let lastFocus: HTMLElement | null = null;
  const inerted = new Set<HTMLElement>();

  const applyInert = (on: boolean) => {
    if (on) {
      for (const el of cfg.inert()) {
        if (!el || el === cfg.overlay || cfg.overlay.contains(el)) continue;
        if (!el.hasAttribute("inert")) {
          el.setAttribute("inert", "");
          inerted.add(el);
        }
      }
    } else {
      for (const el of inerted) el.removeAttribute("inert");
      inerted.clear();
    }
  };

  const focusables = () =>
    [...cfg.overlay.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
    )].filter((el) => el.getClientRects().length > 0 && !el.hasAttribute("hidden"));

  const show = (trigger?: HTMLElement | null) => {
    if (open || !mq.matches) return;
    open = true;
    returning = undefined;
    cfg.overlay.removeAttribute("data-returning");
    lastFocus = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    if (trigger) cfg.beforeOpen?.(trigger);
    cfg.overlay.classList.add("is-open");
    cfg.onOpen?.();
    applyInert(true);
    for (const el of cfg.triggers) el.setAttribute("aria-expanded", "true");
    const first =
      cfg.overlay.querySelector<HTMLElement>("[data-m-index-close], [data-m-toc-close]") ?? focusables()[0];
    first?.focus({ preventScroll: true });
  };

  const finishClose = (restoreFocus: boolean) => {
    returning = undefined;
    cfg.overlay.removeAttribute("data-returning");
    applyInert(false);
    if (restoreFocus) lastFocus?.focus({ preventScroll: true });
  };

  const hide = (restoreFocus = true) => {
    if (!open) {
      if (returning && !restoreFocus) finishClose(false);
      return;
    }
    open = false;
    cfg.overlay.classList.remove("is-open");
    for (const el of cfg.triggers) el.setAttribute("aria-expanded", "false");
    if (location.hash === `#${cfg.overlay.id}`) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    // Keep the dialog painted even on engines that drop display transitions.
    // Release the article and its focus only once the panel reaches the icon.
    if (restoreFocus && cfg.overlay.id === "m-index") {
      cfg.overlay.setAttribute("data-returning", "");
      const exit = cfg.overlay.getAnimations().find(a =>
        a instanceof CSSTransition && a.transitionProperty === "clip-path");
      if (exit) {
        returning = exit;
        const settle = () => { if (returning === exit) finishClose(mq.matches); };
        void exit.finished.then(settle, settle);
        return;
      }
    }
    finishClose(restoreFocus);
  };

  mq.addEventListener("change", () => { if (!mq.matches) hide(false); }, { signal });
  // A native Back visit can restore the exact DOM left in the page cache.
  window.addEventListener("pagehide", () => hide(false), { signal });

  for (const el of cfg.triggers) {
    el.setAttribute("aria-expanded", "false");
    el.addEventListener("click", (event) => {
      if (!mq.matches) return;
      event.preventDefault();
      show(el);
    }, { signal });
  }

  for (const el of cfg.closes) {
    el.addEventListener("click", (event) => {
      if (!mq.matches) return;
      event.preventDefault();
      hide();
    }, { signal });
  }

  cfg.overlay.addEventListener("click", (event) => {
    if (event.target === cfg.overlay) {
      hide();
      return;
    }
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
    if (!link) return;
    if (link.closest("[data-m-index-close], [data-m-toc-close]")) return;
    // Keep the index painted until the selected row takes over. Swup discards it during
    // content replacement, and native navigation closes it on pagehide.
    if (link.matches("[data-m-index-item]")) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (link.pathname !== location.pathname) return;
      event.preventDefault();
      hide();
      return;
    }
    if (link.matches("[data-m-toc-link]")) {
      // Keep the jump instant on a 30k px article: the shell's smooth local-jump
      // listener sits on document, so stop this hash click before it reaches it.
      event.stopPropagation();
    }
    hide(false);
  }, { signal });

  document.addEventListener("keydown", (event) => {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      hide();
      return;
    }
    if (event.key !== "Tab") return;
    const list = focusables();
    if (!list.length) return;
    const first = list[0]!;
    const last = list[list.length - 1]!;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !cfg.overlay.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !cfg.overlay.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }, { signal });

  signal.addEventListener("abort", () => {
    finishClose(false);
    open = false;
  }, { once: true });

  return { show, hide };
}

function mountChromeAudio(player: LivePlayerApi, signal: AbortSignal) {
  const root = document.querySelector<HTMLElement>("[data-m-audio]");
  if (!root) return;

  const cover = root.querySelector<HTMLImageElement>("[data-m-audio-cover]");
  const stateEl = root.querySelector<HTMLElement>("[data-m-audio-state]");
  const title = root.querySelector<HTMLElement>("[data-m-audio-title]");
  const artist = root.querySelector<HTMLElement>("[data-m-audio-artist]");
  const toggle = root.querySelector<HTMLButtonElement>("[data-m-audio-toggle]");
  const next = root.querySelector<HTMLButtonElement>("[data-m-audio-next]");

  const labels: Record<PlayerState, string> = {
    ready: "Ready",
    playing: "Now playing",
    paused: "Paused",
    loading: "Loading",
    error: "Track unavailable",
    empty: "No audio",
  };
  let currentState: PlayerState = "ready";
  let lastActive: boolean | undefined;
  let lastAudio: string | undefined;
  let lastCover: string | undefined;
  let lastTitle: string | undefined;
  let lastArtist: string | undefined;
  let lastState: PlayerState | undefined;
  let lastNextDisabled: boolean | undefined;

  const paint = (snap: PlayerSnapshot) => {
    currentState = snap.state;
    const active = snap.state !== "ready" && snap.state !== "empty";
    if (lastActive !== active) {
      lastActive = active;
      if (root.hidden !== !active) root.hidden = !active;
    }
    if (!active) return;

    const track = snap.track;
    const trackKey = `${track.audio}\0${track.title}\0${track.artist}\0${track.cover}`;
    if (lastAudio !== trackKey) {
      lastAudio = trackKey;
      const thumb = songThumb(track.cover);
      if (cover && lastCover !== thumb) {
        lastCover = thumb;
        if (cover.getAttribute("src") !== thumb) cover.src = thumb;
      }
      if (title && lastTitle !== track.title) {
        lastTitle = track.title;
        if (title.textContent !== track.title) title.textContent = track.title;
      }
      if (artist && lastArtist !== track.artist) {
        lastArtist = track.artist;
        if (artist.textContent !== track.artist) artist.textContent = track.artist;
      }
    }
    if (lastState !== snap.state) {
      lastState = snap.state;
      const label = labels[snap.state];
      if (stateEl && stateEl.textContent !== label) stateEl.textContent = label;
      const playing = snap.state === "playing" || snap.state === "loading";
      if (toggle) {
        const action = playing ? "Pause" : snap.state === "error" ? "Retry" : "Play";
        if (toggle.getAttribute("aria-label") !== action) toggle.setAttribute("aria-label", action);
        const playingStr = String(playing);
        if (toggle.dataset.playing !== playingStr) toggle.dataset.playing = playingStr;
      }
    }
    const nextDisabled = snap.queueLength <= 1;
    if (next && lastNextDisabled !== nextDisabled) {
      lastNextDisabled = nextDisabled;
      if (next.disabled !== nextDisabled) next.disabled = nextDisabled;
    }
  };

  const unsubscribe = player.subscribe(paint);
  signal.addEventListener("abort", unsubscribe, { once: true });

  toggle?.addEventListener("click", () => {
    if (currentState === "playing" || currentState === "loading") player.pause();
    else player.play();
  }, { signal });
  next?.addEventListener("click", () => player.next(), { signal });
}

function mountDetailsGroup(root: HTMLElement, selector: string, signal: AbortSignal) {
  for (const details of root.querySelectorAll<HTMLDetailsElement>(selector)) {
    const summary = details.querySelector("summary")!;
    // Native name grouping still works without JS. When a taller item above
    // closes, compensate before paint so the tapped row stays under the thumb.
    summary.addEventListener("click", () => {
      if (details.open) return;
      const previous = root.querySelector<HTMLDetailsElement>(selector + "[open]");
      if (!previous) return;
      const top = summary.getBoundingClientRect().top;
      previous.setAttribute("data-switching", "");
      previous.open = false;
      const shift = summary.getBoundingClientRect().top - top;
      previous.removeAttribute("data-switching");
      if (shift) window.scrollBy({ top: shift, behavior: "instant" });
    }, { signal });

    details.addEventListener("toggle", () => {
      if (!details.open || !summary.getClientRects().length) return;
      // Measure the child, not the still-expanding details clip. For tall
      // demos keep the heading in reach instead of scrolling past it.
      const content = details.querySelector(".m-demo, .m-job-note")!;
      const reserve = document.documentElement.matches(".has-player-dock:not(.dock-minimized)") ? 136 : 24;
      const overflow = content.getBoundingClientRect().bottom - innerHeight + reserve;
      const distance = Math.min(overflow, summary.getBoundingClientRect().top - 12);
      if (distance > 0) window.scrollBy({ top: distance, behavior: motionAllowed() ? "smooth" : "instant" });
    }, { signal });
  }
}

function mountWork(root: HTMLElement, signal: AbortSignal) {
  // Shared project URLs target desktop chapters, hidden at phone widths.
  const followProject = () => {
    if (!location.hash || !matchMedia(MOBILE_QUERY).matches) return;
    const heading = document.getElementById("m-" + location.hash.slice(1));
    if (!heading || !root.contains(heading) || !heading.matches(".m-project h2, .m-more")) return;
    heading.scrollIntoView({ block: "start", behavior: "instant" });
  };
  window.addEventListener("hashchange", followProject, { signal });
  requestAnimationFrame(() => {
    if (!signal.aborted) followProject();
  });

  root.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const sqlButton = target.closest<HTMLButtonElement>("[data-m-sql]");
    if (sqlButton) {
      const demo = sqlButton.closest<HTMLElement>(".m-demo");
      if (!demo || sqlButton.getAttribute("aria-pressed") === "true") return;
      demo.querySelectorAll<HTMLButtonElement>("[data-m-sql]").forEach((button) => {
        button.setAttribute("aria-pressed", String(button === sqlButton));
      });
      const outcome = demo.querySelector<HTMLElement>("[data-m-outcome]");
      const note = demo.querySelector<HTMLElement>("[data-m-note]");
      if (outcome) outcome.textContent = sqlButton.dataset.outcome ?? "";
      if (note) note.textContent = sqlButton.dataset.note ?? "";
      turnPage(demo.querySelector(".m-result"), sqlButton.dataset.mSql === "after" ? 1 : -1);
      return;
    }

    const captionButton = target.closest<HTMLButtonElement>("[data-m-caption-next]");
    if (captionButton) {
      let samples: { original: string; caption: string }[] = [];
      try {
        samples = JSON.parse(captionButton.dataset.samples || "[]");
      } catch {
        samples = [];
      }
      if (!samples.length) return;
      const step = (Number(captionButton.dataset.index ?? "0") + 1) % samples.length;
      captionButton.dataset.index = String(step);
      const demo = captionButton.closest<HTMLElement>(".m-demo");
      const caption = demo?.querySelector<HTMLElement>("[data-m-caption]");
      const original = demo?.querySelector<HTMLElement>("[data-m-original]");
      if (caption) caption.textContent = samples[step]!.caption;
      if (original) original.textContent = samples[step]!.original;
      turnPage(caption?.parentElement ?? null);
      return;
    }

    const chainButton = target.closest<HTMLButtonElement>("[data-m-chain-next]");
    if (chainButton) {
      let words: string[] = [];
      let suffixes: string[] = [];
      try {
        words = JSON.parse(chainButton.dataset.words || "[]");
        suffixes = JSON.parse(chainButton.dataset.suffixes || "[]");
      } catch {
        words = [];
        suffixes = [];
      }
      if (!words.length) return;
      const step = (Number(chainButton.dataset.index ?? "0") + 1) % words.length;
      chainButton.dataset.index = String(step);
      const demo = chainButton.closest<HTMLElement>(".m-demo");
      const chain = demo?.querySelector<HTMLElement>("[data-m-chain]");
      const note = demo?.querySelector<HTMLElement>("[data-m-chain-note]");
      const label = chainButton.querySelector<HTMLElement>("span");
      if (chain) chain.textContent = words.slice(0, step + 1).join(" → ");
      if (note) {
        note.textContent =
          step === words.length - 1 ? "Two turns complete." : `Next word starts with “${suffixes[step]}”.`;
      }
      if (label) label.textContent = step === words.length - 1 ? "Start again" : "Next word";
      turnPage(chain?.parentElement ?? null, step === 0 ? -1 : 1);
    }
  }, { signal });

  root.addEventListener("change", (event) => {
    const input = event.target instanceof HTMLInputElement ? event.target : null;
    if (!input || !input.matches("[data-m-check]")) return;
    const demo = input.closest<HTMLElement>(".m-demo");
    if (!demo) return;
    const inputs = [...demo.querySelectorAll<HTMLInputElement>("[data-m-check]")];
    const open = inputs.filter((item) => !item.checked).length;
    const output = demo.querySelector<HTMLElement>("[data-m-check-out]");
    if (output) output.textContent = open ? `${open} open · Remind the agent` : "All done · Allow stop";
    turnPage(output, input.checked ? 1 : -1);
  }, { signal });
}

function mountChallenges(root: HTMLElement, signal: AbortSignal) {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-m-filter]")];
  const challenges = [...root.querySelectorAll<HTMLElement>("[data-m-challenge]")];
  const out = root.querySelector<HTMLElement>("[data-m-filter-count]");

  const apply = (filter: string) => {
    buttons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.mFilter === filter));
    });
    let visible = 0;
    for (const challenge of challenges) {
      const show = filter === "All" || challenge.dataset.cat === filter;
      challenge.hidden = !show;
      if (show) visible += 1;
    }
    if (out) out.textContent = `${visible} of ${challenges.length}`;
  };

  const choose = (button: HTMLButtonElement) => {
    if (button.getAttribute("aria-pressed") !== "true") {
      changeRows(challenges, () => apply(button.dataset.mFilter ?? "All"));
    }
  };
  for (const [i, button] of buttons.entries()) {
    button.addEventListener("click", () => choose(button), { signal });
    button.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const index = i + (e.key === "ArrowRight" ? 1 : -1);
      const next = buttons[(index + buttons.length) % buttons.length]!;
      next.focus({ preventScroll: true });
      choose(next);
    }, { signal });
  }

  // Treat the existing category names as a single track. Keep native taps
  // and page scrolling until a horizontal gesture actually starts.
  const group = root.querySelector<HTMLElement>(".m-filters")!;
  let start: PointerEvent | null = null;
  let edges: number[] = [];
  group.addEventListener("pointerdown", (e) => {
    if (e.isPrimary && e.button === 0) start = e;
  }, { signal });
  group.addEventListener("pointermove", (e) => {
    if (start?.pointerId !== e.pointerId) return;
    if (!edges.length) {
      const dx = Math.abs(e.clientX - start.clientX);
      if (dx < 7) return;
      if (Math.abs(e.clientY - start.clientY) > dx) {
        start = null;
        return;
      }
      edges = buttons.map(button => button.getBoundingClientRect().right);
      group.setPointerCapture(e.pointerId);
      group.setAttribute("data-scrubbing", "");
    }
    const index = edges.findIndex(right => e.clientX <= right);
    choose(buttons[index < 0 ? buttons.length - 1 : index]!);
  }, { signal });
  const end = (e: PointerEvent) => {
    if (start?.pointerId !== e.pointerId) return;
    start = null;
    edges = [];
    group.removeAttribute("data-scrubbing");
  };
  group.addEventListener("pointerup", end, { signal });
  group.addEventListener("pointercancel", end, { signal });
  group.addEventListener("lostpointercapture", (e) => {
    if (e.target === group) end(e);
  }, { signal });
}

function mountWriting(root: HTMLElement, signal: AbortSignal) {
  const input = root.querySelector<HTMLInputElement>("[data-m-search-input]");
  const out = root.querySelector<HTMLElement>("[data-m-search-out]");
  const empty = root.querySelector<HTMLElement>("[data-m-empty]");
  const clear = root.querySelector<HTMLButtonElement>("[data-m-search-clear]");
  const entries = [...root.querySelectorAll<HTMLElement>("[data-m-entry]")];
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  const apply = () => {
    const term = (input?.value ?? "").trim().toLowerCase();
    let posts = 0;
    let chapters = 0;

    for (const entry of entries) {
      const postSearch = entry.dataset.postSearch ?? "";
      const links = [...entry.querySelectorAll<HTMLAnchorElement>("[data-m-chapter]")];
      const details = entry.querySelector<HTMLDetailsElement>("[data-m-chapters]");
      const label = entry.querySelector<HTMLElement>("[data-m-chapters-label]");
      const total = links.length;

      if (!term) {
        links.forEach((link) => { link.hidden = false; });
        entry.hidden = false;
        posts += 1;
        chapters += total;
        if (details) details.open = false;
        if (label) label.textContent = plural(total, "chapter", "chapters");
        continue;
      }

      const postMatch = postSearch.includes(term);
      let hits = 0;
      for (const link of links) {
        const match = postMatch || (link.dataset.chapterSearch ?? "").includes(term);
        link.hidden = !match;
        if (match) hits += 1;
      }
      entry.hidden = hits === 0;
      if (hits > 0) {
        posts += 1;
        chapters += hits;
      }
      if (details) details.open = hits > 0;
      if (label) label.textContent = plural(hits, "chapter", "chapters");
    }

    if (out) out.textContent = `${plural(posts, "post", "posts")} · ${plural(chapters, "chapter", "chapters")}`;
    if (empty) empty.hidden = posts > 0;
  };

  input?.addEventListener("input", () => changeRows(entries, apply), { signal });
  clear?.addEventListener("click", () => {
    if (!input) return;
    input.value = "";
    changeRows(entries, apply);
    input.focus();
  }, { signal });
}

function mountArticle(article: HTMLElement, mq: MediaQueryList, signal: AbortSignal) {
  mountLoupe(article, mq, signal);
  // Wrap only the chosen listing. Restore the author's setting on desktop.
  for (const block of article.querySelectorAll<HTMLElement>(".codeblock")) {
    const actions = block.querySelector(".cb-actions");
    const pre = block.querySelector<HTMLElement>(".cb-pre");
    if (!actions || !pre) continue;
    const original = pre.dataset.wrap;
    let wrapped = original === "true";
    const wrap = document.createElement("button");
    wrap.type = "button";
    wrap.className = "cb-wrap";
    wrap.dataset.mWrap = "";
    wrap.textContent = "Wrap";
    wrap.setAttribute("aria-label", "Wrap code lines");
    const restore = () => {
      if (original === undefined) delete pre.dataset.wrap;
      else pre.dataset.wrap = original;
    };
    const sync = () => {
      wrap.setAttribute("aria-pressed", String(wrapped));
      if (mq.matches) pre.dataset.wrap = String(wrapped);
      else restore();
    };
    wrap.addEventListener("click", () => {
      wrapped = !wrapped;
      sync();
    }, { signal });
    actions.insertBefore(wrap, actions.querySelector(".cb-copy"));
    mq.addEventListener("change", sync, { signal });
    sync();
    signal.addEventListener("abort", () => {
      wrap.remove();
      restore();
    }, { once: true });
  }

  // Hints and spoilers are disclosures: start closed on the phone even if the
  // source opened one for the desktop reading column.
  if (mq.matches) {
    for (const details of article.querySelectorAll<HTMLDetailsElement>("details.hint[open], details.spoiler[open]")) {
      details.open = false;
    }
  }

  // Inline flag / spoiler tokens reveal on tap; keyboard focus already reveals
  // them through the shared focus rule.
  article.addEventListener("click", (event) => {
    if (!mq.matches) return;
    const token = event.target instanceof Element ? event.target.closest<HTMLElement>(".flag-inline, .spoiler-inline") : null;
    if (!token) return;
    token.classList.add("is-revealed");
    event.preventDefault();
  }, { signal });

  // Rebuild the chapter TOC from the article's real h2/h3 headings, keeping
  // the short chapter labels for h2 where the frontmatter has one.
  const toc = article.querySelector<HTMLElement>("[data-m-toc]");
  const tocNav = toc?.querySelector<HTMLElement>(".m-toc-nav");
  let meta: { id: string; label: string; title?: string }[] = [];
  try {
    meta = JSON.parse(toc?.querySelector<HTMLScriptElement>("[data-m-toc-meta]")?.textContent || "[]");
  } catch {
    meta = [];
  }
  const headings = [...article.querySelectorAll<HTMLElement>(".prose h2[id], .prose h3[id]")];
  if (tocNav && headings.length) {
    const byId = new Map(meta.map((item) => [item.id, item]));
    const fragment = document.createDocumentFragment();
    for (const heading of headings) {
      const id = heading.id;
      const info = byId.get(id);
      const clone = heading.cloneNode(true) as HTMLElement;
      clone.querySelectorAll(".heading-anchor").forEach((anchor) => anchor.remove());
      const headingText = (clone.textContent ?? "").trim();
      const label = info?.title || info?.label || headingText;
      const row = document.createElement("a");
      row.className = heading.tagName === "H3" ? "m-toc-row m-toc-row--sub" : "m-toc-row";
      row.href = `#${id}`;
      row.dataset.mTocLink = "";
      row.dataset.id = id;
      const num = document.createElement("small");
      num.textContent = heading.tagName === "H3" ? "·" : "§";
      const text = document.createElement("span");
      text.textContent = label;
      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("class", "m-i m-i-right");
      icon.setAttribute("aria-hidden", "true");
      icon.setAttribute("focusable", "false");
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("fill", "none");
      icon.setAttribute("stroke", "currentColor");
      icon.setAttribute("stroke-width", "1.8");
      icon.setAttribute("stroke-linejoin", "miter");
      icon.innerHTML = '<path d="M3 12h17m-7-7 7 7-7 7"/>';
      row.append(num, text, icon);
      fragment.append(row);

      if (heading.tagName === "H2") {
        const link = document.createElement("a");
        link.href = "#m-toc";
        link.className = "m-section-link";
        link.dataset.mTocOpen = "";
        link.setAttribute("aria-label", "Open chapters");
        link.setAttribute("aria-haspopup", "dialog");
        link.setAttribute("aria-controls", "m-toc");
        heading.append(link);
        signal.addEventListener("abort", () => link.remove(), { once: true });
      }
    }
    tocNav.replaceChildren(fragment);
  }
}

/**
 * Mount every mobile behaviour for the current document. Safe to call on
 * desktop too: page-specific wiring only touches hidden mobile markup, while
 * the current-marker sync keeps the desktop bar's aria-current intact.
 */
export function mountMobileHybrid(player: LivePlayerApi, signal: AbortSignal): void {
  if (signal.aborted) return;
  const mq = window.matchMedia(MOBILE_QUERY);
  const article = document.querySelector<HTMLElement>('article[aria-labelledby="article-title"]');
  if (article) mountArticle(article, mq, signal);

  // Keep exactly one current marker: the desktop bar on wide viewports, the
  // mobile index item on the phone. The article editions keep aria-current="true".
  const desktopCurrents = [...document.querySelectorAll<HTMLElement>("#x2-bar [aria-current]")].map(
    (el) => [el, el.getAttribute("aria-current")] as const,
  );
  const mobileCurrents = [...document.querySelectorAll<HTMLElement>("[data-m-index-item]")];

  const syncCurrent = () => {
    if (mq.matches) {
      for (const [el] of desktopCurrents) el.removeAttribute("aria-current");
      for (const item of mobileCurrents) {
        if (item.dataset.current === "true") item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      }
    } else {
      for (const [el, value] of desktopCurrents) if (value) el.setAttribute("aria-current", value);
      for (const item of mobileCurrents) {
        if (item.dataset.current === "true") item.setAttribute("aria-current", "true");
        else item.removeAttribute("aria-current");
      }
    }
  };
  syncCurrent();
  mq.addEventListener("change", syncCurrent, { signal });

  mountChromeAudio(player, signal);

  const indexOverlay = document.querySelector<HTMLElement>("#m-index");
  if (indexOverlay) {
    mountIndexPreview(indexOverlay);
    const index = setupOverlay({
      overlay: indexOverlay,
      beforeOpen(trigger) {
        // Read the button before showing the dialog so its first frame is
        // already in place. Keep horizontal offsets relative to the right.
        const fromArticle = trigger.matches(".m-article-index");
        indexOverlay.toggleAttribute("data-from-article", fromArticle);
        if (!fromArticle) return;
        const rect = trigger.getBoundingClientRect();
        const width = document.documentElement.clientWidth;
        indexOverlay.style.setProperty("--article-top", Math.max(0, rect.top) + "px");
        indexOverlay.style.setProperty("--article-right", (width - rect.right) + "px");
        indexOverlay.style.setProperty("--article-bottom", rect.bottom + "px");
        indexOverlay.style.setProperty("--article-left", (width - rect.left) + "px");
      },
      triggers: [...document.querySelectorAll<HTMLElement>("[data-m-index-open]")],
      closes: [...document.querySelectorAll<HTMLElement>("[data-m-index-close]")],
      inert: () => [
        document.getElementById("x2-bar"),
        document.getElementById("main"),
        document.getElementById("contact"),
        document.querySelector<HTMLElement>(".x2-skip"),
      ],
    }, mq, signal);
    mountIndexPull(indexOverlay, index.hide, signal);
  }

  const toc = document.querySelector<HTMLElement>("[data-m-toc]");
  if (toc) {
    setupOverlay({
      overlay: toc,
      onOpen: () => {
        // Measure only when the reader asks for chapters, never on scroll.
        const progress = toc.querySelector<HTMLElement>("[data-m-progress-out]");
        if (progress && article) {
          const rect = article.getBoundingClientRect();
          const fraction = -rect.top / Math.max(1, rect.height - window.innerHeight);
          progress.textContent = Math.round(100 * Math.max(0, Math.min(1, fraction))) + "% read";
        }
        const links = [...toc.querySelectorAll<HTMLElement>("[data-m-toc-link]")];
        const current = links.findLast((link) => {
          const heading = document.getElementById(link.dataset.id ?? "");
          return heading && heading.getBoundingClientRect().top <= 80;
        }) ?? links[0];
        toc.querySelector('[aria-current="location"]')?.removeAttribute("aria-current");
        current?.setAttribute("aria-current", "location");
        if (current) toc.scrollTop += current.getBoundingClientRect().top - toc.clientHeight / 2;
      },
      triggers: [...document.querySelectorAll<HTMLElement>("[data-m-toc-open]")],
      closes: [...document.querySelectorAll<HTMLElement>("[data-m-toc-close]")],
      inert: () => [
        document.getElementById("m-chrome"),
        document.getElementById("contact"),
        document.querySelector<HTMLElement>(".x2-skip"),
        ...document.querySelectorAll<HTMLElement>('#main article[aria-labelledby="article-title"] > :not(.m-toc)'),
      ],
    }, mq, signal);
  }

  const page = document.querySelector<HTMLElement>("[data-m-page]");
  if (page) {
    mountPrintMotion(page, signal);
    switch (page.dataset.mPage) {
      case "about":
        mountDetailsGroup(page, ".m-job", signal);
        break;
      case "work":
        mountDetailsGroup(page, ".m-project-details", signal);
        mountWork(page, signal);
        break;
      case "challenges":
        mountChallenges(page, signal);
        break;
      case "writing":
        mountWriting(page, signal);
        break;
      case "outside":
        mountMobileOutside(page, player, mq, signal);
        break;
      default:
        break;
    }
  }
}
