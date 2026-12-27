import { EASE, motionAllowed } from "../motion/motion";
import type { LivePlayerApi } from "../player/playerSession";
import { changeRows } from "./printMotion";

// Carry the selected colour all the way to the hairline above its collection.
// The title moves with the field while the other two bands peel away.
function revealRoom(dialog: HTMLDialogElement, room: HTMLElement) {
  const band = dialog.querySelector('[aria-pressed="true"]')!.getBoundingClientRect();
  const rule = room.querySelector(".m-room-rule")!.getBoundingClientRect();
  dialog.style.setProperty("--travel", `${rule.top - band.top - band.height / 2}px`);
  dialog.setAttribute("data-picking", "");

  // Lead with the actual content. Only the first few visible items move,
  // including when a book filter is still applied from a previous visit.
  const items = room.querySelectorAll(".m-cover-grid > article:not([hidden]), .m-peak, .m-game-cards");
  const start = room.dataset.mCollection === "0" ? "translateY(16px) rotate(-3deg)"
    : room.dataset.mCollection === "1" ? "translateY(28px)" : "scale(.92)";
  [...items].slice(0, 6).forEach((item, i) => {
    // The curtain uncovers the lower rows first.
    item.animate([{ transform: start, opacity: .35 }, { transform: "none", opacity: 1 }], {
      duration: 245, delay: 270 - Math.floor(i / 2) * 48 + (i % 2) * 22, easing: EASE, fill: "backwards",
    });
  });

  return dialog.animate([
    { clipPath: getComputedStyle(dialog).clipPath },
    { clipPath: "inset(0)", offset: .24, easing: "cubic-bezier(.65,0,.15,1)" },
    { clipPath: `inset(${rule.top}px ${dialog.clientWidth - rule.right}px ${dialog.clientHeight - rule.top - 1}px ${rule.left}px)` },
  ], { duration: 420, fill: "forwards" });
}

// Keep the native modal and its inert background alive until the last frame.
// An interrupted resize or page swap must release the top layer immediately.
function panel(dialog: HTMLDialogElement, mq: MediaQueryList, signal: AbortSignal) {
  const close = dialog.querySelector<HTMLButtonElement>("button")!;
  const sheet = dialog.querySelector<HTMLElement>(".m-sheet");
  const cover = sheet?.querySelector("img");
  let from: HTMLElement | undefined;
  let leaving: Animation | undefined;

  function finish() {
    leaving?.cancel();
    leaving = undefined;
    dialog.close();
    dialog.removeAttribute("data-closing");
    dialog.removeAttribute("data-picking");
    dialog.style.removeProperty("--travel");
    dialog.removeAttribute("data-flight");
    dialog.style.removeProperty("--shelf");
    from?.setAttribute("aria-expanded", "false");
    if (mq.matches && !signal.aborted) from?.focus({ preventScroll: true });
    from = undefined;
  }
  function dismiss(room?: HTMLElement) {
    if (!dialog.open || leaving) return;
    if (!motionAllowed() || !dialog.animate) return finish();
    dialog.setAttribute("data-closing", "");
    if (room) {
      leaving = revealRoom(dialog, room);
    } else {
      const flight = cover && dialog.hasAttribute("data-flight");
      const target = flight ? cover : sheet ?? dialog;
      const end = flight ? { transform: "var(--shelf)" }
        : sheet ? { transform: "translateY(100%)" } : { clipPath: "var(--curtain-fold)" };
      leaving = target.animate([end], {
        duration: 200, easing: "cubic-bezier(.45,0,.23,1)", fill: "forwards",
      });
    }
    leaving.onfinish = finish;
  }

  close.addEventListener("click", () => dismiss(), { signal });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    dismiss();
  }, { signal });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dismiss();
  }, { signal });
  dialog.addEventListener("keydown", (event) => {
    // Native overscroll containment covers wheel and touch, but WebKit
    // still forwards paging keys to the page if the sheet can't scroll.
    if (["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"].includes(event.key)) {
      const scroller = sheet ?? dialog;
      if (scroller.scrollHeight <= scroller.clientHeight) event.preventDefault();
      return;
    }
    if (event.key !== "Tab") return;
    const last = [...dialog.querySelectorAll<HTMLElement>("button, a[href]")].at(-1)!;
    if (event.target !== (event.shiftKey ? close : last)) return;
    event.preventDefault();
    (event.shiftKey ? last : close).focus();
  }, { signal });

  function reset() {
    if (dialog.open) finish();
  }
  mq.addEventListener("change", reset, { signal });
  window.addEventListener("pagehide", reset, { signal });
  signal.addEventListener("abort", reset, { once: true });

  return {
    show(trigger: HTMLElement) {
      if (!mq.matches || dialog.open) return;
      from = trigger;
      trigger.setAttribute("aria-expanded", "true");
      dialog.showModal();
      close.focus({ preventScroll: true });
      if (!sheet || !cover) return;
      sheet.scrollTop = 0;
      if (!motionAllowed() || !sheet.animate) return;
      // Keep the sheet scrollable on short screens. Otherwise the real
      // cover can travel out of its bounds, back to the tapped shelf slot.
      if (sheet.scrollHeight > sheet.clientHeight) {
        sheet.animate([{ transform: "translateY(100%)" }, { transform: "none" }], { duration: 300, easing: EASE });
        return;
      }
      const slot = trigger.getBoundingClientRect();
      const dest = cover.getBoundingClientRect();
      const move = `translate(${slot.left - dest.left}px, ${slot.top - dest.top}px)`;
      dialog.style.setProperty("--shelf", `${move} scale(${slot.width / dest.width})`);
      dialog.setAttribute("data-flight", "");
    },
    dismiss,
  };
}

