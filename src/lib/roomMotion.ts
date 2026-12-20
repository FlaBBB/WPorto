import { EASE, motionAllowed } from "./motion";

// All effects start from real, already readable DOM. Nothing needs a scroll
// listener per section, a frame-by-frame JS loop or a duplicate heading.
function play(el: Element | null, frames: Keyframe[], ms: number, delay = 0, easing = EASE) {
  if (!el || !motionAllowed()) return;
  return el.animate(frames, { duration: ms, delay, easing, fill: "backwards" });
}

function rise(el: Element, delay: number, y = 14) {
  play(el, [{ opacity: 0, transform: `translateY(${y}px)` }, { opacity: 1, transform: "none" }], 480, delay);
}

function cut(el: Element, reverse: boolean, delay: number, ms = 600) {
  play(el, [
    { clipPath: reverse ? "inset(-10% 0 -10% 100%)" : "inset(-10% 100% -10% 0)" },
    { clipPath: "inset(-10% 0 -10% 0)" },
  ], ms, delay, "cubic-bezier(.22,.72,.2,1)");
}

// The same letters travel between two existing words. Animate a temporary
// highlight; never alter a word, its source data or its reading order.
function relay(chain: HTMLElement) {
  const active: Animation[] = [];
  const pairs = Array.from(chain.querySelectorAll<HTMLElement>(".chain-out"), start => {
    const end = chain.querySelector<HTMLElement>(`.chain-in[data-join="${start.dataset.join}"]`);
    if (!end) return null;
    const a = start.getBoundingClientRect(), b = end.getBoundingClientRect();
    return { start, end, dx: b.left - a.left, dy: b.top - a.top };
  });
  pairs.forEach((pair, i) => {
    if (!pair) return;
    const delay = 180 + i * 560;
    const land = play(pair.end, [
      { transform: "scale(1)" }, { transform: "scale(1.13)" }, { transform: "scale(1)" },
    ], 265, delay + 455);
    if (land) active.push(land);
    // When the next word wraps, pass the beat to its next line in place.
    if (Math.abs(pair.dy) > pair.start.offsetHeight / 2) {
      const lift = play(pair.start, [
        { transform: "none" }, { transform: "translateY(-.14em)" }, { transform: "none" },
      ], 440, delay);
      if (lift) active.push(lift);
      return;
    }
    const { start, dx } = pair;
    const ghost = document.createElement("span");
    ghost.className = "join-flight";
    ghost.setAttribute("aria-hidden", "true");
    ghost.dataset.letters = start.textContent ?? "";
    // A pseudo-element keeps the chain's textContent unchanged for copy/paste.
    start.appendChild(ghost);
    const travel = play(ghost, [
      { transform: "translate(0,0)", opacity: 0 },
      { transform: "translate(0,0)", opacity: 1, offset: .08 },
      { transform: `translate(${dx * .54}px,-.55em)`, opacity: 1, offset: .52 },
      { transform: `translate(${dx}px,0)`, opacity: 1 },
    ], 525, delay, "cubic-bezier(.42,0,.22,1)");
    if (travel) {
      active.push(travel);
      travel.onfinish = travel.oncancel = () => ghost.remove();
    } else ghost.remove();
  });
  return () => {
    for (const animation of active) animation.cancel();
    chain.querySelectorAll(".join-flight").forEach(node => node.remove());
  };
}

