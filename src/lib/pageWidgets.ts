/**
 * Page widgets: the client-side behaviour that belongs to one route's markup.
 *
 * Swup replaces the page without re-running component scripts, so the shell
 * mounts these widgets on first load and after every swap, and aborts the
 * signal when the page leaves. Every document/window listener and observer
 * takes that signal; a root that is absent, already wired, or owned by another
 * route (the Outside lab) is left alone.
 */

import { mountFigureViewer } from "./writing/figureViewer";

type SearchEntry = { title: string; meta: string; href: string; kind: string };

/** Roots wired by the current mount cycle. A repeat mount call must not double-wire. */
const claimed = new WeakSet<Element>();

function claim(root: Element, signal: AbortSignal) {
  if (signal.aborted || claimed.has(root)) return false;
  claimed.add(root);
  signal.addEventListener("abort", () => claimed.delete(root), { once: true });
  return true;
}

const closeOnAbort = (dialog: HTMLDialogElement, signal: AbortSignal) => {
  signal.addEventListener("abort", () => {
    if (dialog.open) dialog.close();
  }, { once: true });
};

/** Writing search: one client-side index over the pieces and their chapters. */
function mountWritingSearch(signal: AbortSignal) {
  const mobile = window.matchMedia("(max-width: 700px)");
  for (const root of document.querySelectorAll<HTMLElement>("[data-writing-search]")) {
    const dialog = root.querySelector<HTMLDialogElement>("dialog");
    const input = root.querySelector<HTMLInputElement>("[data-search-input]");
    const results = root.querySelector<HTMLUListElement>("[data-search-results]");
    const status = root.querySelector<HTMLElement>("[data-search-status]");
    const dataNode = root.querySelector<HTMLScriptElement>("[data-search-data]");
    if (!dialog || !input || !results || !status || !dataNode) continue;
    if (!claim(root, signal)) continue;

    let local: AbortController | undefined;
    const wire = (s: AbortSignal) => {
      let index: SearchEntry[] = [];
      try {
        index = JSON.parse(dataNode.textContent || "[]");
      } catch {
        index = [];
      }

      let active = -1;
      let visible: SearchEntry[] = [];

      const clear = () => {
        results.replaceChildren();
        active = -1;
      };

      const mark = () => {
        const links = [...results.querySelectorAll<HTMLAnchorElement>("a")];
        links.forEach((link, i) => {
          link.classList.toggle("is-active", i === active);
          if (i === active) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        });
        if (active >= 0) links[active]?.scrollIntoView({ block: "nearest" });
      };

      const render = (query: string) => {
        clear();
        const needle = query.trim().toLowerCase();
        visible = index.filter((item) => {
          if (!needle) return true;
          return `${item.title} ${item.meta} ${item.kind}`.toLowerCase().includes(needle);
        }).slice(0, 24);

        if (!visible.length) {
          status.textContent = `No results for “${query.trim()}”.`;
          return;
        }

        status.textContent = needle
          ? `${visible.length} match${visible.length === 1 ? "" : "es"}.`
          : "Start typing, or use ↑ ↓ and Enter.";

        const fragment = document.createDocumentFragment();
        visible.forEach((item, i) => {
          const li = document.createElement("li");
          const link = document.createElement("a");
          link.href = item.href;
          link.innerHTML = "";
          const title = document.createElement("span");
          title.className = "search-result-title";
          title.textContent = item.title;
          const meta = document.createElement("span");
          meta.className = "search-result-meta";
          meta.textContent = `${item.kind} · ${item.meta}`;
          link.append(title, meta);
          link.addEventListener("click", () => dialog.close(), { signal: s });
          li.append(link);
          fragment.append(li);
          if (i === 0) active = 0;
        });
        results.append(fragment);
        mark();
      };

      let closing = 0;
      let onCloseEnd: ((event: TransitionEvent) => void) | null = null;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

      const cancelClose = () => {
        if (closing) {
          window.clearTimeout(closing);
          closing = 0;
        }
        if (onCloseEnd) {
          dialog.removeEventListener("transitionend", onCloseEnd);
          onCloseEnd = null;
        }
      };

      /**
       * Close with the reverse wipe. The dialog stays open until clip-path
       * finishes so the backdrop fades with it; transitionend ends the wait as
       * soon as the frame completes (with a fallback timer if skipped).
       */
      const close = () => {
        if (!dialog.open || closing) return;
        if (reduced.matches) {
          dialog.close();
          return;
        }
        const finish = () => {
          cancelClose();
          if (dialog.open) dialog.close();
        };
        onCloseEnd = (event: TransitionEvent) => {
          if (event.target === dialog && event.propertyName === "clip-path") finish();
        };
        dialog.addEventListener("transitionend", onCloseEnd);
        dialog.classList.add("is-closing");
        closing = window.setTimeout(finish, 220);
      };

      const open = () => {
        if (closing || onCloseEnd) {
          cancelClose();
          dialog.classList.remove("is-closing");
        }
        if (!dialog.open) dialog.showModal();
        input.value = "";
        render("");
        input.focus();
      };

      root.querySelector("[data-search-open]")?.addEventListener("click", open, { signal: s });
      root.querySelector("[data-search-close]")?.addEventListener("click", close, { signal: s });
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) close();
      }, { signal: s });
      dialog.addEventListener("close", () => {
        dialog.classList.remove("is-closing");
        // A close that was interrupted by a reopen can leave focus on a hidden
        // input; put it back on the trigger so the keyboard path continues.
        if (dialog.contains(document.activeElement)) {
          root.querySelector<HTMLButtonElement>("[data-search-open]")?.focus();
        }
      }, { signal: s });
      dialog.addEventListener("cancel", (event) => {
        event.preventDefault();
        close();
      }, { signal: s });
      s.addEventListener("abort", () => {
        cancelClose();
      }, { once: true });

      input.addEventListener("input", () => render(input.value), { signal: s });
      dialog.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }, { signal: s });

      input.addEventListener("keydown", (event) => {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          if (!visible.length) return;
          active = event.key === "ArrowDown"
            ? (active + 1) % visible.length
            : (active - 1 + visible.length) % visible.length;
          mark();
          return;
        }
        if (event.key === "Enter" && active >= 0) {
          event.preventDefault();
          // A real link click stays internal navigation, so Swup and the link's
          // own close handler both run; assigning location would bypass them.
          results.querySelectorAll<HTMLAnchorElement>("a")[active]?.click();
        }
      }, { signal: s });

      document.addEventListener("keydown", (event) => {
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
          event.preventDefault();
          open();
        }
      }, { signal: s });

      closeOnAbort(dialog, s);
    };

    const sync = () => {
      if (mobile.matches || signal.aborted) {
        local?.abort();
        local = undefined;
        return;
      }
      if (!local) {
        local = new AbortController();
        wire(local.signal);
      }
    };
    sync();
    mobile.addEventListener("change", sync, { signal });
    signal.addEventListener("abort", () => {
      local?.abort();
      local = undefined;
    }, { once: true });
  }
}

