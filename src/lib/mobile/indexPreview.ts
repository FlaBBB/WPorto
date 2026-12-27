// Only an explicit ?motion=0…13 or a live Index transition can start a
// comparison. Never inherit a previous experiment from the tab.
const choices = [
  "Original", "Overprint", "Columns", "Book spine", "Type zoom", "Diagonal",
  "Mosaic", "Rail pull", "Six rules", "Fan", "Card stack",
  "Title lift", "Load line", "Window",
];
const VALID = /^(?:[0-9]|1[0-3])$/;
const LEGACY_KEY = "flab-index-preview";
let active: string | null = null;

export function previewVariant(): string | null {
  return active;
}

export function mountIndexPreview(menu: HTMLElement) {
  active = null;
  try {
    sessionStorage.removeItem(LEGACY_KEY);
  } catch {}
  const heading = menu.querySelector(".m-index-head > span");
  if (!heading) return;

  const arrival = document.querySelector<HTMLElement>('.pc-cover[data-state="covered"][data-index-preview]');
  const initial = new URLSearchParams(location.search).get("motion") ?? arrival?.dataset.indexPreview;
  if (!initial || !VALID.test(initial)) return;
  active = initial;

  const select = document.createElement("select");
  select.setAttribute("aria-label", "Site index transition");
  select.className = "m-motion-choice";
  choices.forEach((name, i) => select.add(new Option(i.toString().padStart(2, "0") + " " + name, String(i))));
  select.add(new Option("Exit preview", "exit"));
  select.value = initial;
  const update = () => {
    const exit = select.value === "exit";
    if (exit) {
      active = null;
      select.replaceWith(heading);
      const url = new URL(location.href);
      url.searchParams.delete("motion");
      history.replaceState(history.state, "", url);
      return;
    }
    active = select.value;
    const url = new URL(location.href);
    if (url.searchParams.has("motion")) {
      url.searchParams.set("motion", select.value);
      history.replaceState(history.state, "", url);
    }
  };
  heading.replaceWith(select);
  select.addEventListener("change", update);
}