// Only these two small demonstrations repeat. User pause survives scrolling,
// a hidden tab, and restoration of the same document from the history cache.
function loopInView(el: HTMLElement, heading: HTMLElement, label: string, start: () => () => void) {
  if (!("IntersectionObserver" in window)) return;
  const quiet = matchMedia("(prefers-reduced-motion: reduce)");
  const button = document.createElement("button");
  button.className = "loop-toggle";
  button.type = "button";
  let visible = false, paused = false, away = false;
  let stop: (() => void) | undefined;
  const sync = () => {
    button.hidden = quiet.matches;
    button.title = (paused ? "Play " : "Pause ") + label;
    button.setAttribute("aria-label", button.title);
    button.toggleAttribute("data-paused", paused);
    const run = visible && !paused && !document.hidden && !away && !quiet.matches && motionAllowed();
    if (run && !stop) stop = start();
    if (!run && stop) {
      stop();
      stop = undefined;
    }
  };
  button.addEventListener("click", () => { paused = !paused; sync(); });
  sync();
  heading.append(button);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .2;
    sync();
  }, { threshold: .2 }).observe(el);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", () => { away = true; sync(); });
  window.addEventListener("pageshow", () => { away = false; sync(); });
  quiet.addEventListener("change", sync);
}

// A single moving highlight follows the current row, including keyboard focus.
// It sits behind text and never changes a link's geometry or contrast on exit.
function followRows(list: HTMLElement) {
  const band = document.createElement("span");
  band.className = "row-ink";
  band.setAttribute("aria-hidden", "true");
  list.appendChild(band);
  let current: HTMLAnchorElement | null = null;

  function aim(link: HTMLAnchorElement | null) {
    if (!link || !motionAllowed()) {
      band.style.opacity = "0";
      current = null;
      return;
    }
    const row = link.getBoundingClientRect(), box = list.getBoundingClientRect();
    if (!current) band.style.transition = "none";
    band.style.width = row.width + "px";
    band.style.transform = `translate3d(${row.left - box.left}px, ${row.top - box.top}px, 0) scaleY(${row.height})`;
    if (!current) {
      void band.offsetWidth;
      band.style.removeProperty("transition");
    }
    band.style.opacity = "1";
    current = link;
  }
  for (const link of list.querySelectorAll<HTMLAnchorElement>("a")) {
    link.addEventListener("pointerenter", e => { if (e.pointerType !== "touch") aim(link); });
    link.addEventListener("focus", () => aim(link));
  }
  list.addEventListener("pointerleave", () => aim(list.querySelector("a:focus-visible")));
  list.addEventListener("focusout", e => {
    if (!list.contains(e.relatedTarget as Node | null)) aim(null);
  });
  if ("ResizeObserver" in window) new ResizeObserver(() => {
    if (current) aim(current);
  }).observe(list);
}

function section(el: HTMLElement, beat: number) {
  const all = (selector: string) => Array.from(el.querySelectorAll<HTMLElement>(selector));
  if (el.matches(".entry, .chapter")) el.classList.add("ink-arrival");
  if (el.matches(".alias")) {
    const words = all(".glyph-word");
    if (words.length === 2) {
      cut(words[0], false, beat + 100, 430);
      cut(el.querySelector(".glyph-arrow")!, false, beat + 300, 300);
      cut(words[1], false, beat + 445, 430);
      play(words[1].querySelector("b"), [
        { transform: "rotateX(90deg) translateY(.25em)" }, { transform: "none" },
      ], 450, beat + 555);
    }
  }
  all("[data-line]").forEach((line, i) => {
    const delay = beat + 64 * i;
    if (el.matches(".entry,.chapter") || el.querySelector("#ch-h,#w-h")) {
      cut(line, el.matches("#wordychain,.entry:not(.entry--acid)"), delay + 95);
    } else if (el.querySelector("#work-h")) {
      play(line, [{ transform: `translateX(${i ? "28%" : "-28%"})`, opacity: 0 },
        { transform: "none", opacity: 1 }], 660, delay);
    } else {
      play(line, [{ transform: "translateY(.54em)", opacity: 0 },
        { transform: "none", opacity: 1 }], 610, delay);
    }
  });
  all("[data-in]").forEach((item, i) => rise(item, beat + 110 + Math.min(i * 50, 150)));
  all(".index a").forEach((link, i) => cut(link, false, beat + 115 + 72 * i, 475));
  all(".feature-copy, .tease > div, .song").forEach((item, i) =>
    rise(item, beat + 94 + i * 58, 10));
  all(".door .x2-cta, section > h2#challenges-title, section > h2#writing-title").forEach((item, i) =>
    cut(item, i > 0, beat + 95 + i * 64));
  all(".tamu-art, .tease img").forEach(art => cut(art, el.matches(".tamu"), beat, 780));
  all("#x2-contact-h").forEach(name => cut(name, false, beat, 590));
  all(".record").forEach(record => play(record, [
    { transform: "rotate(-14deg) translateX(-8%)", opacity: 0 },
    { transform: "rotate(-4deg) translateX(0)", opacity: 1, offset: .73 },
    { transform: "rotate(-5deg)" },
  ], 740, beat));
  all(".rail a").forEach((book, i) => {
    if (i < 7) rise(book, beat + 45 * i, 20);
  });
}