/**
 * Tracks desktop sidenotes in the right margin so each note aligns with its
 * referenced target(s), follows scroll within their visible span, and avoids
 * overlapping adjacent notes.
 */
function initSidenoteRail(article: HTMLElement, signal: AbortSignal) {
  const prose = article.querySelector<HTMLElement>(".prose");
  const notes = prose ? [...prose.querySelectorAll<HTMLElement>(":scope > .sidenote")] : [];
  if (!prose || !notes.length) {
    return { schedule: () => {}, isRailActive: () => false };
  }

  const desktopMQ = window.matchMedia("(min-width: 1200px)");
  const NOTE_GAP = 14;
  const SEGMENT_GAP = 750;
  const lastY = new WeakMap<HTMLElement, number>();
  let frame = 0;
  let dirty = true;

  type Span = { start: number; end: number; anchorY: number };
  type CachedNote = { note: HTMLElement; h: number; maxNoteY: number; segments: Span[] };
  let cachedProseTop = 0;
  let cachedNotes: CachedNote[] = [];

  const collectSpans = (note: HTMLElement, proseTop: number, scrollY: number): Span[] => {
    const spans: Span[] = [];
    const key = note.dataset.snKey || "";
    const esc = key ? CSS.escape(key) : "";
    if (esc) {
      for (const el of prose.querySelectorAll<HTMLElement>(`[data-sn-target="${esc}"]`)) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        const top = rect.top + scrollY - proseTop;
        const bottom = rect.bottom + scrollY - proseTop;
        spans.push({ start: top, end: bottom, anchorY: top });
      }
      for (const refEl of prose.querySelectorAll<HTMLElement>(`.sidenote-ref[data-sn-ref="${esc}"]`)) {
        const rect = refEl.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) continue;
        const host = refEl.closest<HTMLElement>("p, li, blockquote, dd, td, th, figcaption") || refEl;
        const hostRect = host.getBoundingClientRect();
        const anchorY = Math.max(0, rect.top + scrollY - proseTop - 4);
        const end = Math.max(anchorY + rect.height, hostRect.bottom + scrollY - proseTop);
        spans.push({ start: anchorY, end, anchorY });
      }
    }
    if (!spans.length) {
      const sibling =
        (note.nextElementSibling instanceof HTMLElement && !note.nextElementSibling.classList.contains("sidenote")
          ? note.nextElementSibling
          : null) ??
        (note.previousElementSibling instanceof HTMLElement ? note.previousElementSibling : null);
      if (sibling) {
        const rect = sibling.getBoundingClientRect();
        if (rect.width > 0 || rect.height > 0) {
          const top = Math.max(0, rect.top + scrollY - proseTop);
          const bottom = Math.max(top, rect.bottom + scrollY - proseTop);
          spans.push({ start: top, end: bottom, anchorY: top });
        }
      }
    }
    spans.sort((a, b) => a.start - b.start);
    const merged: Span[] = [];
    for (const sp of spans) {
      const prev = merged[merged.length - 1];
      if (prev && sp.start <= prev.end + SEGMENT_GAP) {
        prev.end = Math.max(prev.end, sp.end);
        prev.anchorY = Math.max(prev.anchorY, sp.anchorY);
      } else {
        merged.push({ ...sp });
      }
    }
    return merged;
  };

  // Measure target spans and note heights only when layout changes, so scroll
  // frames perform pure arithmetic with zero DOM queries or forced layouts.
  const measure = () => {
    dirty = false;
    prose.setAttribute("data-sn-rail", "true");
    const scrollY = window.scrollY;
    cachedProseTop = prose.getBoundingClientRect().top + scrollY;
    const proseH = prose.offsetHeight;
    cachedNotes = [];
    for (const note of notes) {
      const h = note.offsetHeight;
      const segments = collectSpans(note, cachedProseTop, scrollY);
      if (!segments.length || h === 0) continue;
      cachedNotes.push({ note, h, maxNoteY: Math.max(0, proseH - h), segments });
    }
  };

  const update = () => {
    frame = 0;
    if (!desktopMQ.matches) {
      prose.removeAttribute("data-sn-rail");
      for (const note of notes) {
        if (lastY.has(note)) {
          note.style.removeProperty("--sn-y");
          lastY.delete(note);
        }
      }
      return;
    }

    if (dirty) measure();
    const scrollY = window.scrollY;
    const stickyTop = Math.min(120, Math.max(64, window.innerHeight * 0.12));
    const stickyRel = scrollY + stickyTop - cachedProseTop;
    const viewCenterRel = scrollY + window.innerHeight * 0.5 - cachedProseTop;

    const layoutItems = cachedNotes.map(({ note, h, maxNoteY, segments }) => {
      let seg = segments[segments.length - 1]!;
      for (let k = 0; k < segments.length - 1; k++) {
        const cur = segments[k]!;
        const next = segments[k + 1]!;
        if (viewCenterRel <= (cur.end + next.start) * 0.5) {
          seg = cur;
          break;
        }
      }
      const segStart = Math.max(0, Math.min(seg.start, maxNoteY));
      const rawEnd = Math.max(seg.anchorY, seg.end - Math.min(h, 68), seg.end - h);
      const segEnd = Math.max(segStart, Math.min(rawEnd, maxNoteY));
      const y = Math.max(segStart, Math.min(stickyRel, segEnd));
      return { note, h, segStart, maxNoteY, y };
    });

    layoutItems.sort((a, b) => a.segStart - b.segStart);

    // Let approaching lower notes nudge a sticky upper note upward, without lifting past its start.
    for (let i = layoutItems.length - 2; i >= 0; i--) {
      const cur = layoutItems[i]!;
      const next = layoutItems[i + 1]!;
      const maxAllowed = next.y - cur.h - NOTE_GAP;
      if (cur.y > maxAllowed) {
        cur.y = Math.max(cur.segStart, maxAllowed);
      }
    }

    // Resolve any remaining tight cluster overlaps top-down.
    for (let i = 1; i < layoutItems.length; i++) {
      const prev = layoutItems[i - 1]!;
      const cur = layoutItems[i]!;
      const minAllowed = prev.y + prev.h + NOTE_GAP;
      if (cur.y < minAllowed) {
        cur.y = Math.min(cur.maxNoteY, minAllowed);
      }
    }

    for (const item of layoutItems) {
      const rounded = Math.round(item.y * 2) / 2;
      if (lastY.get(item.note) !== rounded) {
        item.note.style.setProperty("--sn-y", `${rounded}px`);
        lastY.set(item.note, rounded);
      }
    }
  };

  const schedule = (remeasure = false) => {
    if (!desktopMQ.matches) return;
    if (remeasure) dirty = true;
    if (!frame) frame = requestAnimationFrame(update);
  };
  const invalidate = () => schedule(true);

  let railAbort: AbortController | undefined;
  const syncRail = () => {
    if (!desktopMQ.matches || signal.aborted) {
      railAbort?.abort();
      railAbort = undefined;
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      prose.removeAttribute("data-sn-rail");
      for (const note of notes) {
        if (lastY.has(note)) {
          note.style.removeProperty("--sn-y");
          lastY.delete(note);
        }
      }
      return;
    }
    if (railAbort) return;
    railAbort = new AbortController();
    const s = railAbort.signal;
    dirty = true;
    window.addEventListener("scroll", () => schedule(false), { passive: true, signal: s });
    window.addEventListener("resize", invalidate, { passive: true, signal: s });
    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(invalidate);
      ro.observe(prose);
      s.addEventListener("abort", () => ro.disconnect(), { once: true });
    }
    if (document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!s.aborted) invalidate();
      });
    }
    update();
  };

  desktopMQ.addEventListener("change", syncRail, { signal });
  signal.addEventListener("abort", () => {
    railAbort?.abort();
    railAbort = undefined;
    if (frame) cancelAnimationFrame(frame);
  }, { once: true });

  syncRail();
  return {
    schedule: invalidate,
    isRailActive: () => desktopMQ.matches && prose.dataset.snRail === "true",
  };
}

