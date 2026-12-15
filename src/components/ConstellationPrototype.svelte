<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { Project } from "../lib/portfolio";
  import type { WritingEntry } from "../lib/writing";
  import { FLAB_PATH, FLAB_VIEWBOX } from "../lib/flabMark";
  import {
    buildField,
    clamp01,
    project,
    type Field,
  } from "../lib/sculptureField";
  import { DENSE_GLYPHS, GLYPHS, starColor } from "../lib/stars";
  import {
    constellationLayout,
    frameParticle,
    networkCentreScreen,
    networkNodeScreens,
    networkParticle,
    phase,
    type ConstellationLayout,
    type ScreenPoint,
  } from "../lib/constellationPose";

  /**
   * Opening → WordyChain → TCP1P, as one persistent population of stars.
   * Scroll owns every formation; time only turns the outer WordyChain orbit and
   * twinkles the sky. No autoplay, scroll hijacking, or generated project art.
   */
  let { project: work, writing }: { project: Project; writing: WritingEntry } = $props();

  let scene: HTMLElement;
  let sticky: HTMLDivElement;
  let canvas: HTMLCanvasElement;
  let context: CanvasRenderingContext2D | undefined;
  let field: Field | undefined;
  let layout = $state(constellationLayout(1440, 900));
  let motion = $state(false);
  let ready = $state(false);
  let progress = $state(0);
  let selected = $state(0);
  let running = $state(false);
  let visible = true;
  let frameRequest = 0;
  let scrollRequest = 0;
  let lastRender = 0;
  let markPoints: ScreenPoint[] = [];
  let scatteredPoints: ScreenPoint[] = [];
  let networkPoints: ScreenPoint[] = [];
  let framePoints: (ScreenPoint | undefined)[] = [];

  const activeScene = $derived(progress < 0.23 ? "opening" : progress < 0.64 ? "work" : "writing");
  const nodes = $derived(networkNodeScreens(layout));
  const networkCentre = $derived(networkCentreScreen(layout));
  const openingOpacity = $derived(1 - phase(progress, 0.055, 0.15));
  const workOpacity = $derived(phase(progress, 0.22, 0.36) * (1 - phase(progress, 0.57, 0.69)));
  const writingOpacity = $derived(phase(progress, 0.65, 0.79));
  const frameOpacity = $derived(phase(progress, 0.27, 0.39) * (1 - phase(progress, 0.58, 0.7)));
  const frameStyle = $derived(
    `left:${layout.frame.cx - layout.frame.width / 2}px;top:${layout.frame.cy - layout.frame.height / 2}px;width:${layout.frame.width}px;height:${layout.frame.height}px;transform:perspective(${layout.focal}px) rotateY(${layout.frame.cssRotateY}deg) rotateX(${layout.frame.cssRotateX}deg);`,
  );

  function mix(a: number, b: number, amount: number) {
    return a + (b - a) * amount;
  }

  function mixPoint(a: ScreenPoint, b: ScreenPoint, amount: number): ScreenPoint {
    return {
      x: mix(a.x, b.x, amount),
      y: mix(a.y, b.y, amount),
      scale: mix(a.scale, b.scale, amount),
      depth: mix(a.depth, b.depth, amount),
    };
  }

  function computeProgress() {
    if (!scene || !sticky || !motion) return;
    const distance = Math.max(1, scene.offsetHeight - sticky.offsetHeight);
    progress = clamp01(-scene.getBoundingClientRect().top / distance);
  }

  function drawNetworkGuides(ctx: CanvasRenderingContext2D, seconds: number) {
    const alpha = phase(progress, 0.64, 0.79);
    if (alpha <= 0.001) return;
    const centre = networkCentreScreen(layout);
    if (!centre) return;

    ctx.save();
    ctx.lineWidth = 0.7;
    nodes.forEach((node, index) => {
      if (!node) return;
      const active = index === selected;
      ctx.strokeStyle = `rgba(167, 139, 250, ${alpha * (active ? 0.72 : 0.23)})`;
      ctx.lineWidth = active ? 1.15 : 0.65;
      ctx.beginPath();
      ctx.moveTo(centre.x, centre.y);
      ctx.lineTo(node.x, node.y);
      ctx.stroke();

      const pulse = active && motion ? Math.sin(seconds * 1.7) * 2 : 0;
      ctx.strokeStyle = `rgba(217, 207, 251, ${alpha * (active ? 0.65 : 0.18)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(node.x, node.y, (layout.mobile ? 25 : 34) + pulse, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.strokeStyle = `rgba(167, 139, 250, ${alpha * 0.4})`;
    ctx.beginPath();
    ctx.arc(centre.x, centre.y, layout.mobile ? 30 : 43, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function rebuildPoses() {
    if (!field) return;
    const count = field.particles.length;
    const perimeterCount = Math.floor(count * 0.74);
    markPoints = [];
    scatteredPoints = [];
    networkPoints = [];
    framePoints = [];
    field.particles.forEach((particle, index) => {
      const mark = project(
        particle.tx, particle.ty, particle.tz, 0, 0,
        field!.focalLength, layout.markCenter.x, layout.markCenter.y,
      );
      const scattered = project(
        particle.sx, particle.sy, particle.sz, 0, 0,
        field!.focalLength, layout.width / 2, layout.height / 2,
      );
      if (mark) markPoints[index] = mark;
      if (scattered) scatteredPoints[index] = scattered;
      networkPoints[index] = networkParticle(index, count, layout)!;
      // Only the outer orbit needs a clock. The perimeter is scroll-pure.
      framePoints[index] = index < perimeterCount ? frameParticle(index, count, layout, 0) : undefined;
    });
  }

  function render(timestamp = 0) {
    const ctx = context;
    if (!ctx || !field || !motion) return;
    const seconds = timestamp / 1000;
    const { width, height } = layout;
    ctx.clearRect(0, 0, width, height);

    // The ambient population remains quiet enough for copy and native imagery.
    for (const star of field.ambient) {
      const x = star.ax + Math.sin(seconds * star.freqX + star.phaseX) * star.amp;
      const y = star.ay + Math.cos(seconds * star.freqY + star.phaseY) * star.amp;
      const alpha = star.baseAlpha * (0.6 + Math.sin(seconds * star.alphaFreq + star.alphaPhase) * 0.25);
      ctx.fillStyle = starColor(star.tone, alpha, 0.8);
      ctx.font = `${star.size}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(GLYPHS[star.glyph], x, y);
    }

    drawNetworkGuides(ctx, seconds);

    const count = field.particles.length;
    for (let index = 0; index < count; index += 1) {
      const particle = field.particles[index];
      const mark = markPoints[index];
      const scattered = scatteredPoints[index];
      const framed = framePoints[index] ?? frameParticle(index, count, layout, seconds);
      const networked = networkPoints[index];
      if (!mark || !scattered || !framed || !networked) continue;

      let point: ScreenPoint;
      let size: number;
      let alpha: number;
      if (progress < 0.16) {
        const amount = phase(progress, 0, 0.16);
        point = mixPoint(mark, scattered, amount);
        size = mix(field.assembledSize, field.scatteredSize * 0.7, amount) * particle.size;
        alpha = mix(0.94, 0.52, amount);
      } else if (progress < 0.36) {
        const amount = phase(progress, 0.16, 0.36);
        point = mixPoint(scattered, framed, amount);
        size = mix(field.scatteredSize * 0.7, layout.mobile ? 8 : 10, amount) * particle.size;
        alpha = mix(0.52, 0.78, amount);
      } else if (progress < 0.56) {
        point = framed;
        size = (layout.mobile ? 8 : 10) * particle.size;
        alpha = 0.78;
      } else if (progress < 0.78) {
        const amount = phase(progress, 0.56, 0.78);
        point = mixPoint(framed, networked, amount);
        size = mix(layout.mobile ? 8 : 10, layout.mobile ? 8.5 : 9.5, amount) * particle.size;
        alpha = mix(0.78, 0.82, amount);
      } else {
        point = networked;
        size = (layout.mobile ? 8.5 : 9.5) * particle.size;
        alpha = 0.82;
      }

      const glyph = Math.floor(particle.glyphPhase + seconds * particle.glyphRate) % GLYPHS.length;
      ctx.fillStyle = starColor(particle.tone, alpha, 0.84);
      ctx.font = `${DENSE_GLYPHS.has(GLYPHS[glyph]) ? 500 : 400} ${Math.max(2, size * point.scale)}px "IBM Plex Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(GLYPHS[glyph], point.x, point.y);
    }
  }

  function loop(timestamp: number) {
    if (!running || !motion || document.hidden || !visible) {
      running = false;
      frameRequest = 0;
      return;
    }
    computeProgress();
    // Scroll remains per-pixel; only the ambient orbit and twinkle use this cap.
    if (timestamp - lastRender >= 1000 / 30) {
      render(timestamp);
      lastRender = timestamp;
    }
    frameRequest = requestAnimationFrame(loop);
  }

  function start() {
    if (running || !motion || document.hidden || !visible) return;
    running = true;
    frameRequest = requestAnimationFrame(loop);
  }

  function resize() {
    if (!motion || !sticky || !canvas) return;
    const width = sticky.clientWidth;
    const height = sticky.clientHeight;
    if (!width || !height) return;
    layout = constellationLayout(width, height);
    field = buildField(width, height);
    if (!field || !context) {
      motion = false;
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    rebuildPoses();
    computeProgress();
    render(performance.now());
  }

  function choose(index: number) {
    selected = index;
  }

  onMount(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const resizeObserver = new ResizeObserver(() => {
      resize();
      start();
    });
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) start();
      },
      { threshold: 0.01 },
    );

    async function enable() {
      context = canvas.getContext("2d") ?? undefined;
      if (!context) return;
      motion = true;
      await tick();
      resize();
      if (!field) {
        motion = false;
        return;
      }
      ready = true;
      resizeObserver.observe(sticky);
      resizeObserver.observe(scene);
      intersectionObserver.observe(sticky);
      start();
    }

    function disable() {
      motion = false;
      ready = false;
      running = false;
      if (frameRequest) cancelAnimationFrame(frameRequest);
      frameRequest = 0;
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    }

    function syncPreference() {
      if (preference.matches) disable();
      else void enable();
    }

    function handleScroll() {
      if (scrollRequest) return;
      scrollRequest = requestAnimationFrame(() => {
        scrollRequest = 0;
        computeProgress();
        render(performance.now());
      });
    }

    function handleVisibility() {
      if (document.hidden) {
        running = false;
        if (frameRequest) cancelAnimationFrame(frameRequest);
        frameRequest = 0;
      } else start();
    }

    preference.addEventListener("change", syncPreference);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("hashchange", handleScroll);
    syncPreference();

    return () => {
      preference.removeEventListener("change", syncPreference);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("hashchange", handleScroll);
      if (scrollRequest) cancelAnimationFrame(scrollRequest);
      disable();
    };
  });
</script>

<svelte:head>
  <title>Constellation — Opening → WordyChain → TCP1P</title>
  <meta
    name="description"
    content="An isolated interaction study: one star field becomes the flab mark, a WordyChain frame, and a five-node TCP1P investigation."
  />
</svelte:head>

<div class="constellation-page" data-ready={ready} data-scene={activeScene}>
  <!-- Complete server-rendered edition: no canvas, script or motion required. -->
  <main class="constellation-static">
    <section class="static-opening" aria-labelledby="static-title">
      <p class="eyebrow">Constellation / interaction study</p>
      <h1 id="static-title" class="visually-hidden">Fikri Muhammad Abdillah</h1>
      <svg class="static-mark" viewBox={`0 0 ${FLAB_VIEWBOX.width} ${FLAB_VIEWBOX.height}`} aria-hidden="true">
        <path d={FLAB_PATH} fill="currentColor" />
      </svg>
      <p>Web applications. Realtime systems. Security learning.</p>
    </section>

    <section class="static-section" aria-labelledby="static-work-title">
      <p class="eyebrow">01 / Work</p>
      <h2 id="static-work-title">{work.name}</h2>
      <p class="static-deck">{work.deck}</p>
      <img src={work.image} alt="WordyChain project artwork in its original colours." />
      <p>{work.narrative}</p>
      <p class="static-structure">{work.structure.join(" / ")}</p>
      <a href={work.href} target="_blank" rel="noreferrer">Open WordyChain source ↗</a>
    </section>

    <section class="static-section" aria-labelledby="static-writing-title">
      <p class="eyebrow">02 / Writing</p>
      <h2 id="static-writing-title">One writeup.<br />Five rabbit holes.</h2>
      <p class="static-result">{writing.result}</p>
      <img src={writing.cover.src} alt={writing.cover.alt} />
      <p>{writing.deck}</p>
      <a href={writing.href} target="_blank" rel="noreferrer">Read the full TCP1P writeup ↗</a>
      <div class="static-challenges">
        {#each writing.challenges as challenge, index}
          <article>
            <p class="eyebrow">0{index + 1} / {challenge.points}</p>
            <h3>{challenge.name}</h3>
            <p>{challenge.approach}</p>
            <a href={challenge.href} target="_blank" rel="noreferrer">Read this challenge ↗</a>
          </article>
        {/each}
      </div>
    </section>
  </main>

  <main class="constellation-motion" class:is-on={motion} aria-label="Constellation prototype" data-progress={progress.toFixed(3)} data-running={running}>
    <section class="constellation-scene" bind:this={scene}>
      <div class="constellation-sticky" bind:this={sticky}>
        <canvas class="constellation-canvas" bind:this={canvas} aria-hidden="true"></canvas>
        <div class="constellation-atmosphere" aria-hidden="true"></div>

        <header class="prototype-header">
          <a href="/" aria-label="Exit prototype and return to the portfolio">flab<span>/study 02</span></a>
          <p>One field. Three states.</p>
        </header>

        <div
          class="opening-copy scene-copy"
          style={`opacity:${openingOpacity};transform:translateY(${-phase(progress, 0.05, 0.16) * 28}px);`}
          inert={activeScene !== "opening"}
        >
          <h1>Fikri Muhammad Abdillah</h1>
          <p>Web applications. Realtime systems.</p>
        </div>

        <section
          class="work-copy scene-copy"
          style={`opacity:${workOpacity};transform:translateY(${(1 - phase(progress, 0.22, 0.36)) * 32}px);`}
          inert={activeScene !== "work"}
          aria-labelledby="constellation-work-title"
        >
          <p class="eyebrow">01 / Work · realtime system</p>
          <h2 id="constellation-work-title">{work.name}</h2>
          <p class="scene-deck">{work.deck}</p>
          <p class="scene-narrative">{work.narrative}</p>
          <p class="work-structure">{work.structure.join(" / ")}</p>
          <a class="text-link" href={work.href} target="_blank" rel="noreferrer">Explore the source <span>↗</span></a>
        </section>

        <figure
          class="wordy-frame"
          style={`${frameStyle}opacity:${frameOpacity};`}
          inert={activeScene !== "work"}
        >
          <img src={work.image} alt="WordyChain project artwork in its original colours." />
          <figcaption><span>Source-derived visual</span><span>WordyChain / 01</span></figcaption>
        </figure>

        <section
          class="writing-copy scene-copy"
          style={`opacity:${writingOpacity};transform:translateY(${(1 - phase(progress, 0.65, 0.79)) * 32}px);`}
          inert={activeScene !== "writing"}
          aria-labelledby="constellation-writing-title"
        >
          <p class="eyebrow">02 / Writing · TCP1P International</p>
          <h2 id="constellation-writing-title">One writeup.<br />Five rabbit holes.</h2>
          <p class="writing-result">{writing.result}</p>
          <div class="challenge-reading">
            <p class="challenge-kicker">0{selected + 1} / {writing.challenges[selected].points}</p>
            <h3>{writing.challenges[selected].name}</h3>
            <p>{writing.challenges[selected].approach}</p>
            <a class="text-link" href={writing.challenges[selected].href} target="_blank" rel="noreferrer">
              Read this challenge <span>↗</span>
            </a>
          </div>
          <figure class="tcp-evidence">
            <img src={writing.cover.src} alt={writing.cover.alt} />
            <figcaption>The real scoreboard. Five connected solves.</figcaption>
          </figure>
        </section>

        <div
          class="network-interface"
          style={`opacity:${writingOpacity};`}
          inert={activeScene !== "writing"}
          aria-label="Choose a TCP1P challenge"
        >
          {#if networkCentre}
            <div class="network-centre" style={`left:${networkCentre.x}px;top:${networkCentre.y}px;`} aria-hidden="true">
              <strong>TCP1P</strong><span>RE / 2024</span>
            </div>
          {/if}
          {#each writing.challenges as challenge, index}
            {#if nodes[index]}
              <button
                type="button"
                class:active={selected === index}
                class="network-node"
                style={`left:${nodes[index].x}px;top:${nodes[index].y}px;`}
                aria-pressed={selected === index}
                onpointerenter={(event) => event.pointerType === "mouse" && choose(index)}
                onfocus={() => choose(index)}
                onclick={() => choose(index)}
              >
                <span>0{index + 1}</span>{challenge.name.replace("Rev / ", "")}
              </button>
            {/if}
          {/each}
          <p class="network-hint">Hover, focus or tap a node.</p>
        </div>

        <div class="scene-progress" aria-hidden="true">
          <span class:active={activeScene === "opening"}>00</span>
          <i></i>
          <span class:active={activeScene === "work"}>01</span>
          <i></i>
          <span class:active={activeScene === "writing"}>02</span>
        </div>

        <p class="scroll-cue" style={`opacity:${openingOpacity};`}>Scroll to assemble <span>↓</span></p>
      </div>
    </section>
    <footer class="prototype-end">
      <p>One population. No cuts.</p>
      <a href="/">Return to the portfolio ↗</a>
    </footer>
  </main>
</div>

<style>
  :global(html) { background: #100d16; color-scheme: dark; scroll-behavior: auto; }
  :global(body) { margin: 0; background: #100d16; color: #ece8f4; font-family: var(--font-sans); }
  :global(*) { box-sizing: border-box; }
  :global(::selection) { background: #a78bfa; color: #17131e; }
  a { color: inherit; }
  button, a { -webkit-tap-highlight-color: transparent; }
  button:focus-visible, a:focus-visible { outline: 2px solid #d9cffb; outline-offset: 5px; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
  .eyebrow { margin: 0; color: #a78bfa; font: 500 0.67rem/1.4 var(--font-mono); letter-spacing: 0.13em; text-transform: uppercase; }

  /* Static and failure edition. */
  .constellation-static { width: min(1120px, calc(100% - 3rem)); margin: 0 auto; }
  .constellation-motion { display: none; }
  .static-opening { min-height: 85svh; display: grid; place-content: center; justify-items: center; gap: 1.5rem; text-align: center; }
  .static-mark { width: min(40rem, 80vw); color: #d9cffb; }
  .static-opening > p:last-child { color: #a89fb8; }
  .static-section { padding: 6rem 0; border-top: 1px solid #2f2839; }
  .static-section h2 { margin: 1.5rem 0; font-size: clamp(3rem, 8vw, 7rem); line-height: 0.94; letter-spacing: -0.06em; }
  .static-section > img { display: block; width: 100%; margin: 2.5rem 0; }
  .static-section > p:not(.eyebrow) { max-width: 46rem; color: #b9afc7; line-height: 1.7; }
  .static-deck, .static-result { color: #ece8f4 !important; font-size: 1.4rem; }
  .static-structure { font: 0.75rem/1.6 var(--font-mono); text-transform: uppercase; }
  .static-section a { display: inline-block; margin-top: 1rem; color: #d9cffb; text-decoration: none; }
  .static-challenges { display: grid; grid-template-columns: repeat(2, 1fr); gap: 3rem; margin-top: 5rem; }
  .static-challenges article { padding-top: 1.5rem; border-top: 1px solid #2f2839; }
  .static-challenges h3 { font-size: 1.6rem; }
  .static-challenges article > p:not(.eyebrow) { color: #a89fb8; line-height: 1.65; }

  /* The single persistent field. */
  .constellation-motion.is-on { display: block; }
  .is-on + * { display: none; }
  .constellation-page:has(.constellation-motion.is-on) .constellation-static { display: none; }
  .constellation-scene { height: 480svh; position: relative; }
  .constellation-sticky { position: sticky; top: 0; height: 100svh; min-height: 35rem; overflow: hidden; isolation: isolate; background: #100d16; }
  .constellation-canvas { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
  .constellation-atmosphere { position: absolute; inset: 0; z-index: 0; background: radial-gradient(ellipse at 70% 50%, rgba(91, 56, 141, 0.1), transparent 46%), linear-gradient(rgba(167, 139, 250, 0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(167, 139, 250, 0.025) 1px, transparent 1px); background-size: auto, 80px 80px, 80px 80px; }
  .prototype-header { position: absolute; z-index: 8; top: 0; left: 0; width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 1.8rem 3.5vw; }
  .prototype-header a { font-size: 1.15rem; font-weight: 750; letter-spacing: -0.04em; text-decoration: none; }
  .prototype-header a span { margin-left: 0.6rem; color: #847995; font: 400 0.6rem var(--font-mono); letter-spacing: 0.08em; text-transform: uppercase; }
  .prototype-header p { margin: 0; color: #847995; font: 0.62rem var(--font-mono); letter-spacing: 0.08em; text-transform: uppercase; }
  .scene-copy { position: absolute; z-index: 4; will-change: opacity, transform; }
  .opening-copy { left: 3.5vw; bottom: 3.2rem; }
  .opening-copy h1 { margin: 0 0 0.3rem; font-size: 0.9rem; font-weight: 550; }
  .opening-copy p { margin: 0; color: #a89fb8; font-size: 0.8rem; }
  .work-copy, .writing-copy { left: 5vw; top: 15%; width: min(38vw, 34rem); }
  .scene-copy h2 { margin: 1.1rem 0 1.25rem; font-size: clamp(4rem, 6.7vw, 7rem); font-weight: 580; line-height: 0.88; letter-spacing: -0.072em; }
  .scene-deck { max-width: 27rem; margin: 0; color: #ece8f4; font-size: clamp(1.15rem, 1.5vw, 1.45rem); line-height: 1.3; letter-spacing: -0.025em; }
  .scene-narrative { max-width: 29rem; margin: 1.4rem 0; color: #a89fb8; font-size: 0.88rem; line-height: 1.65; }
  .work-structure { max-width: 28rem; color: #d9cffb; font: 0.61rem/1.7 var(--font-mono); letter-spacing: 0.06em; text-transform: uppercase; }
  .text-link { display: inline-flex; gap: 2rem; align-items: center; margin-top: 1.2rem; padding-bottom: 0.45rem; border-bottom: 1px solid #6c578c; color: #ece8f4; font-size: 0.8rem; text-decoration: none; }
  .text-link span { color: #a78bfa; }
  .wordy-frame { position: absolute; z-index: 3; margin: 0; padding: 0; background: #17131e; box-shadow: 0 2.5rem 8rem rgba(0, 0, 0, 0.42); transform-origin: center; will-change: opacity; }
  .wordy-frame::before { content: ""; position: absolute; inset: -1px; border: 1px solid rgba(217, 207, 251, 0.3); pointer-events: none; }
  .wordy-frame img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .wordy-frame figcaption { position: absolute; top: calc(100% + 0.65rem); left: 0; width: 100%; display: flex; justify-content: space-between; padding: 0.35rem 0.5rem; background: #100d16; color: #9b8dac; font: 0.56rem var(--font-mono); letter-spacing: 0.09em; text-transform: uppercase; }

  .writing-copy { top: 12%; }
  .writing-copy h2 { margin-bottom: 0.9rem; font-size: clamp(3.4rem, 5.25vw, 5.7rem); line-height: 0.94; }
  .writing-result { margin: 0; color: #d9cffb; font: 0.7rem var(--font-mono); letter-spacing: 0.04em; }
  .challenge-reading { margin-top: clamp(1.4rem, 3vh, 2.3rem); max-width: 31rem; }
  .challenge-kicker { margin: 0 0 0.4rem; color: #a78bfa; font: 0.6rem var(--font-mono); letter-spacing: 0.1em; text-transform: uppercase; }
  .challenge-reading h3 { margin: 0 0 0.55rem; font-size: 1.35rem; font-weight: 550; letter-spacing: -0.035em; }
  .challenge-reading > p:not(.challenge-kicker) { min-height: 4.8em; margin: 0; color: #aaa0b8; font-size: 0.79rem; line-height: 1.6; }
  .challenge-reading .text-link { margin-top: 0.8rem; }
  .tcp-evidence { width: min(25rem, 30vw); margin: clamp(1.3rem, 3vh, 2rem) 0 0; }
  .tcp-evidence img { display: block; width: 100%; border: 1px solid #382c45; }
  .tcp-evidence figcaption { margin-top: 0.5rem; color: #847995; font: 0.54rem var(--font-mono); text-transform: uppercase; letter-spacing: 0.07em; }
  .network-interface { position: absolute; inset: 0; z-index: 5; pointer-events: none; }
  .network-centre { position: absolute; display: grid; justify-items: center; gap: 0.15rem; transform: translate(-50%, -50%); color: #ece8f4; }
  .network-centre strong { font-size: 0.85rem; letter-spacing: 0.08em; }
  .network-centre span { color: #a78bfa; font: 0.52rem var(--font-mono); letter-spacing: 0.12em; }
  .network-node { position: absolute; width: 9.4rem; min-height: 2.8rem; padding: 0.6rem 0.75rem; transform: translate(-50%, -50%); border: 1px solid rgba(167, 139, 250, 0.35); border-radius: 0; background: rgba(16, 13, 22, 0.86); color: #c8bdd5; font: 500 0.66rem/1.25 var(--font-mono); text-align: left; pointer-events: auto; cursor: pointer; transition: border-color 180ms, background-color 180ms, color 180ms; }
  .network-node span { display: block; margin-bottom: 0.18rem; color: #847995; font-size: 0.51rem; }
  .network-node.active { border-color: #bca7f7; background: #d9cffb; color: #21172e; box-shadow: 0 0 2.5rem rgba(167, 139, 250, 0.18); }
  .network-node.active span { color: #654d85; }
  .network-hint { position: absolute; left: 69%; bottom: 8%; transform: translateX(-50%); margin: 0; color: #847995; font: 0.56rem var(--font-mono); letter-spacing: 0.08em; text-transform: uppercase; white-space: nowrap; }
  .scene-progress { position: absolute; z-index: 6; right: 3.5vw; top: 50%; display: grid; justify-items: center; gap: 0.65rem; transform: translateY(-50%); color: #5e536e; font: 0.54rem var(--font-mono); }
  .scene-progress span { transition: color 180ms; }
  .scene-progress span.active { color: #d9cffb; }
  .scene-progress i { display: block; width: 1px; height: 2rem; background: #3a2e47; }
  .scroll-cue { position: absolute; z-index: 4; right: 3.5vw; bottom: 3.2rem; margin: 0; color: #a89fb8; font: 0.58rem var(--font-mono); letter-spacing: 0.08em; text-transform: uppercase; }
  .scroll-cue span { margin-left: 0.8rem; color: #d9cffb; }
  .prototype-end { min-height: 100svh; display: flex; justify-content: space-between; align-items: center; padding: 4rem 5vw; border-top: 1px solid #2f2839; background: #100d16; }
  .prototype-end p { font-size: clamp(2.2rem, 5vw, 5rem); letter-spacing: -0.055em; }
  .prototype-end a { color: #d9cffb; font: 0.7rem var(--font-mono); text-decoration: none; }

  @media (max-height: 780px) and (min-width: 760px) {
    .work-copy, .writing-copy { top: 13%; }
    .scene-copy h2 { font-size: clamp(3.5rem, 5.8vw, 5.3rem); }
    .scene-narrative { margin: 1rem 0; font-size: 0.79rem; }
    .writing-copy h2 { font-size: clamp(3rem, 4.5vw, 4.2rem); }
    .challenge-reading { margin-top: 1.1rem; }
    .challenge-reading > p:not(.challenge-kicker) { font-size: 0.72rem; min-height: 4.4em; }
    .tcp-evidence { width: 19rem; margin-top: 1rem; }
    .tcp-evidence figcaption { display: none; }
  }

  @media (max-width: 759px) {
    .constellation-static { width: min(100% - 2rem, 40rem); }
    .static-challenges { grid-template-columns: 1fr; gap: 2rem; }
    .static-section { padding: 4rem 0; }
    .prototype-header { padding: 1.25rem; }
    .prototype-header p { display: none; }
    .constellation-scene { height: 450svh; }
    .constellation-sticky { min-height: 32rem; }
    .constellation-atmosphere { background-size: auto, 56px 56px, 56px 56px; }
    .opening-copy { left: 1.25rem; bottom: 4.8rem; }
    .opening-copy h1 { font-size: 0.82rem; }
    .opening-copy p { font-size: 0.7rem; }
    .scroll-cue { right: auto; left: 1.25rem; bottom: 2.2rem; }
    .scene-progress { right: 1rem; }
    .scene-progress i { height: 1.3rem; }
    .work-copy, .writing-copy { left: 1.25rem; top: 11%; width: calc(100% - 3.5rem); transform: none !important; will-change: opacity; }
    .scene-copy h2 { margin: 0.75rem 0; font-size: clamp(3.2rem, 13.5vw, 4.6rem); }
    .scene-deck { max-width: 19rem; font-size: 1.08rem; }
    .scene-narrative { display: none; }
    .work-structure { max-width: 18rem; margin: 0.8rem 0 0; font-size: 0.54rem; }
    .work-copy .text-link { position: fixed; left: 1.25rem; bottom: 2rem; }
    .wordy-frame figcaption { font-size: 0.46rem; }
    .writing-copy { top: 9%; }
    .writing-copy h2 { margin: 0.65rem 0; font-size: clamp(2.65rem, 11vw, 3.8rem); line-height: 0.92; }
    .writing-result { font-size: 0.58rem; }
    .challenge-reading { position: fixed; left: 1.25rem; bottom: 2.1rem; width: calc(100% - 3.5rem); margin: 0; }
    .challenge-reading h3 { margin-bottom: 0.35rem; font-size: 1.15rem; }
    .challenge-reading > p:not(.challenge-kicker) { min-height: 0; max-height: 4.8em; overflow: auto; font-size: 0.7rem; line-height: 1.5; }
    .challenge-reading .text-link { margin-top: 0.55rem; font-size: 0.7rem; }
    .tcp-evidence { display: none; }
    .network-node { width: 7.2rem; min-height: 2.6rem; padding: 0.45rem 0.55rem; font-size: 0.6rem; }
    .network-node span { font-size: 0.45rem; }
    .network-centre strong { font-size: 0.72rem; }
    .network-hint { left: 50%; bottom: 29%; font-size: 0.48rem; }
    .prototype-end { min-height: 100svh; padding: 2rem 1.25rem; flex-direction: column; align-items: flex-start; justify-content: center; }
  }

  @media (max-width: 759px) and (max-height: 720px) {
    .work-copy, .writing-copy { top: 10%; }
    .scene-copy h2 { font-size: 3rem; }
    .scene-deck { font-size: 0.95rem; }
    .work-structure { display: none; }
    .writing-copy h2 { font-size: 2.45rem; }
    .network-hint { display: none; }
    .challenge-reading > p:not(.challenge-kicker) { max-height: 3em; }
  }
</style>