// Watch the actual material as it reaches the reader, even inside long chapters.
export function startRooms(delay: number, animateVisible: boolean) {
  const root = document.documentElement;
  root.classList.add("night-motion");
  root.setAttribute("data-started", "");
  const targets = document.querySelectorAll<HTMLElement>(
    "#contact, [data-section], .selected > div > section, .archive > section, [data-outside] > section",
  );
  const enabled = typeof Element.prototype.animate === "function";
  const enter = (el: HTMLElement, beat: number) => {
    el.setAttribute("data-inview", "");
    if (!enabled || !motionAllowed() || el.getBoundingClientRect().bottom < 0) return;
    if (el.matches(".selected > div > section, .archive > section")) {
      const i = Array.prototype.indexOf.call(el.parentElement!.children, el);
      const lag = beat + (el.closest(".selected") ? i * 85 : 0);
      const title = el.querySelector("h3");
      if (title) {
        title.style.setProperty("--beat", lag + "ms");
        title.classList.add("read-head");
        cut(title, false, lag, 510);
      }
      const rows = el.closest(".selected") ? "p,small" : "a";
      el.querySelectorAll(rows).forEach((child, j) => {
        rise(child, lag + 60 + Math.min(j, 5) * 33, 8);
      });
    } else section(el, beat);
  };
  const observer = "IntersectionObserver" in window ? new IntersectionObserver((entries, active) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      active.unobserve(entry.target);
      enter(entry.target as HTMLElement, 0);
    }
  }, { threshold: 0 }) : null;
  const visible = Array.from(targets, el => ({ el, top: el.getBoundingClientRect().top }));
  for (const { el, top } of visible) {
    if (top < innerHeight) {
      if (animateVisible) enter(el, delay);
    } else observer?.observe(el);
  }
  if (!enabled) return;
  // Native hashes and history still own the destination. Only a deliberate
  // same-page jump gets smooth scrolling, never a fresh deep link.
  document.addEventListener("click", event => {
    const link = (event.target as Element | null)?.closest?.("a[href^='#']");
    if (!link || event.defaultPrevented || !motionAllowed() || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    root.classList.add("local-jump");
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("local-jump")));
  });
  document.querySelectorAll<HTMLElement>(".index, .archive").forEach(followRows);
  const chain = document.querySelector<HTMLElement>(".wc-copy .chain");
  const turns = document.querySelector<HTMLElement>(".wc-copy > h3");
  if (chain && turns) loopInView(chain, turns, "letter animation", () => {
    let clear = relay(chain);
    const timer = window.setInterval(() => {
      clear();
      clear = relay(chain);
    }, 3100);
    return () => { window.clearInterval(timer); clear(); };
  });

  const record = document.querySelector<HTMLElement>("#music .record");
  const grooves = record?.querySelector<HTMLElement>(".grooves");
  const songs = document.getElementById("songs-title");
  let rotation: Animation | undefined;
  if (record && grooves && songs) loopInView(record, songs, "vinyl rotation", () => {
    // Keep rotate independent of the transform used for switching tracks.
    rotation ??= grooves.animate([{ rotate: "0deg" }, { rotate: "360deg" }],
      { duration: 14000, iterations: Infinity, easing: "linear" });
    rotation.play();
    return () => rotation?.pause();
  });
}