/**
 * Defers layout and paint of offscreen code bodies using their exact measured
 * heights so document height, anchors, and scrollbar stay unchanged.
 */
function initCodeblockContainment(article: HTMLElement, signal: AbortSignal) {
  const bodies = [...article.querySelectorAll<HTMLElement>(".codeblock .cb-body")];
  const supported =
    bodies.length > 0 &&
    typeof CSS !== "undefined" &&
    Boolean(CSS.supports?.("content-visibility", "auto"));
  if (!supported) return { measureBody: (_body: HTMLElement | null) => {} };

  const clearBody = (body: HTMLElement) => {
    body.removeAttribute("data-cb-cv");
    body.style.removeProperty("--cb-h");
  };

  const measureBody = (body: HTMLElement | null) => {
    if (!body) return;
    clearBody(body);
    const height = body.getBoundingClientRect().height;
    if (height > 0) {
      body.style.setProperty("--cb-h", `${height}px`);
      body.setAttribute("data-cb-cv", "");
    }
  };

  let lastWidth = article.clientWidth;
  let resizeTimer = 0;

  const measureAll = () => {
    if (signal.aborted) return;
    for (const body of bodies) clearBody(body);
    const heights = bodies.map((body) => body.getBoundingClientRect().height);
    for (let i = 0; i < bodies.length; i++) {
      const height = heights[i]!;
      if (height > 0) {
        bodies[i]!.style.setProperty("--cb-h", `${height}px`);
        bodies[i]!.setAttribute("data-cb-cv", "");
      }
    }
    lastWidth = article.clientWidth;
  };

  const onResize = () => {
    const nextWidth = article.clientWidth;
    if (Math.abs(nextWidth - lastWidth) <= 0.5) return;
    lastWidth = nextWidth;
    for (const body of bodies) clearBody(body);
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resizeTimer = 0;
      measureAll();
    }, 120);
  };

  const start = () => {
    if (!signal.aborted) measureAll();
  };
  if (document.fonts?.ready) void document.fonts.ready.then(start);
  else start();

  window.addEventListener("resize", onResize, { passive: true, signal });
  signal.addEventListener("abort", () => {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    for (const body of bodies) clearBody(body);
  }, { once: true });

  return { measureBody };
}

