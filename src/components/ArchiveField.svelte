<script lang="ts">
  import { onMount } from "svelte";
  import { GLYPHS, rand } from "../lib/stars";

  /**
   * The Archive's constellation: the opening's star motif gathering again over
   * the archive's own five learning topics, then leaning down toward Contact.
   *
   * Only the decoration moves. The topic names are a real, ordered, readable
   * list; the stars, the lines between them and the trail below are aria-hidden
   * and pointer-inert.
   *
   * The composition is complete by default, so that is what no JavaScript, a
   * failed island and reduced motion all show. When this module does run, scroll
   * position drives two numbers on the field — `--gather` and `--descend` — and
   * every visual value is a pure function of those. Scrubbing back up therefore
   * reverses the scene exactly, and it can never be left mid-flight.
   */
  let { topics }: { topics: string[] } = $props();

  /**
   * Node positions in the field's own 0–100 space, paired with `topics` in
   * order. The same numbers place the stars and draw the connectors, so the
   * lines meet the stars at every width without measuring anything.
   */
  const NODES = [
    { x: 14, y: 56 },
    { x: 32, y: 30 },
    { x: 50, y: 62 },
    { x: 68, y: 26 },
    { x: 86, y: 52 },
  ] as const;

  /**
   * Two satellites per topic, so each label reads as a small local grouping
   * rather than a lone point. They sit close to their node and are joined to it
   * by a short connector; while the field is scattered they sit further out, so
   * the gather is a visible convergence of several points, not only a fade.
   */
  const SATELLITES = NODES.flatMap((node, index) => {
    const spread = 5 + index * 0.6;
    return [
      { x: node.x - spread * 0.62, y: node.y - spread * 0.78, ox: -spread * 4.4, oy: -spread * 3.1 },
      { x: node.x + spread * 0.66, y: node.y + spread * 0.7, ox: spread * 4.6, oy: spread * 3.0 },
    ];
  });

  /** Short connectors from each topic's node out to its two satellites. */
  const SATELLITE_LINKS = NODES.flatMap((node, index) =>
    SATELLITES.slice(index * 2, index * 2 + 2).map((satellite) => ({
      d: `M${node.x} ${node.y}L${satellite.x.toFixed(2)} ${satellite.y.toFixed(2)}`,
    })),
  );

  /** The topic-to-topic spine, drawn as the field resolves. */
  const CONNECTOR = NODES.map((node, index) => `${index === 0 ? "M" : "L"}${node.x} ${node.y}`).join(" ");

  /**
   * The descent: a trail of diminishing stars falling from the constellation to
   * the field's bottom edge, which is the seam with the Contact band. It runs in
   * the clear lane between the two central labels rather than through them, and
   * each step is revealed in order as `--descend` rises.
   */
  const TRAIL_X = 57;
  const DESCENT = Array.from({ length: 8 }, (_, index) => ({
    /** Progress down the trail, 0 at the constellation, 1 at Contact. */
    step: (index + 1) / 8,
    x: TRAIL_X + (index % 2 === 0 ? 0.5 : -0.5),
    y: 64 + index * 4.6,
  }));

  /**
   * A few ambient glyphs keep the Archive in the same sky as the sections above.
   * Seeded, so the server and the client draw the identical field.
   */
  const AMBIENT = Array.from({ length: 4 }, (_, index) => {
    const salt = 41 + index * 7;
    const glyph = GLYPHS[Math.floor(rand(index, salt) * GLYPHS.length)];
    const style = [
      `left:${(6 + rand(index, salt + 1) * 88).toFixed(2)}%`,
      `top:${(8 + rand(index, salt + 2) * 84).toFixed(2)}%`,
      `font-size:${(9 + rand(index, salt + 3) * 9).toFixed(1)}px`,
      `--min:${(0.05 + rand(index, salt + 4) * 0.05).toFixed(3)}`,
      `--max:${(0.13 + rand(index, salt + 5) * 0.06).toFixed(3)}`,
      `--dx:${((rand(index, salt + 6) - 0.5) * 40).toFixed(1)}px`,
      `--dy:${((rand(index, salt + 7) - 0.5) * 30).toFixed(1)}px`,
      `--dur:${(18 + rand(index, salt + 8) * 20).toFixed(1)}s`,
      `--twinkle:${(8 + rand(index, salt + 9) * 9).toFixed(1)}s`,
    ].join(";");
    return { glyph, style };
  });

  let host: HTMLDivElement;

  const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

  /** How far the field has gathered, and how far the trail has descended. */
  function measure() {
    const box = host.getBoundingClientRect();
    const viewport = window.innerHeight;
    // The scene resolves between the field entering the viewport and its own top
    // reaching the reading line. Both ends are viewport-relative, so the result
    // is a function of scroll position alone.
    const start = viewport * 0.98;
    const end = viewport * 0.42;
    const gather = clamp01((start - box.top) / Math.max(1, start - end));
    // The trail is the second beat: it follows the constellation, then hands the
    // eye down to Contact.
    const descend = clamp01((gather - 0.45) / 0.55);
    host.style.setProperty("--gather", gather.toFixed(4));
    host.style.setProperty("--descend", descend.toFixed(4));
  }

  onMount(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    function settle() {
      frame = 0;
      // Reduced motion gets the finished composition and nothing else. Writing
      // the values explicitly means a live preference change lands immediately,
      // rather than waiting for the stylesheet and the inline value to agree.
      if (motionQuery.matches) {
        host.style.setProperty("--gather", "1");
        host.style.setProperty("--descend", "1");
        return;
      }
      measure();
    }

    function schedule() {
      if (frame) return;
      frame = requestAnimationFrame(settle);
    }

    function handleVisibility() {
      // The drift is decorative; a hidden document does not need to paint it.
      host.classList.toggle("is-paused", document.hidden);
      if (!document.hidden) schedule();
    }

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    motionQuery.addEventListener("change", schedule);
    document.addEventListener("visibilitychange", handleVisibility);

    // Paint once at mount so a restored scroll position is already correct.
    settle();

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      motionQuery.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  });
</script>

