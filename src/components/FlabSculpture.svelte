<script lang="ts">
  import { onMount } from "svelte";
  import { FLAB_PATH, FLAB_FILL_RULE, FLAB_VIEWBOX } from "../lib/flabMark";
  import { ownerName } from "../lib/portfolio";
  import {
    AMBIENT_DPR,
    buildField,
    clamp01,
    MAX_DPR,
    MAX_ROT_Y,
    type Field,
  } from "../lib/sculptureField";
  import { createGlyphSprites, type GlyphSprites } from "../lib/sculptureGlyphs";
  import { drawAmbient, drawField, type SculpturePose } from "../lib/sculptureRender";

  declare global {
    interface Window {
      /**
       * Set once the opening can draw its own mark. The loading screen reads it
       * (and listens for `flab:ready`) before handing the stage over.
       */
      __flabReady?: boolean;
    }
  }

  /**
   * The opening sculpture. Its assembled target is sampled from the same filled
   * `flab` geometry that renders the header logo, so the gathered shape is the
   * real mark rather than an approximation.
   *
   * The mark is a door, not a scroll scene. The section holds the viewport and
   * the page beneath it does not move until the visitor opens the mark: the
   * click breaks it into a depth-varied star cloud and lifts the surface from
   * the opening's dark to the site's paper. The mark is the only way in —
   * scrolling, swiping and stray key presses leave the door closed, so the
   * opening is never dismissed by an accident of crossing the page. It is a real
   * button, so the keyboard opens it the way a button is meant to.
   *
   * A second, sparse ambient population drifts on its own clock behind the mark so
   * the sky stays alive at rest without touching the mark's legibility.
   */

  let scene: HTMLDivElement;
  let sticky: HTMLDivElement;
  let field: HTMLDivElement;
  let trigger: HTMLButtonElement | undefined;
  let canvas: HTMLCanvasElement | undefined;
  let context: CanvasRenderingContext2D | undefined;
  let ambientCanvas: HTMLCanvasElement | undefined;
  let ambientContext: CanvasRenderingContext2D | undefined;

  let motionEnabled = $state(false);
  let collapsed = $state(false);
  /**
   * Whether the door has been opened. False means the page is held at the
   * opening: the document does not scroll and the mark is the only way in.
   */
  let opened = $state(false);
  // Published as `data-gather` for the tests and for the stylesheet: 1 is fully
  // assembled, 0 fully scattered.
  let built = $state.raw<Field | undefined>(undefined);
  let width = $state(0);
  let height = $state(0);
  let dpr = 1;
  let ambientDpr = 1;

  /**
   * How far the mark is broken apart.
   *
   * The click sets a target and the render loop eases toward it, because the
   * gesture is a single event rather than a continuous input: there is no
   * visitor-driven position to stay in sync with, so the break can have a shape.
   */
  let gather = $state(1);
  let gatherTarget = 1;

  /**
   * How far the handover drift has travelled, 0 to 1.
   *
   * The sky slides upward rather than fading in place: the stars keep their
   * scatter and gain vertical travel, so the gesture reads as the camera pulling
   * up out of the opening. It runs on its own clock (DRIFT_MS) because the break
   * and the drift are two different motions that happen to overlap.
   */
  let driftProgress = $state(0);

  /**
   * The opening's identity cue belongs to the assembled mark, so it hands off as
   * the cloud breaks rather than riding the scene's exit up into the fixed
   * header. It is a function of the break alone, like the cloud itself.
   */
  let captionFade = $derived(clamp01((gather - 0.55) / 0.35));

  /**
   * How far the sky has slid up, as a fraction of the viewport.
   *
   * The handover does not fade the field in place: the stars travel upward in
   * parallax, so the gesture reads as the camera pulling up out of the opening
   * rather than a picture being dimmed. 0 is at rest, 1 is a full viewport of
   * travel, and it is driven by `driftProgress`.
   */
  let parallax = $derived(driftProgress);

  /**
   * How far the surface has lifted from the opening's dark to the site's paper.
   *
   * It runs on the same clock as the drift, so the paper arrives as the sky
   * leaves the top of the frame. Slightly ahead of the drift so the light is
   * already moving when the stars start travelling — a ground that changes only
   * after the sky has gone reads as two separate events.
   */
  let surfaceLift = $derived(clamp01(driftProgress * 1.15));


  // The header and the page ground sit outside this component, so the lift is
  // published on the document for them to read.
  $effect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.style.setProperty(
      "--surface-lift",
      surfaceLift.toFixed(3),
    );
  });

  let frame = 0;
  let running = false;
  let visible = true;
  let clock = 0;
  /** When the previous frame ran, for a break that keeps its wall-clock length. */
  let lastFrameMs = 0;
  let lastMainDraw = 0;
  let lastAmbientDraw = 0;

  /**
   * The rasterised glyphs every star is blitted from. They are built once the
   * opening can draw, and rebuilt when the page's monospace face has loaded.
   */
  let sprites: GlyphSprites | undefined;

  // The field's body rotation. It is read only by the renderer, which is why it
  // is a plain value rather than reactive state written on every frame.
  let bodyRotationY = 0;

  let fontFamily = "ui-monospace, monospace";

  /** The handover's length: the sky's upward drift and the surface lift together. */
  const DRIFT_MS = 1000;

  /** The break's step per 60 Hz frame, as a fraction of the remaining distance. */
  const BREAK_STEP = 0.075;
  /**
   * A single stalled frame still has to leave the break visible: without a cap,
   * one very long frame on a software-rendered engine can jump the cloud from
   * whole to gone and skip the pose the gesture is made of.
   */
  const BREAK_MAX_STEP = 0.5;
  /** At full assembly only the glyphs change, so the field repaints less often. */
  const IDLE_MAIN_MS = 66;
  /** The ambient sky is the only moving layer at rest; 30 Hz is plenty. */
  const IDLE_AMBIENT_MS = 33;

  /**
   * The pose handed to the renderer. It is mutated in place so a frame does not
   * allocate a new object for every draw.
   */
  const pose: SculpturePose = {
    gather: 1,
    parallax: 0,
    surfaceLift: 0,
    clock: 0,
    bodyRotationY: 0,
  };

  function syncPose() {
    pose.gather = gather;
    pose.parallax = parallax;
    pose.surfaceLift = surfaceLift;
    pose.clock = clock;
    pose.bodyRotationY = bodyRotationY;
  }

  function renderMain(now: number) {
    if (!context || !built || !sprites) return;
    syncPose();
    drawField(context, width, height, dpr, built, pose, sprites);
    lastMainDraw = now;
  }

  function renderAmbient(now: number) {
    if (!ambientContext || !built || !sprites) return;
    syncPose();
    drawAmbient(ambientContext, width, height, ambientDpr, built, pose, sprites);
    lastAmbientDraw = now;
  }

  function tick(now: number) {
    frame = 0;
    // performance.now() is a monotonic clock, so the ambient drift and glyph
    // rotation are refresh-rate independent and never accumulate frame drift.
    clock = now / 1000;

    /*
      The break is an event, not a position, so it eases toward its target
      instead of tracking an input. The step is the same 7.5% of the remaining
      distance the 60 Hz loop always used, but scaled by the frame's real elapsed
      time: on a slower machine the gesture still lands in about 0.9s instead of
      stretching to several seconds. The first frame after the click always uses
      a nominal 60 Hz step, so the mark starts moving from the click itself.
    */
    const delta = gatherTarget - gather;
    if (Math.abs(delta) > 0.004) {
      const elapsed = lastFrameMs > 0 ? Math.max(0, now - lastFrameMs) : 1000 / 60;
      const step = Math.min(
        BREAK_MAX_STEP,
        1 - Math.pow(1 - BREAK_STEP, elapsed / (1000 / 60)),
      );
      gather = clamp01(gather + delta * step);
    } else if (gather !== gatherTarget) {
      gather = gatherTarget;
    }
    lastFrameMs = now;

    // One rotation drives the whole field, so the stars cannot drift away from the
    // mark they belong to.
    bodyRotationY = Math.sin(clock * 0.12) * MAX_ROT_Y * (1 - gather);

    /*
      At full assembly the mark is static apart from its glyphs. Repainting a
      900-star field every frame only to swap a few glyphs costs the visitor's
      machine far more than the effect is worth, so the mark redraws at a
      readable cadence while the sky — the layer that is actually moving — keeps
      its own. The break and the handover always draw every frame.
    */
    const atRest = gather === 1 && gatherTarget === 1 && parallax === 0;
    if (!atRest || now - lastAmbientDraw >= IDLE_AMBIENT_MS) {
      renderAmbient(now);
    }
    if (!atRest || now - lastMainDraw >= IDLE_MAIN_MS) {
      renderMain(now);
    }

    /*
      The loop keeps running until the break has landed, even once the opening has
      scrolled out of view. Otherwise the scroll that follows the click would
      freeze the cloud mid-scatter and leave the mark half-broken behind the page.
    */
    const settling = Math.abs(gatherTarget - gather) > 0.004;
    if (motionEnabled && !document.hidden && (visible || settling)) {
      frame = requestAnimationFrame(tick);
    } else {
      running = false;
    }
  }

  function start() {
    if (running || !motionEnabled || document.hidden) return;
    if (!visible && Math.abs(gatherTarget - gather) <= 0.004) return;
    running = true;
    frame = requestAnimationFrame(tick);
  }

  /**
   * Fit the backing store to the stage at the capped device-pixel ratio, and
   * keep the CSS box at the logical size. The renderer works in logical pixels,
   * so the transform does the scaling rather than every star.
   */
  function sizeCanvas(target: HTMLCanvasElement, ratio: number) {
    target.width = Math.max(1, Math.round(width * ratio));
    target.height = Math.max(1, Math.round(height * ratio));
    target.style.width = `${width}px`;
    target.style.height = `${height}px`;
  }

  function resize() {
    if (!canvas || !ambientCanvas) return;
    const rect = field.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    const ratio = window.devicePixelRatio || 1;
    dpr = Math.min(ratio, MAX_DPR);
    ambientDpr = Math.min(ratio, AMBIENT_DPR);
    sizeCanvas(canvas, dpr);
    sizeCanvas(ambientCanvas, ambientDpr);
    built = buildField(width, height);
    const now = performance.now();
    clock = now / 1000;
    bodyRotationY = Math.sin(clock * 0.12) * MAX_ROT_Y * (1 - gather);
    renderAmbient(now);
    renderMain(now);
  }

  /**
   * Open the door.
   *
   * The break and the surface lift are one gesture: the mark scatters, the page
   * underneath is released, and the dark gives way to paper. It is idempotent —
   * a pointer click and a keyboard activation can both land, and the second one
   * is a no-op rather than a second transition.
   */
  function open() {
    if (opened) return;
    opened = true;
    gatherTarget = 0;
    // The gesture starts at the click, not at the end of the last idle frame.
    lastFrameMs = 0;
    start();

    // The document is released in the same frame the mark starts moving, so the
    // visitor can follow the break down into the page rather than waiting it out.
    document.documentElement.removeAttribute("data-opening-held");

    /*
      The handover is a drift, not a jump.

      The sky does not fade where it is: it slides upward in parallax while the
      ground lifts from the opening's dark to the site's paper, and only then does
      the page change. One second is the whole gesture — long enough that the
      stars visibly travel, short enough that it never feels like waiting.

      The drift is driven by the same clock as the surface lift (see `drift` and
      `surfaceLift`), so the paper arrives exactly as the sky leaves the top.
    */
    const driftStart = performance.now();
    const drift = () => {
      const elapsed = performance.now() - driftStart;
      driftProgress = clamp01(elapsed / DRIFT_MS);
      if (driftProgress < 1) {
        requestAnimationFrame(drift);
        return;
      }
      // The opening hands over to About: the site is a set of pages now, so
      // there is nothing below the mark to scroll to. `__flabHoldPage` lets a
      // test keep the opening in place while it samples the handover.
      if ((window as unknown as { __flabHoldPage?: boolean }).__flabHoldPage) {
        return;
      }

      /*
        Where the browser supports cross-document view transitions, the
        navigation itself keeps this frame on screen and cross-fades it into
        About. Otherwise the document cut would land while the star field is
        still the brightest thing on the page, so fade the sky to the paper
        first — the next page starts on that same paper.
      */
      if ("onpageswap" in window) {
        window.location.assign("/about/");
        return;
      }
      field.classList.add("is-leaving");
      window.setTimeout(() => window.location.assign("/about/"), 240);
    };
    requestAnimationFrame(drift);
  }

  function removeCanvases() {
    canvas?.remove();
    ambientCanvas?.remove();
    canvas = undefined;
    context = undefined;
    ambientCanvas = undefined;
    ambientContext = undefined;
  }

  function enableMotion() {
    motionEnabled = true;
    collapsed = false;

    if (!canvas) {
      const nextCanvas = document.createElement("canvas");
      nextCanvas.setAttribute("aria-hidden", "true");
      nextCanvas.className = "sculpture-canvas";
      const nextContext = nextCanvas.getContext("2d");

      const nextAmbient = document.createElement("canvas");
      nextAmbient.setAttribute("aria-hidden", "true");
      nextAmbient.className = "sculpture-ambient";
      const nextAmbientContext = nextAmbient.getContext("2d");

      // A canvas without a 2D context can never draw, so keep the SVG mark and
      // collapse the scene rather than leaving a dead sticky spacer.
      if (!nextContext || !nextAmbientContext) {
        motionEnabled = false;
        collapsed = true;
        return;
      }

      field.append(nextAmbient, nextCanvas);
      ambientCanvas = nextAmbient;
      ambientContext = nextAmbientContext;
      canvas = nextCanvas;
      context = nextContext;
    }

    /*
      Every star is a pre-rasterised glyph from here on. Building the sprites
      before the first frame keeps the opening's first paint a single blit loop
      instead of a font parse per star, and it is cheap enough to do on the
      first frame rather than behind a spinner.
    */
    if (!sprites) {
      sprites = createGlyphSprites(fontFamily);
      if (!sprites) {
        removeCanvases();
        motionEnabled = false;
        collapsed = true;
        return;
      }
    }

    resize();
    // If the field could not be built at all, the stage would be blank; fall back
    // to the SVG mark and collapse the scene instead.
    if (!built) {
      removeCanvases();
      motionEnabled = false;
      collapsed = true;
      return;
    }
    start();
  }

  function disableMotion() {
    motionEnabled = false;
    collapsed = true;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    running = false;
    removeCanvases();
    // The sprites are the only large allocation the stage holds; let them go
    // while motion is off, and rebuild them if it comes back.
    sprites = undefined;
    bodyRotationY = 0;
    gather = 1;
    gatherTarget = 1;
    lastFrameMs = 0;
    // Without motion there is no door to open, so the page is never held.
    document.documentElement.removeAttribute("data-opening-held");
  }

  onMount(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    fontFamily =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--font-mono")
        .trim() || fontFamily;

    function syncPreference() {
      if (motionQuery.matches) disableMotion();
      else enableMotion();
    }

    const resizeObserver = new ResizeObserver(() => {
      if (!motionEnabled) return;
      resize();
      start();
    });
    resizeObserver.observe(field);
    resizeObserver.observe(scene);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) start();
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(field);

    function handleVisibility() {
      if (document.hidden) {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        running = false;
      } else {
        start();
      }
    }

    document.addEventListener("visibilitychange", handleVisibility);
    motionQuery.addEventListener("change", syncPreference);
    syncPreference();

    /*
      The sprites are rasterised from the page's own monospace face. Until the
      face has loaded the browser falls back to a system monospace, so the first
      frames are drawn from fallback glyphs; once the real face is ready the
      sprites are rebuilt and the two layers are redrawn in place. Without this
      the mark would keep the fallback type for as long as the page lived.
    */
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (disposed || !motionEnabled) return;
        const next = createGlyphSprites(fontFamily);
        if (!next) return;
        sprites = next;
        const now = performance.now();
        clock = now / 1000;
        renderAmbient(now);
        renderMain(now);
      });
    }

    /*
      The first frame is already on the canvas (resize drew it synchronously), so
      the loading screen can crossfade to the real mark. This also fires when the
      canvas is unavailable and the static mark remains, so the screen never
      outlives the opening it is covering.
    */
    window.__flabReady = true;
    window.dispatchEvent(new CustomEvent("flab:ready"));

    return () => {
      disposed = true;
      motionQuery.removeEventListener("change", syncPreference);
      document.removeEventListener("visibilitychange", handleVisibility);
      document.documentElement.removeAttribute("data-opening-held");
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      if (frame) cancelAnimationFrame(frame);
      removeCanvases();
      sprites = undefined;
    };
  });