function mountSleeves(root: HTMLElement, player: LivePlayerApi, signal: AbortSignal) {
  const sleeves = [...root.querySelectorAll<HTMLElement>("[data-m-song]")];
  for (const [index, sleeve] of sleeves.entries()) {
    sleeve.querySelector("[data-m-play]")?.addEventListener("click", () => player.activate(index), { signal });
  }

  // The shared player publishes time updates too. Only touch the previous
  // and current covers, and only when a track or its transport state changes.
  let selected: HTMLElement | undefined;
  let previousState: string | undefined;
  const unsubscribe = player.subscribe(({ state, index }) => {
    const next = state === "ready" || state === "empty" ? undefined : sleeves[index];
    if (selected === next && previousState === state) return;
    previousState = state;
    for (const sleeve of new Set([selected, next])) {
      if (!sleeve) continue;
      const current = sleeve === next;
      const playing = current && (state === "playing" || state === "loading");
      sleeve.toggleAttribute("data-current", current);
      sleeve.dataset.playing = String(playing);
      sleeve.toggleAttribute("data-audible", current && state === "playing");
      const button = sleeve.querySelector("[data-m-play]");
      const action = playing ? "Pause" : current && state === "error" ? "Retry" : "Play";
      button?.setAttribute("aria-label", `${action} ${sleeve.querySelector("h3")!.textContent} by ${sleeve.querySelector("p")!.textContent}`);
    }
    selected = next;
  });
  signal.addEventListener("abort", unsubscribe, { once: true });
}

