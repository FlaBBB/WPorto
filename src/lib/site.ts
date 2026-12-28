import type Swup from "swup";
import { keepCurrentVisible } from "./currentMarker";
import { mountFloatingPlayer } from "./player/floatingPlayer";
import { createMusicPlayer } from "./player/musicPlayer";
import { mountOutside } from "./outside";
import { mountPageWidgets } from "./pageWidgets";
import { mountMobileHybrid } from "./mobile/hybrid";
import { attachVisitMotion, initShellMotion, startRooms } from "./motion";

export function initSite() {
  let page = new AbortController();
  let swup: Swup | undefined;
  let loadingSwup = false;
  const mobile = window.matchMedia("(max-width: 700px)");
  initShellMotion(page.signal, () => !!swup);

  const dock = document.querySelector<HTMLElement>("[data-floating-player]")!;
  const player = createMusicPlayer(dock.querySelector<HTMLAudioElement>("[data-audio]")!);
  mountFloatingPlayer(dock, player);

  function mountPage() {
    const { signal } = page;
    keepCurrentVisible(signal);
    mountPageWidgets(signal);
    mountMobileHybrid(player, signal);
    const outside = document.querySelector<HTMLElement>("[data-outside]");
    if (outside) {
      let desktopOutside: AbortController | undefined;
      const syncOutside = () => {
        if (mobile.matches) {
          desktopOutside?.abort();
          desktopOutside = undefined;
          return;
        }
        if (!desktopOutside) {
          desktopOutside = new AbortController();
          mountOutside(outside, player, desktopOutside.signal);
        }
      };
      syncOutside();
      mobile.addEventListener("change", syncOutside, { signal });
      signal.addEventListener("abort", () => {
        desktopOutside?.abort();
        desktopOutside = undefined;
      }, { once: true });
    }
  }
  mountPage();

  // Keep native document loads and BFCache for visitors who never use audio.
  // Lazy-load Swup only once playback starts so silent visits skip its bundle.
  const stopSwupWatch = player.subscribe(({ state }) => {
    if (swup || loadingSwup || (state !== "loading" && state !== "playing" && state !== "paused")) return;
    loadingSwup = true;
    void Promise.all([import("swup"), import("@swup/head-plugin")]).then(
      ([{ default: SwupCtor }, { default: SwupHeadPlugin }]) => {
        stopSwupWatch();
        swup = new SwupCtor({
          containers: ["#x2-bar", "#m-chrome", "#main", "#contact"],
          animationSelector: false,
          // Native fragment jumps (e.g. Contact) create history entries with null
          // state. Swup still needs to render their page when returning from another.
          skipPopStateHandling: (event) => event.state != null && event.state.source !== "swup",
          plugins: [new SwupHeadPlugin({ awaitAssets: true })],
          linkSelector: 'a[href]:not([href^="#"]):not([download])',
        });
        attachVisitMotion(swup);
        swup.hooks.before("content:replace", () => page.abort());
        swup.hooks.on("content:replace", () => {
          page = new AbortController();
          mountPage();
        });
        swup.hooks.on("page:view", (visit) => {
          startRooms(68, true, page.signal);
          const target = visit.to.hash ? swup?.getAnchorElement(visit.to.hash) : null;
          const focusTarget = target ?? document.getElementById("main");
          if (focusTarget instanceof HTMLElement) {
            if (focusTarget.tabIndex < 0) focusTarget.tabIndex = -1;
            focusTarget.focus({ preventScroll: true });
          }
        });
      },
      () => {
        loadingSwup = false;
      },
    );
  });
}