/** A writing piece: chapter rail, copy controls, tabs, pins, and figure zoom. */
function mountWritingArticle(signal: AbortSignal) {
  const article = document.querySelector<HTMLElement>('article[aria-labelledby="article-title"]');
  if (!article || !claim(article, signal)) return;

  const sidenoteRail = initSidenoteRail(article, signal);
  const codeContainment = initCodeblockContainment(article, signal);

  const links = [...article.querySelectorAll<HTMLAnchorElement>("[data-chapter-link]")];
  const linksById = new Map(links.map((link) => [link.dataset.chapterLink, link]));
  const headings = links
    .map((link) => ({ id: link.dataset.chapterLink ?? "", heading: document.getElementById(link.dataset.chapterLink ?? "") }))
    .filter((item): item is { id: string; heading: HTMLElement } => Boolean(item.heading));

  if (headings.length) {
    const railMQ = window.matchMedia("(min-width: 1001px)");
    let railAbort: AbortController | undefined;
    let frame = 0;
    let dirty = true;
    let lastActive: string | null = null;
    let positions: { id: string; top: number }[] = [];

    const measure = () => {
      dirty = false;
      const scrollY = window.scrollY;
      positions = headings.map((item) => ({
        id: item.id,
        top: item.heading.getBoundingClientRect().top + scrollY,
      }));
    };

    const mark = (id: string) => {
      if (id === lastActive) return;
      lastActive = id;
      for (const [key, link] of linksById) {
        const active = key === id;
        link.classList.toggle("is-current", active);
        if (active) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      }
    };

    const update = () => {
      frame = 0;
      if (dirty) measure();
      const cutoff = window.scrollY + window.innerHeight * 0.6;
      let active = "";
      for (const item of positions) {
        if (item.top <= cutoff) active = item.id;
      }
      mark(active);
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const invalidate = () => {
      dirty = true;
      schedule();
    };

    const syncChapterRail = () => {
      if (!railMQ.matches || signal.aborted) {
        railAbort?.abort();
        railAbort = undefined;
        lastActive = null;
        if (frame) {
          cancelAnimationFrame(frame);
          frame = 0;
        }
        return;
      }
      if (railAbort) return;
      railAbort = new AbortController();
      const s = railAbort.signal;
      dirty = true;
      window.addEventListener("scroll", schedule, { passive: true, signal: s });
      window.addEventListener("resize", invalidate, { passive: true, signal: s });
      if (typeof ResizeObserver !== "undefined") {
        const ro = new ResizeObserver(invalidate);
        ro.observe(article);
        s.addEventListener("abort", () => ro.disconnect(), { once: true });
      }
      if (document.fonts?.ready) {
        void document.fonts.ready.then(() => {
          if (!s.aborted) invalidate();
        });
      }
      update();
    };

    syncChapterRail();
    railMQ.addEventListener("change", syncChapterRail, { signal });
    signal.addEventListener("abort", () => {
      railAbort?.abort();
      railAbort = undefined;
      if (frame) cancelAnimationFrame(frame);
    }, { once: true });
  }

  const copyText = async (text: string, button: HTMLElement, flash: HTMLElement | null = null) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    const previous = button.textContent || "";
    button.textContent = "Copied";
    button.classList.add("is-copied");
    flash?.classList.add("is-copied");
    window.setTimeout(() => {
      button.textContent = previous;
      button.classList.remove("is-copied");
      flash?.classList.remove("is-copied");
    }, 1400);
  };

  const copyListing = (button: HTMLElement) => {
    const id = button.dataset.copyFrom;
    const source = id ? document.getElementById(id) : null;
    if (!source) return;
    const clone = source.cloneNode(true) as HTMLElement;
    clone.querySelectorAll(".cb-note").forEach((note) => note.remove());
    const text = clone.textContent?.replace(/\n$/, "") ?? "";
    void copyText(text, button);
  };

  mountFigureViewer(article, signal);

  article.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const copy = target.closest<HTMLElement>("[data-copy]");
    if (copy) {
      const value = copy.dataset.copy;
      if (value) {
        const feedback = copy.closest(".flag")?.querySelector<HTMLElement>("[data-copy-feedback]") ?? copy;
        void copyText(value, feedback, copy);
      }
      return;
    }

    const listing = target.closest<HTMLElement>("[data-copy-from]");
    if (listing) {
      copyListing(listing);
      return;
    }

    const anchor = target.closest<HTMLAnchorElement>("[data-copy-anchor]");
    if (anchor) {
      const url = new URL(anchor.dataset.copyAnchor || "", window.location.href).href;
      void copyText(url, anchor);
      return;
    }

    const collapse = target.closest<HTMLButtonElement>("[data-collapse]");
    if (collapse) {
      const id = collapse.dataset.collapse;
      const source = id ? document.getElementById(id) : null;
      if (!source) return;
      const hidden = [...source.querySelectorAll<HTMLElement>(".line[data-collapsed], .cb-note[data-collapsed]")];
      const closing = hidden.some((node) => !node.hidden);
      for (const node of hidden) {
        node.hidden = closing;
      }
      const count = Number(collapse.dataset.count || hidden.length);
      collapse.setAttribute("aria-expanded", closing ? "false" : "true");
      collapse.textContent = closing
        ? `Show ${count} hidden ${count === 1 ? "line" : "lines"}`
        : `Hide ${count} ${count === 1 ? "line" : "lines"}`;
      sidenoteRail.schedule();
      return;
    }

    const tab = target.closest<HTMLButtonElement>("[data-tab]");
    if (tab) {
      const group = tab.closest<HTMLElement>(".tabs");
      if (!group) return;
      const buttons = [...group.querySelectorAll<HTMLButtonElement>("[role=tab]")];
      for (const button of buttons) {
        const selected = button === tab;
        button.setAttribute("aria-selected", selected ? "true" : "false");
        button.tabIndex = selected ? 0 : -1;
        const panel = document.getElementById(button.getAttribute("aria-controls") || "");
        if (panel) {
          panel.hidden = !selected;
          if (selected) {
            for (const body of panel.querySelectorAll<HTMLElement>(".codeblock .cb-body")) {
              codeContainment.measureBody(body);
            }
          }
        }
      }
      sidenoteRail.schedule();
      return;
    }

    const codeToggle = target.closest<HTMLButtonElement>("[data-code-toggle]");
    if (codeToggle) {
      const block = codeToggle.closest<HTMLElement>(".codeblock");
      if (!block) return;
      const minimized = block.dataset.minimized !== "true";
      block.dataset.minimized = minimized ? "true" : "false";
      const body = block.querySelector<HTMLElement>(".cb-body");
      if (minimized) {
        body?.removeAttribute("data-cb-cv");
        body?.style.removeProperty("--cb-h");
      } else {
        codeContainment.measureBody(body);
      }
      const lines = codeToggle.dataset.lines || "";
      codeToggle.setAttribute("aria-expanded", minimized ? "false" : "true");
      codeToggle.textContent = minimized ? `Expand (${lines}L)` : "Minimize";
      sidenoteRail.schedule();
      return;
    }

    const snJump = target.closest<HTMLAnchorElement>("[data-sn-ref], [data-sn-back]");
    if (snJump) {
      event.stopPropagation();
      const href = snJump.getAttribute("href") || "";
      if (href.startsWith("#")) {
        const dest = document.getElementById(href.slice(1));
        if (dest) {
          event.preventDefault();
          const key = snJump.dataset.snRef || snJump.dataset.snBack || "";
          const rect = dest.getBoundingClientRect();
          const alreadyVisible =
            dest.classList.contains("sidenote") &&
            sidenoteRail.isRailActive() &&
            rect.top >= 8 &&
            rect.bottom <= window.innerHeight - 8;
          if (!alreadyVisible) {
            dest.scrollIntoView({ behavior: "smooth", block: "center" });
          }
          if (key) pulseSidenote(key);
        }
      }
      return;
    }
  }, { signal });

  let pulseTimer: number | null = null;
  let pulseKey = "";

  const clearSidenote = (cls: string) => {
    for (const el of article.querySelectorAll(`.${cls}`)) el.classList.remove(cls);
  };

  const applySidenote = (key: string, cls: string) => {
    if (!key) return;
    const esc = CSS.escape(key);
    for (const el of article.querySelectorAll(
      `[data-sn-key="${esc}"], [data-sn-ref="${esc}"], [data-sn-back="${esc}"], [data-sn-target="${esc}"]`,
    )) {
      el.classList.add(cls);
    }
  };

  const pulseSidenote = (key: string) => {
    clearSidenote("is-sn-pulse");
    pulseKey = key;
    applySidenote(key, "is-sn-pulse");
    if (pulseTimer !== null) window.clearTimeout(pulseTimer);
    pulseTimer = window.setTimeout(() => {
      clearSidenote("is-sn-pulse");
      pulseKey = "";
      pulseTimer = null;
    }, 1600);
  };

  const sidenoteKeyOf = (target: EventTarget | null): string => {
    if (!(target instanceof Element)) return "";
    const host = target.closest<HTMLElement>("[data-sn-ref], [data-sn-back], [data-sn-key], [data-sn-target]");
    if (!host) return "";
    return host.dataset.snRef || host.dataset.snBack || host.dataset.snKey || host.dataset.snTarget || "";
  };

  const syncHover = (target: EventTarget | null) => {
    clearSidenote("is-sn-active");
    const key = sidenoteKeyOf(target) || pulseKey;
    if (key) applySidenote(key, "is-sn-active");
  };

  article.addEventListener("pointerover", (event) => syncHover(event.target), { signal });
  article.addEventListener("focusin", (event) => syncHover(event.target), { signal });
  article.addEventListener("pointerleave", () => {
    clearSidenote("is-sn-active");
  }, { signal });
  article.addEventListener("focusout", (event) => {
    if (!article.contains(event.relatedTarget as Node | null)) {
      clearSidenote("is-sn-active");
    }
  }, { signal });
  signal.addEventListener("abort", () => {
    if (pulseTimer !== null) window.clearTimeout(pulseTimer);
  }, { once: true });

  for (const group of article.querySelectorAll<HTMLElement>(".tabs")) {
    group.setAttribute("data-ready", "true");
  }

  article.addEventListener("keydown", (event) => {
    const tab = event.target instanceof HTMLElement ? event.target.closest<HTMLButtonElement>("[role=tab]") : null;
    if (!tab || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    const group = tab.closest<HTMLElement>(".tabs");
    if (!group) return;
    const tabs = [...group.querySelectorAll<HTMLButtonElement>("[role=tab]")];
    const index = tabs.indexOf(tab);
    if (index < 0) return;
    event.preventDefault();
    const next = tabs[(index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    next?.focus();
    next?.click();
  }, { signal });
}

/**
 * About timeline: activating a role highlights its span on the rail and moves
 * the one live summary into that row's slot. Every row keeps its label and
 * inline meta without JS; only the shared summary depends on it.
 */
function mountAboutTimeline(signal: AbortSignal) {
  const mobile = window.matchMedia("(max-width: 700px)");
  for (const root of document.querySelectorAll<HTMLElement>("[data-timeline]")) {
    if (!claim(root, signal)) continue;
    const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-tl-row]")];
    const detail = root.querySelector<HTMLElement>("[data-tl-detail]");
    const title = detail?.querySelector("strong");
    const meta = detail?.querySelector("span");
    if (!buttons.length || !detail || !title || !meta) continue;

    let local: AbortController | undefined;
    const wire = (s: AbortSignal) => {
      let selected: HTMLButtonElement | null = null;
      let previewed: HTMLButtonElement | null = null;
      let hoverTimer = 0;

      const showDetail = (target: HTMLButtonElement | null) => {
        if (!target) {
          detail.hidden = true;
          return;
        }
        const slot = target.nextElementSibling;
        if (!slot?.matches("[data-tl-slot]")) return;
        const { role, org, mode, note } = target.dataset;
        title.textContent = `${role} · ${org}`;
        meta.textContent = [mode, note].filter(Boolean).join(" · ");
        slot.append(detail);
        detail.hidden = false;
      };

      const setPreview = (target: HTMLButtonElement | null) => {
        if (previewed === target) return;
        previewed?.removeAttribute("data-preview");
        previewed = target;
        if (previewed) previewed.setAttribute("data-preview", "true");
        root.toggleAttribute("data-previewing", Boolean(previewed));
        showDetail(previewed ?? selected);
      };

      const select = (target: HTMLButtonElement) => {
        window.clearTimeout(hoverTimer);
        hoverTimer = 0;
        if (target === selected) {
          selected.setAttribute("aria-pressed", "false");
          selected = null;
          if (previewed === target) {
            previewed.removeAttribute("data-preview");
            previewed = null;
          }
          root.toggleAttribute("data-previewing", Boolean(previewed));
          showDetail(previewed);
          return;
        }
        selected?.setAttribute("aria-pressed", "false");
        target.setAttribute("aria-pressed", "true");
        selected = target;
        previewed?.removeAttribute("data-preview");
        previewed = null;
        root.removeAttribute("data-previewing");
        showDetail(selected);
      };

      for (const btn of buttons) {
        btn.disabled = false;
        btn.addEventListener("click", () => select(btn), { signal: s });
        btn.addEventListener("pointerenter", (event) => {
          if (event.pointerType === "touch") return;
          window.clearTimeout(hoverTimer);
          hoverTimer = window.setTimeout(() => setPreview(btn), 40);
        }, { signal: s });
      }
      root.addEventListener("pointerleave", (event) => {
        if (event.pointerType === "touch") return;
        window.clearTimeout(hoverTimer);
        hoverTimer = 0;
        setPreview(null);
      }, { signal: s });
      s.addEventListener("abort", () => {
        window.clearTimeout(hoverTimer);
        selected?.setAttribute("aria-pressed", "false");
        previewed?.removeAttribute("data-preview");
        root.removeAttribute("data-previewing");
      }, { once: true });
      // Start neutral: rows expand on hover preview or explicit activation.
      detail.hidden = true;
      root.setAttribute("data-enhanced", "true");
    };

    const sync = () => {
      if (mobile.matches || signal.aborted) {
        local?.abort();
        local = undefined;
        return;
      }
      if (!local) {
        local = new AbortController();
        wire(local.signal);
      }
    };
    sync();
    mobile.addEventListener("change", sync, { signal });
    signal.addEventListener("abort", () => {
      local?.abort();
      local = undefined;
    }, { once: true });
  }
}

/**
 * Work visual toggles: one Before/After pair per [data-visual-toggle] root.
 * Without JS both states stay rendered and readable.
 */
function mountVisualToggles(signal: AbortSignal) {
  const mobile = window.matchMedia("(max-width: 700px)");
  for (const root of document.querySelectorAll<HTMLElement>("[data-visual-toggle]")) {
    if (!claim(root, signal)) continue;
    const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-toggle-btn]")];
    const panels = [...root.querySelectorAll<HTMLElement>("[data-toggle-panel]")];
    if (!buttons.length || !panels.length) continue;

    let local: AbortController | undefined;
    const wire = (s: AbortSignal) => {
      root.setAttribute("data-enhanced", "true");
      const activate = (key: string) => {
        root.dataset.state = key;
        for (const btn of buttons) {
          const active = btn.dataset.toggleBtn === key;
          btn.setAttribute("aria-pressed", String(active));
          btn.classList.toggle("is-active", active);
        }
        for (const panel of panels) {
          panel.hidden = panel.dataset.togglePanel !== key;
        }
      };

      for (const btn of buttons) {
        btn.addEventListener("click", () => {
          if (btn.dataset.toggleBtn) activate(btn.dataset.toggleBtn);
        }, { signal: s });
      }
      activate(root.dataset.defaultState || buttons[0].dataset.toggleBtn || "");
    };

    const sync = () => {
      if (mobile.matches || signal.aborted) {
        local?.abort();
        local = undefined;
        return;
      }
      if (!local) {
        local = new AbortController();
        wire(local.signal);
      }
    };
    sync();
    mobile.addEventListener("change", sync, { signal });
    signal.addEventListener("abort", () => {
      local?.abort();
      local = undefined;
    }, { once: true });
  }
}

/**
 * Mount the widgets present in the current page. The shell calls this on first
 * load and after each swap; aborting the signal tears down everything it wired.
 */
export function mountPageWidgets(signal: AbortSignal): void {
  if (signal.aborted) return;
  mountWritingSearch(signal);
  mountWritingArticle(signal);
  mountAboutTimeline(signal);
  mountVisualToggles(signal);
}