function mountBooks(root: HTMLElement, mq: MediaQueryList, signal: AbortSignal) {
  const filters = [...root.querySelectorAll<HTMLButtonElement>("[data-m-filter]")];
  const books = [...root.querySelectorAll<HTMLElement>("[data-m-book]")];
  const heading = root.querySelector<HTMLElement>("#m-reading")!;
  for (const button of filters) {
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      const kind = button.dataset.mFilter;
      for (const item of filters) item.setAttribute("aria-pressed", String(item === button));
      // After filtering from deep in the shelf, keep the controls where
      // they were and show the first match directly beneath them.
      const offset = heading.getBoundingClientRect().bottom;
      if (offset < 0) window.scrollBy({ top: offset, behavior: "instant" });
      changeRows(books, () => {
        for (const book of books) book.hidden = kind !== "all" && book.dataset.mBook !== kind;
      });
    }, { signal });
  }

  const view = root.querySelector<HTMLDialogElement>("#m-book-view")!;
  const preview = panel(view, mq, signal);
  for (const [i, book] of books.entries()) {
    const trigger = book.querySelector<HTMLButtonElement>("[data-m-preview]")!;
    trigger.addEventListener("click", () => {
      view.querySelector("img")!.src = book.querySelector("img")!.src;
      view.querySelector("h2")!.textContent = book.querySelector("h3")!.textContent;
      view.querySelector("[data-m-book-kind]")!.textContent = book.dataset.mBook!;
      view.querySelector("[data-m-book-index]")!.textContent = String(i + 1).padStart(2, "0");
      view.querySelector("a")!.href = book.querySelector("a")!.href;
      preview.show(trigger);
    }, { signal });
  }
}

function mountRecords(root: HTMLElement, signal: AbortSignal) {
  const cards = [...root.querySelectorAll<HTMLButtonElement>("[data-m-game]")];
  const records = [...root.querySelectorAll<HTMLElement>("[data-m-game-panel]")];
  function select(index: number) {
    cards.forEach((card, i) => {
      card.setAttribute("aria-expanded", String(i === index));
      records[i]!.hidden = i !== index;
    });
    records[index]?.scrollIntoView({ block: "nearest", behavior: motionAllowed() ? "smooth" : "instant" });
  }
  select(-1);
  cards.forEach((card, i) => {
    card.addEventListener("click", () => select(records[i]!.hidden ? i : -1), { signal });
    records[i]!.querySelector("[data-m-game-close]")!.addEventListener("click", () => {
      select(-1);
      card.focus({ preventScroll: true });
      card.scrollIntoView({ block: "nearest", behavior: "instant" });
    }, { signal });
  });
}

export function mountMobileOutside(root: HTMLElement, player: LivePlayerApi, mq: MediaQueryList, signal: AbortSignal) {
  const dock = root.querySelector<HTMLButtonElement>("[data-m-room-open]")!;
  const label = dock.querySelector("[data-m-room-label]")!;
  const count = dock.querySelector("[data-m-room-count]")!;
  const dialog = root.querySelector<HTMLDialogElement>("#m-curtain")!;
  const curtain = panel(dialog, mq, signal);
  const choices = [...root.querySelectorAll<HTMLButtonElement>("[data-m-room]")];
  const rooms = [...root.querySelectorAll<HTMLElement>("[data-m-collection]")];
  function select(index: number) {
    root.dataset.room = String(index);
    const choice = choices[index]!;
    label.textContent = choice.querySelector(".m-band-name")!.textContent;
    count.textContent = choice.querySelector(".m-band-total b")!.textContent;
    for (const [i, room] of rooms.entries()) {
      room.hidden = index !== i;
      choices[i]!.setAttribute("aria-pressed", String(index === i));
    }
  }
  dock.addEventListener("click", () => curtain.show(dock), { signal });
  choices.forEach((choice, index) => {
    choice.addEventListener("click", () => {
      if (dialog.hasAttribute("data-closing")) return;
      const room = rooms[index]!;
      if (!room.hidden) return curtain.dismiss();
      select(index);
      window.scrollTo({ top: 0, behavior: "instant" });
      curtain.dismiss(room);
    }, { signal });
  });

  // Desktop section links and the persistent player's #m-music shortcut
  // must still reveal the right content on a small viewport.
  function followHash() {
    if (!mq.matches) return;
    const id = location.hash.replace(/^#(m-)?/, "m-");
    const index = rooms.findIndex((room) => room.getAttribute("aria-labelledby") === id);
    if (index < 0) return;
    select(index);
    rooms[index]!.scrollIntoView({ block: "start", behavior: "instant" });
  }

  mountSleeves(root, player, signal);
  mountBooks(root, mq, signal);
  mountRecords(root, signal);
  select(0);
  followHash();
  window.addEventListener("hashchange", followHash, { signal });
  mq.addEventListener("change", followHash, { signal });
}
