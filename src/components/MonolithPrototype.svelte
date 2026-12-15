<script lang="ts">
  import { onMount } from "svelte";
  import { FLAB_FILL_RULE, FLAB_PATH, FLAB_VIEWBOX } from "../lib/flabMark";
  import { githubProfile, linkedInProfile, ownerName, profileIntro, profilePrinciples, projects } from "../lib/portfolio";
  import { clamp, sampleMonolithPose } from "../lib/monolithPose";

  let { previewHref = "/" }: { previewHref?: string } = $props();
  const project = projects[0];
  let root: HTMLDivElement;
  let scene: HTMLElement;
  let stage: HTMLDivElement;
  let canvas: HTMLCanvasElement;
  const packageLabels: HTMLElement[] = [];
  let ready = $state(false);
  let reduced = $state(false);
  let failed = $state(false);
  let progress = $state(0);
  let traceProgress: number | null = null;
  let signal = $state<"idle" | "travelling" | "received">("idle");
  let resetTimer = 0;
  let traceFrame = 0;
  let requestRender: () => void = () => {};

  function poseAt(value: number, width: number) {
    return sampleMonolithPose(value, width < 760);
  }

  function triggerPulse() {
    if (reduced || signal === "travelling") return;
    window.clearTimeout(resetTimer);
    cancelAnimationFrame(traceFrame);
    signal = "travelling";
    const started = performance.now();
    function step(now: number) {
      traceFrame = 0;
      if (reduced || document.hidden || signal !== "travelling") {
        signal = "idle";
        traceProgress = null;
        return;
      }
      traceProgress = clamp((now - started) / 1200);
      requestRender();
      if (traceProgress < 1) {
        traceFrame = requestAnimationFrame(step);
      } else {
        signal = "received";
        resetTimer = window.setTimeout(() => {
          signal = "idle";
          traceProgress = null;
          requestRender();
        }, 2600);
      }
    }
    traceFrame = requestAnimationFrame(step);
  }

  onMount(() => {
    let disposed = false;
    let frame = 0;
    let scrollFrame = 0;
    let visible = true;
    let motion = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reduced = !motion;
    let stageWidth = stage.clientWidth;
    let stageHeight = stage.clientHeight;
    let world: import("../lib/monolithWorld").MonolithWorld | undefined;
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    function draw() {
      if (!world || disposed || !motion) return;
      world.render({ progress, width: stageWidth, height: stageHeight, pulse: 0.5, trace: traceProgress });
      world.packageAnchors().forEach((anchor, index) => {
        const label = packageLabels[index];
        if (label) label.style.transform = `translate3d(${(anchor.x * stageWidth).toFixed(2)}px, ${(anchor.y * stageHeight).toFixed(2)}px, 0) translateX(-50%)`;
      });
      root.dataset.progress = progress.toFixed(3);
      const pose = poseAt(progress, stageWidth);
      root.style.setProperty("--formation", String(pose.formation));
      root.style.setProperty("--opening", String(pose.opening));
      root.style.setProperty("--entry", String(pose.entry));
      root.style.setProperty("--exit", String(pose.exit));
      root.style.setProperty("--arrival-copy", String(1 - clamp(progress / 0.16)));
      root.style.setProperty("--monolith-copy", String(clamp((progress - 0.12) / 0.1) * (1 - clamp((progress - 0.38) / 0.08))));
      root.style.setProperty("--chamber-copy", String(clamp((progress - 0.45) / 0.13) * (1 - clamp((progress - 0.76) / 0.1))));
      root.style.setProperty("--profile-copy", String(clamp((progress - 0.83) / 0.13)));
    }

    function readScroll() {
      const distance = Math.max(1, scene.offsetHeight - window.innerHeight);
      progress = clamp(-scene.getBoundingClientRect().top / distance);
      draw();
    }

    function start() {
      if (!frame && !disposed && visible && !document.hidden && motion) {
        // The world has no autonomous motion. Render once per scroll/resize and
        // for each protocol-trace step, rather than burning GPU frames at rest.
        frame = requestAnimationFrame(() => {
          frame = 0;
          draw();
        });
      }
    }
    requestRender = start;

    function stop() {
      if (frame) cancelAnimationFrame(frame);
      if (traceFrame) cancelAnimationFrame(traceFrame);
      frame = 0;
      traceFrame = 0;
      if (signal === "travelling") {
        signal = "idle";
        traceProgress = null;
      }
    }

    const resizeObserver = new ResizeObserver(([entry]) => {
      stageWidth = entry.contentRect.width;
      stageHeight = entry.contentRect.height;
      readScroll();
      start();
    });
    resizeObserver.observe(stage);
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start(); else stop();
    });
    intersectionObserver.observe(scene);
    const onScroll = () => {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; readScroll(); });
    };
    const onVisibility = () => { if (document.hidden) stop(); else start(); };
    const onMotion = () => {
      motion = !motionQuery.matches;
      reduced = !motion;
      root.classList.toggle("is-static", !motion || failed || !ready);
      if (motion) {
        root.dataset.renderer = world ? "ready" : failed ? "fallback" : "loading";
        if (!world && !failed) void initialise();
        readScroll();
        start();
      } else {
        root.dataset.renderer = "static";
        stop();
        packageLabels.forEach((label) => { label.style.transform = ""; });
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", onScroll);
    document.addEventListener("visibilitychange", onVisibility);
    motionQuery.addEventListener("change", onMotion);

    async function initialise() {
      if (!motion) {
        root.dataset.renderer = "static";
        return;
      }
      try {
        const { createMonolithWorld } = await import("../lib/monolithWorld");
        if (disposed) return;
        world = createMonolithWorld(canvas);
        readScroll();
        ready = true;
        root.dataset.renderer = "ready";
        root.classList.remove("is-static");
        start();
      } catch (error) {
        console.warn("Monolith prototype uses its static scene.", error);
        failed = true;
        root.dataset.renderer = "fallback";
      }
    }
    void initialise();
    return () => {
      disposed = true;
      requestRender = () => {};
      stop();
      if (scrollFrame) cancelAnimationFrame(scrollFrame);
      if (traceFrame) cancelAnimationFrame(traceFrame);
      window.clearTimeout(resetTimer);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", onMotion);
      world?.dispose();
    };
  });