<div class="archive-field" bind:this={host}>
  <div class="starfield archive-stars" aria-hidden="true">
    <svg class="archive-lines" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <path class="archive-spine" d={CONNECTOR} pathLength="1" />
      {#each SATELLITE_LINKS as link}
        <path class="archive-satellite-link" d={link.d} pathLength="1" />
      {/each}
      <!-- The downward vector: one dotted line to the Contact seam, in the clear
           lane between the two central labels. -->
      <path class="archive-descent" d={`M${TRAIL_X} 60V100`} pathLength="1" />
    </svg>

    {#each SATELLITES as satellite}
      <span
        class="star archive-satellite"
        style={`--x:${satellite.x.toFixed(2)}%;--y:${satellite.y.toFixed(2)}%;--ox:${satellite.ox.toFixed(1)}px;--oy:${satellite.oy.toFixed(1)}px`}
        >·</span
      >
    {/each}

    {#each topics as topic, index}
      <span
        class="star archive-node"
        style={`--x:${NODES[index].x}%;--y:${NODES[index].y}%;--ox:${(-10 - index * 3).toFixed(1)}px;--oy:${(8 + index * 2).toFixed(1)}px`}
        >✳</span
      >
    {/each}

    {#each DESCENT as star}
      <span
        class="star archive-fall"
        style={`--x:${star.x}%;--y:${star.y}%;--step:${star.step.toFixed(3)}`}
        >·</span
      >
    {/each}

    <!-- The arrival: one point on the seam itself, where the trail lands. -->
    <span class="star archive-arrival">✳</span>

    {#each AMBIENT as star}
      <span class="star archive-ambient" style={star.style}>{star.glyph}</span>
    {/each}
  </div>

  <ol class="archive-topics" aria-label="Archive topics">
    {#each topics as topic, index}
      <li class="archive-topic" style={`--x:${NODES[index].x}%;--y:${NODES[index].y}%`}>
        <span class="archive-topic-mark" aria-hidden="true">✳</span>
        <span class="archive-topic-name">{topic}</span>
      </li>
    {/each}
  </ol>
</div>

<style>
  /*
    The field owns the scene's geometry. Its default is the finished picture:
    stars in their constellation positions, connectors drawn, trail descended.
    Everything the module animates is expressed against `--gather` and
    `--descend`, which start at their finished values.
  */
  .archive-field {
    --gather: 1;
    --descend: 1;
    /* The lane the trail descends in, clear of the two central labels. */
    --trail-x: 57%;
    position: relative;
    display: block;
    min-height: clamp(16rem, 32vh, 21rem);
    margin-block: clamp(2rem, 5vh, 3.5rem) 0;
    /*
      The field ends where Contact begins: the section's own bottom padding is
      removed below, so this box's lower edge is the seam the trail lands on.
    */
    padding-block-end: 0;
  }
  /* The same local decorative layer the other sections carry, restated here so
     this component does not depend on another component's scoped styles. */
  .archive-stars {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    z-index: -1;
    contain: layout paint;
  }
  .archive-lines {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: visible;
  }
  .archive-stars .archive-spine {
    stroke: var(--accent);
    stroke-opacity: 0.7;
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
    /* `pathLength="1"` normalises the dash to the path's own length, so the
       reveal is a fraction of the drawn line at every width. */
    stroke-dasharray: 1;
    stroke-dashoffset: calc(1 - var(--gather));
  }
  /*
    Each topic's short satellite connectors. The paths are drawn at their final
    geometry — node to the satellite's settled position — so they are only
    truthful once the satellites have arrived. They therefore stay unpainted
    until the gather is nearly complete and then resolve quickly, rather than
    being translated with the satellites (which would move their node endpoint
    away from the node itself).
  */
  .archive-stars .archive-satellite-link {
    stroke: var(--accent);
    stroke-opacity: clamp(0, calc((var(--gather) - 0.72) * 3.6), 0.5);
    stroke-width: 1;
    vector-effect: non-scaling-stroke;
  }
  .archive-stars .archive-descent {
    stroke: var(--accent);
    stroke-width: 1;
    stroke-opacity: 0.62;
    vector-effect: non-scaling-stroke;
    stroke-dasharray: 0.008 0.026;
    stroke-dashoffset: calc(1 - var(--descend));
  }
  /* The seam marker: the point the trail arrives at, on Contact's top edge. */
  .archive-stars .archive-arrival {
    left: var(--trail-x, 57%);
    top: 100%;
    color: var(--accent);
    font-size: 1rem;
    line-height: 1;
    opacity: calc(0.75 * var(--descend));
    transform: translate(-50%, -60%);
    animation: none;
  }
  /*
    The fall: small dots stepping down from the constellation to the field's
    bottom edge, each one arriving a little after the one above it. Opacity is a
    function of `--descend` alone, so scrubbing back up withdraws them in reverse
    and no dot can be left stranded.
  */
  .archive-stars .archive-fall {
    left: var(--x);
    top: var(--y);
    color: var(--accent);
    font-size: 0.875rem;
    line-height: 1;
    opacity: clamp(0, calc((var(--descend) - var(--step) + 0.18) * 3.2), 0.62);
    transform: translate(-50%, -50%);
    animation: none;
  }
  .archive-stars .archive-satellite {
    left: var(--x);
    top: var(--y);
    color: var(--accent-ink);
    font-size: 0.75rem;
    line-height: 1;
    opacity: calc(0.28 + 0.5 * var(--gather));
    transform:
      translate(-50%, -50%)
      translate(calc(var(--ox) * (1 - var(--gather))), calc(var(--oy) * (1 - var(--gather))));
    animation: none;
  }
  .archive-stars .archive-node {
    left: var(--x);
    top: var(--y);
    color: var(--accent-ink);
    font-size: 1.25rem;
    opacity: calc(0.5 + 0.48 * var(--gather));
    transform:
      translate(-50%, -50%)
      translate(calc(var(--ox) * (1 - var(--gather))), calc(var(--oy) * (1 - var(--gather))));
    /* The constellation points hold still: the connector has to meet them. */
    animation: none;
  }
  .archive-stars .archive-ambient {
    color: #ece8f4;
    opacity: var(--min, 0.08);
    animation: none;
  }
  @media (prefers-reduced-motion: no-preference) {
    .archive-stars .archive-ambient {
      animation:
        archive-drift var(--dur, 18s) ease-in-out infinite alternate,
        archive-twinkle var(--twinkle, 9s) ease-in-out infinite alternate;
    }
  }
  /*
    A hidden document freezes the ambient drift as well as the glyph clock. The
    class is added at runtime, so it is marked global: without that, the compiler
    treats the selector as unused and drops the rule.
  */
  .archive-field:global(.is-paused) .archive-ambient {
    animation-play-state: paused;
  }
  @keyframes archive-drift {
    from {
      transform: translate3d(0, 0, 0);
    }
    to {
      transform: translate3d(var(--dx, 0px), var(--dy, 0px), 0);
    }
  }
  @keyframes archive-twinkle {
    from {
      opacity: var(--min, 0.08);
    }
    to {
      opacity: var(--max, 0.16);
    }
  }

  /* The topics: real, ordered content, anchored under their own star. The list
     spans the field so each label's percentage lands in the same space as its
     star. */
  .archive-topics {
    position: absolute;
    inset: 0;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .archive-topic {
    position: absolute;
    left: var(--x);
    top: calc(var(--y) + 1.1rem);
    width: min(13ch, 22vw);
    transform: translateX(-50%);
  }
  .archive-topic-name {
    display: block;
    color: var(--ink);
    font: 500 0.8125rem/1.35 var(--font-mono);
    letter-spacing: 0.01em;
    text-align: center;
    text-wrap: balance;
  }
  .archive-topic-mark {
    display: none;
  }

  /*
    A narrow screen cannot hold five columns of labels under five stars, so the
    constellation becomes a vertical one: the stars step down beside the list and
    the connectors stand aside. The order, and the gathering, stay the same.
  */
  @media (max-width: 900px) {
    .archive-field {
      min-height: 0;
      /* No descent reserve: the list is the whole scene, and it meets Contact
         with only its own breathing room. */
      margin-block: clamp(1.75rem, 4vh, 2.5rem) 0;
      padding-block-end: 1.25rem;
    }
    .archive-stars .archive-node,
    .archive-stars .archive-satellite,
    .archive-stars .archive-fall,
    .archive-stars .archive-arrival,
    .archive-lines {
      display: none;
    }
    .archive-topics {
      position: relative;
      inset: auto;
      display: grid;
      gap: 0;
      border-top: 1px solid var(--rule);
    }
    .archive-topic {
      position: relative;
      left: auto;
      top: auto;
      width: auto;
      transform: none;
      display: grid;
      grid-template-columns: 1.5rem minmax(0, 1fr);
      align-items: baseline;
      gap: 0.75rem;
      padding-block: 0.8rem;
      border-bottom: 1px solid var(--rule);
    }
    .archive-topic-name {
      text-align: left;
    }
    .archive-topic-mark {
      display: inline-block;
      color: var(--accent-ink);
      font-size: 0.875rem;
      line-height: 1.35;
      opacity: calc(0.35 + 0.55 * var(--gather));
      transform: translateX(calc(-4px * (1 - var(--gather))));
    }
  }
</style>