</script>

<div
  class="sculpture"
  data-opening
  style:--caption-fade={captionFade}
  data-motion={motionEnabled ? "on" : "off"}
  data-collapsed={collapsed ? "true" : "false"}
  data-opened={opened ? "true" : "false"}
  data-gather={gather.toFixed(3)}
  style:--surface-lift={surfaceLift.toFixed(3)}
  data-focal={Math.round(built?.focalLength ?? 0)}
  data-depth-bound={Math.round(built?.depthBound ?? 0)}
  data-glyph-variety={built?.glyphVariety ?? 0}
  data-depth-extent={Math.round(built?.depthExtent ?? 0)}
>
  <div class="sculpture-scene" bind:this={scene}>
    <div class="sculpture-sticky" bind:this={sticky}>
      <div class="sculpture-field" bind:this={field}>
        <!--
          The mark is the door. It is a real button so the keyboard and assistive
          technology can open it, and the filled SVG inside is both the visible
          affordance and the reduced-motion / no-JavaScript fallback — the same
          geometry the particle targets are sampled from.
        -->
        <button
          class="flab-trigger"
          bind:this={trigger}
          type="button"
          aria-label="Open the portfolio"
          onclick={() => open()}
        >
          <span class="flab-mark" aria-hidden="true">
            <svg viewBox={`0 0 ${FLAB_VIEWBOX.width} ${FLAB_VIEWBOX.height}`}>
              <path d={FLAB_PATH} fill="currentColor" fill-rule={FLAB_FILL_RULE} />
            </svg>
          </span>
        </button>
      </div>
      <div class="opening-caption">
        <div class="opening-identity">
          <p>{ownerName}</p>
          <p>Web applications. Realtime systems.</p>
        </div>
        <p class="opening-scroll">
          Click the mark <span aria-hidden="true">↗</span>
        </p>
      </div>
    </div>
  </div>