</script>

<svelte:head>
  <title>The Living Monolith — flab experiment</title>
  <meta name="description" content="An experimental spatial study: flab becomes a monolith, the monolith opens into WordyChain, then makes room for the person behind it." />
</svelte:head>

<div class="monolith-page is-static" class:is-ready={ready && !reduced} class:is-fallback={failed} class:is-reduced={reduced} bind:this={root} data-renderer="loading">
  <a class="skip-link" href="#prototype-profile">Skip the spatial scene</a>
  <header class="prototype-header">
    <a class="brand" href={previewHref} aria-label="Return to the Portfolio Site">flab<span>®</span></a>
    <p>Experimental study <span>001 / Monolith</span></p>
    <a class="exit-link" href={previewHref}>Exit prototype <span aria-hidden="true">↗</span></a>
  </header>

  <main>
    <section class="monolith-scene" aria-label="The Living Monolith: an Opening, WordyChain and Profile experiment" bind:this={scene}>
      <div class="monolith-stage" bind:this={stage}>
        <div class="atmosphere" aria-hidden="true"></div>
        <div class="fallback-monument" aria-hidden="true"><i></i><i></i><span></span></div>
        <canvas class="world-canvas" bind:this={canvas} aria-hidden="true"></canvas>

        <div class="scene-arrival chapter-copy">
          <svg class="fallback-mark" viewBox={`0 0 ${FLAB_VIEWBOX.width} ${FLAB_VIEWBOX.height}`} aria-hidden="true">
            <path d={FLAB_PATH} fill="currentColor" fill-rule={FLAB_FILL_RULE} />
          </svg>
          <p class="kicker">00 / A system, not a showcase</p>
          <h1>The Living<br /><em>Monolith.</em></h1>
          <div class="arrival-footer">
            <p>{ownerName}<br /><span>Web applications. Realtime systems.</span></p>
            <p class="scroll-cue"><span aria-hidden="true">↓</span> Scroll to enter</p>
          </div>
        </div>

        <div class="scene-formation chapter-copy" aria-hidden="true">
          <p class="kicker">Structure from fragments</p>
          <p>One object.<br />A system within.</p>
        </div>

        <div class="scene-chamber chapter-copy">
          <div class="chamber-heading">
            <p class="kicker">01 / Selected work · Connected space</p>
            <h2>Wordy<span>Chain.</span></h2>
            <p>Boundaries you can enter.</p>
          </div>
          <div class="package-labels" aria-label="Documented WordyChain package boundaries">
            {#each project.preview.packages as item, index}
              <div class={`package-label package-${index}`} bind:this={packageLabels[index]}>
                <span>0{index + 1} / package</span>
                <strong>{item.name}</strong>
                <p>{item.responsibility}</p>
              </div>
            {/each}
          </div>
          <div class="chamber-footer">
            <p>Three packages. One shared protocol.<br /><span>Source-derived spatial study, not a live application.</span></p>
            <button type="button" onclick={triggerPulse} disabled={signal === "travelling"} aria-describedby="signal-note">
              <span class="signal-dot" data-state={signal} aria-hidden="true"></span>
              {signal === "travelling" ? "Tracing protocol…" : signal === "received" ? "Boundary crossed" : "Trace the protocol"}
              <span aria-hidden="true">↗</span>
            </button>
            <span id="signal-note" class="visually-hidden" aria-live="polite">
              {signal === "received" ? "The trace reached the game-core package. This is a visual study of the documented package boundary, not live network traffic." : ""}
            </span>
            <a href={project.href}>Inspect source <span aria-hidden="true">↗</span></a>
          </div>
        </div>

        <div class="scene-exit" aria-hidden="true"><span>Leave the object.</span></div>
        <div class="scene-index" aria-hidden="true"><span>flab / spatial study</span><span>{Math.round(progress * 100).toString().padStart(3, "0")} — 100</span></div>
      </div>
    </section>

    <section id="prototype-profile" class="profile-pause" aria-labelledby="profile-title">
      <div class="profile-topline"><p class="kicker">02 / The person outside the system</p><span>Malang, Indonesia</span></div>
      <div class="profile-statement">
        <span class="profile-quote" aria-hidden="true">“</span>
        <h2 id="profile-title">I like systems<br />that <em>explain</em><br />themselves.</h2>
      </div>
      <div class="profile-notes">
        <p>{profileIntro}</p>
        <ol>
          {#each profilePrinciples as principle}
            <li><span>{principle.index}</span><strong>{principle.title}</strong><p>{principle.note}</p></li>
          {/each}
        </ol>
        <p class="profile-colophon">The work continues in public.</p>
        <div class="profile-links"><a href={githubProfile}>GitHub <span aria-hidden="true">↗</span></a><a href={linkedInProfile}>LinkedIn <span aria-hidden="true">↗</span></a></div>
      </div>
      <footer class="profile-footer"><a href={previewHref}>Back to the current site <span aria-hidden="true">↗</span></a><span>End of prototype / 03 scenes</span></footer>
    </section>
  </main>
</div>

<style>
  :global(html) { background: #08070c; scroll-behavior: auto; }
  :global(body) { margin: 0; background: #08070c; color: #ece8f4; font-family: var(--font-sans); }
  :global(*) { box-sizing: border-box; }
  .monolith-page { --formation: 0; --opening: 0; --entry: 0; --exit: 0; --arrival-copy: 1; --monolith-copy: 0; --chamber-copy: 0; --profile-copy: 0; min-height: 100%; background: #08070c; }
  .skip-link { position: fixed; top: -5rem; left: 1rem; z-index: 20; padding: 1rem; background: #d9cffb; color: #17131e; }
  .skip-link:focus { top: 1rem; }
  .prototype-header { position: absolute; inset: 0 0 auto; z-index: 5; display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.8rem clamp(1.25rem, 4vw, 4.5rem); pointer-events: none; }
  .prototype-header > * { pointer-events: auto; }
  .brand { color: #ece8f4; font-size: 2.4rem; font-weight: 750; line-height: 1; letter-spacing: -0.13em; text-decoration: none; }
  .brand span { display: inline-block; margin-left: 0.3rem; color: #a78bfa; font: 0.65rem var(--font-mono); vertical-align: top; letter-spacing: 0; }
  .prototype-header > p { display: flex; gap: 1.25rem; margin: 0; color: #ece8f4; font: 0.65rem var(--font-mono); text-transform: uppercase; letter-spacing: 0.08em; }
  .prototype-header > p span { color: #8e849f; }
  .exit-link { color: #aaa0b9; font: 0.65rem var(--font-mono); text-transform: uppercase; text-decoration: none; }
  .exit-link:hover { color: #ece8f4; }
  .monolith-scene { position: relative; height: 520vh; height: 520svh; }
  .monolith-stage { position: sticky; top: 0; height: 100vh; height: 100svh; overflow: hidden; isolation: isolate; background: #08070c; }
  .atmosphere { position: absolute; inset: 0; background: radial-gradient(ellipse at 65% 46%, #20132f 0%, #100b18 32%, #08070c 70%); opacity: calc(0.3 + var(--formation) * 0.7); }
  .world-canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; opacity: 0; transition: opacity 600ms ease-out; }
  .is-ready .world-canvas { opacity: 1; }
  .fallback-mark { position: absolute; top: 31%; left: 50%; width: min(38vw, 35rem); transform: translateX(-50%); color: #ece8f4; opacity: calc(1 - var(--formation)); }
  .is-ready .fallback-mark { visibility: hidden; }
  .fallback-monument { position: absolute; inset: 15% 23% 13% 48%; display: flex; justify-content: center; gap: 0.3rem; opacity: var(--formation); transform: perspective(1000px) rotateY(-12deg); }
  .is-ready .fallback-monument { visibility: hidden; }
  .fallback-monument i { display: block; width: 48%; border: 1px solid #4b3568; background: linear-gradient(115deg, #332440, #110e17 48%, #292032); box-shadow: 0 0 80px #7c5cf51c; }
  .fallback-monument i:last-child { transform: translateX(calc(var(--opening) * 5rem)); }
  .fallback-monument i:first-child { transform: translateX(calc(var(--opening) * -5rem)); }
  .fallback-monument span { position: absolute; inset: 5% 50%; width: 1px; background: #b99aff; box-shadow: 0 0 25px #a78bfa; }
  .chapter-copy { position: absolute; inset: 0; pointer-events: none; }
  .chapter-copy a, .chapter-copy button { pointer-events: auto; }
  .kicker { margin: 0; color: #b5a8c6; font: 500 0.65rem/1.5 var(--font-mono); text-transform: uppercase; letter-spacing: 0.09em; }
  .scene-arrival { display: flex; flex-direction: column; justify-content: space-between; padding: 18vh clamp(1.25rem, 4vw, 4.5rem) 5vh; opacity: var(--arrival-copy); transform: translateY(calc(var(--formation) * -2rem)); }
  .scene-arrival h1 { margin: 0; font-size: clamp(3.8rem, 8.8vw, 9rem); font-weight: 500; line-height: 0.86; letter-spacing: -0.075em; }
  .scene-arrival h1 em { color: #ad96c9; font-weight: 400; font-style: normal; }
  .arrival-footer { display: flex; align-items: end; justify-content: space-between; gap: 1rem; }
  .arrival-footer > p { margin: 0; font-size: 0.9rem; line-height: 1.5; }
  .arrival-footer > p span { color: #92869f; font-size: 0.76rem; }
  .arrival-footer .scroll-cue { display: flex; align-items: center; gap: 0.75rem; color: #aaa0b9; font: 0.65rem var(--font-mono); text-transform: uppercase; }
  .scroll-cue > span { color: #c2a4ff !important; font-size: 1.1rem !important; }
  .scene-formation { display: flex; flex-direction: column; justify-content: flex-end; gap: 1rem; padding: 0 0 13vh clamp(1.25rem, 4vw, 4.5rem); opacity: var(--monolith-copy); }
  .scene-formation .kicker { color: #d2c4e2; }
  .scene-formation > p:last-child { margin: 0; color: #f2edf8; font-size: clamp(1.5rem, 2.5vw, 2.5rem); line-height: 1.05; letter-spacing: -0.045em; text-shadow: 0 2px 20px #08070c; }
  .scene-chamber { opacity: var(--chamber-copy); }
  .chamber-heading { position: absolute; top: 14%; left: clamp(1.25rem, 4vw, 4.5rem); }
  .chamber-heading h2 { margin: 1.3rem 0 0; font-size: clamp(3.5rem, 8.4vw, 8.6rem); font-weight: 650; line-height: 0.85; letter-spacing: -0.08em; }
  .chamber-heading h2 span { color: #b59acf; font-weight: 400; }
  .chamber-heading > p:last-child { margin: 1rem 0 0; color: #b4a7c4; font-size: 1rem; }
  .package-labels { position: absolute; inset: 0; }
  .package-label { position: absolute; top: 0; left: 0; width: min(15vw, 13rem); text-align: center; will-change: transform; }
  .package-label > span { color: #a092b3; font: 0.56rem var(--font-mono); text-transform: uppercase; letter-spacing: 0.05em; }
  .package-label strong { display: block; margin: 0.4rem 0; font: 500 clamp(0.7rem, 1.2vw, 1rem) var(--font-mono); }
  .package-label p { max-width: 17ch; margin: 0 auto; color: #c0b3ce; font-size: clamp(0.7rem, 0.95vw, 0.85rem); line-height: 1.4; }
  .chamber-footer { position: absolute; right: clamp(1.25rem, 4vw, 4.5rem); bottom: 7%; left: clamp(1.25rem, 4vw, 4.5rem); display: flex; align-items: center; gap: 2rem; }
  .chamber-footer > p { margin: 0 auto 0 0; font-size: 0.8rem; line-height: 1.55; }
  .chamber-footer > p span { color: #81768f; font-size: 0.66rem; }
  .chamber-footer button { display: flex; align-items: center; gap: 0.75rem; padding: 0.9rem 1.15rem; border: 1px solid #59446f; border-radius: 0; background: #17111fd9; color: #ece8f4; font: 0.68rem var(--font-mono); cursor: pointer; transition: background-color 180ms ease-out, border-color 180ms ease-out; }
  .chamber-footer button:hover { border-color: #b99ae6; background: #2b1c3d; }
  .chamber-footer button:disabled { cursor: wait; }
  .signal-dot { width: 0.4rem; height: 0.4rem; border-radius: 50%; background: #b79bdf; box-shadow: 0 0 12px #a78bfa; }
  .signal-dot[data-state="travelling"] { animation: signal-pulse 600ms ease-in-out infinite alternate; }
  .signal-dot[data-state="received"] { background: #e6d7ff; }
  @keyframes signal-pulse { to { opacity: 0.35; } }
  .chamber-footer > a { color: #d2c1e9; font: 0.68rem var(--font-mono); white-space: nowrap; }
  .scene-exit { position: absolute; inset: auto 0 9%; text-align: center; color: #8f819f; font: 0.62rem var(--font-mono); text-transform: uppercase; letter-spacing: 0.12em; opacity: var(--exit); pointer-events: none; }
  .scene-index { position: absolute; right: clamp(1.25rem, 4vw, 4.5rem); bottom: 2.5%; left: clamp(1.25rem, 4vw, 4.5rem); display: flex; justify-content: space-between; color: #9c8faf; font: 0.62rem var(--font-mono); text-transform: uppercase; letter-spacing: 0.08em; pointer-events: none; }
  .profile-pause { position: relative; display: grid; grid-template-columns: 1.35fr 0.65fr; gap: 4rem; min-height: 100svh; padding: 8rem clamp(1.25rem, 6vw, 7rem) 2.5rem; overflow: hidden; background: #d8c9e7; color: #21182d; }
  .profile-topline { grid-column: 1 / -1; display: flex; justify-content: space-between; align-self: start; padding-bottom: 1.3rem; border-bottom: 1px solid #21182d35; }
  .profile-topline .kicker { color: #4d3b61; }
  .profile-topline > span { font: 0.65rem var(--font-mono); text-transform: uppercase; }
  .profile-statement { position: relative; align-self: center; padding: 4rem 0; }
  .profile-quote { position: absolute; top: -0.1em; left: -0.07em; color: #806098; font-size: clamp(8rem, 17vw, 19rem); font-weight: 400; line-height: 1; opacity: 0.38; }
  .profile-statement h2 { position: relative; margin: 0; font-size: clamp(3.4rem, 6.8vw, 7.5rem); font-weight: 500; line-height: 0.93; letter-spacing: -0.065em; }
  .profile-statement h2 em { color: #674285; font-style: normal; font-weight: 650; }
  .profile-notes { align-self: center; padding-top: 5rem; }
  .profile-notes > p:first-child { margin: 0 0 2.5rem; font-size: 1rem; line-height: 1.65; }
  .profile-notes ol { margin: 0; padding: 0; list-style: none; }
  .profile-notes li { display: grid; grid-template-columns: 1.6rem 1fr; gap: 0.4rem 0.7rem; padding: 1.1rem 0; border-top: 1px solid #21182d35; }
  .profile-notes li > span { grid-row: 1 / 3; font: 0.65rem var(--font-mono); }
  .profile-notes li strong { font-size: 0.95rem; font-weight: 600; }
  .profile-notes li p { margin: 0; color: #594768; font-size: 0.8rem; line-height: 1.5; }
  .profile-notes .profile-colophon { margin: 2rem 0 0.7rem; color: #655070; font: 0.65rem/1.65 var(--font-mono); }
  .profile-links { display: flex; gap: 1.5rem; }
  .profile-links a { color: #352143; font: 0.68rem var(--font-mono); text-underline-offset: 0.3rem; }
  .profile-footer { grid-column: 1 / -1; display: flex; align-self: end; justify-content: space-between; gap: 1rem; padding-top: 1.5rem; border-top: 1px solid #21182d35; font: 0.65rem var(--font-mono); }
  .profile-footer a { color: inherit; }
  .profile-footer span { color: #655070; }
  :global(a:focus-visible), :global(button:focus-visible) { outline: 2px solid #a78bfa; outline-offset: 5px; }
  .profile-pause :global(a:focus-visible) { outline-color: #43295d; }
  @media (max-width: 759px) {
    .prototype-header { padding-top: 1.4rem; }
    .prototype-header > p { display: none; }
    .brand { font-size: 2rem; }
    .monolith-scene { height: 460svh; }
    .scene-arrival { padding-top: 18vh; }
    .scene-arrival h1 { font-size: clamp(3.3rem, 15vw, 5.5rem); }
    .scene-arrival .kicker { max-width: 20ch; }
    .arrival-footer { align-items: start; flex-direction: column; gap: 1.2rem; }
    .fallback-mark { top: 37%; width: 70vw; }
    .fallback-monument { inset: 21% 23% 27%; }
    .scene-formation { padding-bottom: 20vh; }
    .chamber-heading { top: 14%; }
    .chamber-heading h2 { font-size: 16.5vw; }
    .package-label { width: 30vw; }
    .package-label p { display: none; }
    .package-label strong { font-size: 0.72rem; overflow-wrap: anywhere; }
    .package-label > span { font-size: 0.52rem; }
    .chamber-footer { bottom: 8%; flex-wrap: wrap; gap: 0.75rem; }
    .chamber-footer button { min-height: 2.75rem; }
    .chamber-footer > a { display: inline-flex; align-items: center; min-height: 2.75rem; }
    .chamber-footer > p { flex-basis: 100%; }
    .chamber-footer > a { margin-left: auto; }
    .profile-pause { grid-template-columns: 1fr; gap: 1rem; padding-top: 6rem; }
    .profile-topline > span { display: none; }
    .profile-statement { padding: 3rem 0 1rem; }
    .profile-statement h2 { font-size: 14.5vw; }
    .profile-notes { padding-top: 0; }
    .profile-notes > p:first-child { font-size: 0.9rem; }
    .profile-footer { margin-top: 2rem; flex-direction: column; }
  }
  @media (prefers-reduced-motion: reduce) {
    .world-canvas { transition: none; }
    .signal-dot[data-state="travelling"] { animation: none; }
    .scene-arrival, .scene-chamber { transform: none; }
  }
  .monolith-page:is(.is-static, .is-reduced, .is-fallback) .monolith-scene { height: auto; }
  .monolith-page:is(.is-static, .is-reduced, .is-fallback) .monolith-stage { position: relative; height: auto; overflow: hidden; }
  .monolith-page:is(.is-static, .is-reduced, .is-fallback) :where(.world-canvas, .atmosphere, .fallback-monument, .scene-formation, .scene-exit, .scene-index) { display: none; }
  .monolith-page:is(.is-static, .is-reduced, .is-fallback) .fallback-mark { top: 27%; right: 7%; left: auto; width: min(36vw, 32rem); transform: none; opacity: 0.8; }
  .monolith-page:is(.is-static, .is-reduced, .is-fallback) .scene-arrival { position: relative; min-height: 100svh; opacity: 1; transform: none; }
  .monolith-page:is(.is-static, .is-reduced, .is-fallback) .scene-chamber { position: relative; display: flex; flex-direction: column; padding: 8rem clamp(1.25rem, 4vw, 4.5rem) 4rem; opacity: 1; background: radial-gradient(ellipse at 50% 50%, #1d1428, #08070c 70%); }
  .monolith-page:is(.is-static, .is-reduced, .is-fallback) .chamber-heading { position: relative; top: auto; left: auto; }
  .monolith-page:is(.is-static, .is-reduced, .is-fallback) .package-labels { position: relative; inset: auto; display: grid; grid-template-columns: repeat(3, 1fr); gap: 2rem; margin: 4rem 0; }
  .monolith-page:is(.is-static, .is-reduced, .is-fallback) .package-label { position: relative; width: auto; padding: 2rem 1rem; border-top: 1px solid #59446f; border-bottom: 1px solid #2f2539; background: #17111f; will-change: auto; }
  .monolith-page:is(.is-static, .is-reduced, .is-fallback) .chamber-footer { position: relative; inset: auto; margin-top: 2rem; }
  .monolith-page:is(.is-static, .is-reduced, .is-fallback) :where(.chamber-footer button, #signal-note) { display: none; }
  @media (max-width: 759px) {
    .monolith-page:is(.is-static, .is-reduced, .is-fallback) .fallback-mark { top: 39%; right: 10%; width: 80vw; }
    .monolith-page:is(.is-static, .is-reduced, .is-fallback) .scene-chamber { padding-top: 7rem; }
    .monolith-page:is(.is-static, .is-reduced, .is-fallback) .package-labels { grid-template-columns: 1fr; gap: 0.75rem; margin: 3rem 0; }
    .monolith-page:is(.is-static, .is-reduced, .is-fallback) .package-label { padding: 1.2rem; }
    .monolith-page:is(.is-static, .is-reduced, .is-fallback) .package-label p { display: block; max-width: none; }
    .monolith-page:is(.is-static, .is-reduced, .is-fallback) .chamber-footer { position: relative; inset: auto; }
  }
</style>