</div>

<style>
  .sculpture {
    position: relative;
    width: 100%;
  }
  .sculpture-scene {
    position: relative;
    height: auto;
  }
  /* Static fallback: the mark sets its own height and the scene stays short. */
  .sculpture-sticky {
    position: relative;
    display: grid;
    place-items: center;
    padding-block: clamp(3.5rem, 12vh, 7rem);
  }
  .sculpture-field {
    position: relative;
    width: 100%;
    display: grid;
    place-items: center;
    overflow: hidden;
  }
  .opening-caption {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    justify-content: space-between;
    gap: 1rem;
    width: 100%;
    padding: 2rem var(--gutter) 0;
    pointer-events: none;
  }
  .opening-identity {
    display: grid;
    gap: 0.3rem;
    font-size: 0.875rem;
  }
  .opening-identity p:first-child {
    font-weight: 600;
    letter-spacing: -0.02em;
    /* The caption sits on the opening's dark, so it takes the opening's ink. */
    color: var(--opening-ink);
  }
  .opening-identity p:last-child,
  .opening-scroll {
    color: var(--opening-muted);
    font: 400 0.6875rem/1.5 var(--font-mono);
    transition: color 700ms cubic-bezier(0.4, 0, 0.2, 1) 350ms;
  }
  .opening-scroll {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  .opening-scroll span {
    color: var(--opening-accent);
    font-size: 1.125rem;
    transition: color 700ms cubic-bezier(0.4, 0, 0.2, 1) 350ms;
  }
  .flab-mark {
    width: 100%;
    display: grid;
    place-items: center;
    color: var(--opening-ink);
  }
  .flab-mark svg {
    width: min(66vw, 20rem);
    height: auto;
    display: block;
  }
  @media (min-width: 760px) {
    .flab-mark svg {
      width: min(44vw, 40rem);
    }
  }
  /*
    Full-motion pre-paint: match the fitted canvas mark exactly (same width
    ratio, 40rem cap and 52vh height cap) so the server SVG does not shrink or
    jump when the component hydrates. The static reduced-motion/no-JS layout
    above stays compact.
  */
  :global(html.motion) .flab-mark svg {
    width: min(66vw, 20rem, calc(52vh * 402 / 272));
    width: min(66vw, 20rem, calc(52dvh * 402 / 272));
  }
  @media (min-width: 760px) {
    :global(html.motion) .flab-mark svg {
      width: min(44vw, 40rem, calc(52vh * 402 / 272));
      width: min(44vw, 40rem, calc(52dvh * 402 / 272));
    }
  }
  /* Reserve the field before hydration as well as the fitted mark. */
  :global(html.motion) .sculpture-field,
  .sculpture[data-motion="on"]:not([data-collapsed="true"]) .sculpture-field {
    height: 100%;
  }
  .sculpture[data-motion="on"]:not([data-collapsed="true"]) .flab-mark {
    position: absolute;
    inset: 0;
    opacity: 0;
    visibility: hidden;
  }
  /* The canvases are created in JS, so they cannot receive Svelte's scoped
     class; without :global they would sit in flow and stretch the field. */
  :global(.sculpture-ambient),
  :global(.sculpture-canvas) {
    position: absolute;
    inset: 0;
    display: block;
  }
  :global(.sculpture-ambient) {
    z-index: 1;
    pointer-events: none;
  }
  :global(.sculpture-canvas) {
    z-index: 2;
    /* The canvas paints the mark; the button over it is what takes the click. */
    pointer-events: none;
  }
  /*
    Browsers without cross-document view transitions cannot keep this frame on
    screen while About loads. Fade the sky to the paper first, so the document
    cut lands on the paper the next page starts from instead of on the stars.
  */
  .sculpture-field:global(.is-leaving) :global(.sculpture-canvas),
  .sculpture-field:global(.is-leaving) :global(.sculpture-ambient) {
    opacity: 0;
    transition: opacity 240ms cubic-bezier(0.4, 0, 0.2, 1);
  }

  /*
    The opening holds the viewport. There is no second screen of scroll to
    travel through: the mark is the door, and the page beneath it is released on
    the click. The dark surface is the opening's own, and it lifts to the site's
    paper only once the mark has finished scattering — a surface that turns
    light while the stars are still on it would erase them.
  */
  :global(html.motion) .sculpture-scene,
  .sculpture[data-motion="on"] .sculpture-scene {
    /* Full-bleed: the opening is the whole viewport, and the fixed header floats
       over it rather than shortening it. */
    height: 100vh;
    height: 100dvh;
    /*
      The stage paints nothing. The sky is a background for the page, not a panel
      inside it: a surface here would draw a visible edge where the stage ends and
      the page begins, which is exactly the box the opening is meant not to have.
      The ground is owned by <html>, which mixes the same lift.
    */
    background: transparent;
  }
  /*
    The stage is positioned rather than sticky. A sticky element only travels
    while its container has room left to scroll, and the opening's container is
    exactly its own height — there is no room, so sticky would never engage and
    the stage would sit under the fixed header. The opening does not scroll
    anyway: it holds the viewport until the door opens.
  */
  :global(html.motion) .sculpture-sticky,
  .sculpture[data-motion="on"] .sculpture-sticky {
    position: relative;
    height: 100vh;
    height: 100dvh;
    padding-block: 0;
  }
  /*
    The stage pins once the opening is open, and the scene grows by one viewport
    of runway below it. That runway is the scroll the parallax spends: the visitor
    keeps scrolling, the sky slides up, and the stage never moves.
  */
  .sculpture[data-opened="true"] .sculpture-sticky {
    position: sticky;
    top: var(--header-offset);
  }
  .sculpture-scene[data-runway="true"] {
    height: calc(200vh - var(--header-offset));
    height: calc(200dvh - var(--header-offset));
  }
  /*
    The trigger. It carries the mark, so it is sized like the mark and stays
    invisible as a control: no border, no background, no padding. The focus ring
    is the one thing it adds, because a door nobody can see they are standing at
    is not a door.

    It is a third layer over the two canvases rather than a box around the SVG:
    once the canvas is drawing, the SVG is hidden and the button would collapse
    to nothing, leaving the door unclickable. The hit area is a circle sized to
    the mark instead.
  */
  .flab-trigger {
    position: absolute;
    z-index: 3;
    display: grid;
    place-items: center;
    width: min(66vw, 20rem, calc(52vh * 402 / 272));
    width: min(66vw, 20rem, calc(52dvh * 402 / 272));
    aspect-ratio: 402 / 272;
    padding: 0;
    border: 0;
    background: none;
    color: var(--opening-ink);
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    transition: color 700ms cubic-bezier(0.4, 0, 0.2, 1) 350ms;
  }
  @media (min-width: 760px) {
    .flab-trigger {
      width: min(44vw, 40rem, calc(52vh * 402 / 272));
      width: min(44vw, 40rem, calc(52dvh * 402 / 272));
    }
  }
  .sculpture[data-opened="true"] .flab-trigger {
    cursor: default;
    pointer-events: none;
  }
  .flab-trigger:focus-visible {
    outline: 2px solid var(--opening-accent);
    outline-offset: 1rem;
    border-radius: 2px;
  }
  :global(html.motion) .opening-caption,
  .sculpture[data-motion="on"] .opening-caption {
    position: absolute;
    inset: auto 0 clamp(1.5rem, 5vh, 3rem);
    z-index: 3;
    padding-top: 0;
    /* The cue fades out as the cloud breaks, so the scene's exit never drags it
       across the fixed header. */
    opacity: var(--caption-fade, 1);
  }
  /*
    Collapsed means there is no canvas to draw — no JavaScript, reduced motion,
    or an unavailable 2D context. It must win over BOTH the pre-paint reserve and
    the ready-canvas rule, so a dead sticky spacer can never remain, even if the
    page-reveal module loaded and left `html.motion` on.
  */
  :global(html.motion) .sculpture[data-collapsed="true"] .sculpture-scene,
  .sculpture[data-motion="on"][data-collapsed="true"] .sculpture-scene {
    height: auto;
  }
  :global(html.motion) .sculpture[data-collapsed="true"] .sculpture-sticky,
  .sculpture[data-motion="on"][data-collapsed="true"] .sculpture-sticky {
    position: relative;
    height: auto;
    padding-block: clamp(3.5rem, 12vh, 7rem);
  }
  :global(html.motion) .sculpture[data-collapsed="true"] .sculpture-field {
    height: auto;
  }
  :global(html.motion) .sculpture[data-collapsed="true"] .opening-caption {
    position: static;
    padding-top: 2rem;
  }
</style>
