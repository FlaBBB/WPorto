<script lang="ts">
  import type { Project } from "../lib/portfolio";

  let { project }: { project: Project } = $props();
  const preview = $derived(project.preview);
</script>

<!--
  These are editorial source studies, not invented product screens. Each visual
  has its source linked beside it on the Work artifact. Decorative depth belongs
  to the drawing, not an image treatment over the evidence. The drawing reads its
  ink from the page's own tokens, so it sits on the site's surface without a
  palette of its own.
-->
<figure
  class="project-preview"
  data-kind={preview.kind}
  aria-label={`${project.name}: ${preview.label}`}
>
  <div class="project-art">
    {#if preview.kind === "boundaries"}
      <div class="boundary-root" data-art-node>
        <span class="preview-star" aria-hidden="true">✳</span>
        <p>packages<span>/</span></p>
      </div>
      <!--
        The three branches end at 1/6, 1/2 and 5/6 of the viewBox, which is where
        the three equal columns put their dots. `preserveAspectRatio="none"` is
        what keeps them there: the default uniform fitting scales the drawing to
        the box's height and then centres it, which compresses it horizontally and
        leaves the outer branches ending in empty space. The strokes stay true
        because they are drawn with `vector-effect: non-scaling-stroke`.
      -->
      <svg
        class="boundary-connectors"
        viewBox="0 0 480 84"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
      >
        <path data-art-path d="M240 0V32H80V84" />
        <path data-art-path d="M240 0V84" />
        <path data-art-path d="M240 0V32H400V84" />
      </svg>
      <ul class="boundary-packages">
        {#each preview.packages as item}
          <li data-art-node>
            <span class="boundary-point" aria-hidden="true"></span>
            <svg class="boundary-stack" viewBox="0 0 160 104" fill="none" aria-hidden="true">
              <path d="m80 38 73 27-73 28L7 65Zm0-16 73 27-73 28L7 49Z" />
              <path class="boundary-stack-top" d="m80 6 73 27-73 28L7 33Z" />
              <path class="boundary-stack-grid" d="m31 24 73 28m-49-37 73 28m-73 0 73-28M31 52l73-28M7 33v10l73 28 73-28V33M7 49v10l73 28 73-28V49M7 65v10l73 28 73-28V65M80 61v10m0 6v10m0 6v10" />
            </svg>
            <strong>{item.name}</strong>
            <span>{item.responsibility}</span>
          </li>
        {/each}
      </ul>
    {:else if preview.kind === "compose"}
      <div class="compose-port" data-art-node>
        <span>Local port</span>
        <strong><span aria-hidden="true">:</span>{preview.port}</strong>
      </div>
      <div class="compose-services">
        {#each preview.services as service, index}
          <div class="compose-service" data-art-node>
            <span class="compose-role">{index === 0 ? "Application" : "Database"}</span>
            <strong>{service}</strong>
            {#if index === 1}<span class="compose-image">{preview.database}</span>{/if}
          </div>
        {/each}
      </div>
    {:else}
      <div class="lifecycle-caption" data-art-node>
        <span class="preview-star" aria-hidden="true">✳</span>
        <p class="lifecycle-full">Request <span aria-hidden="true">→</span> complete</p>
        <p class="lifecycle-excerpt">Workflow excerpt</p>
      </div>
      <ol class="lifecycle-steps">
        {#each preview.steps as step, index}
          <li
            data-art-node
            data-excerpt={["request", "workflow", "verify"].includes(step) ? "" : undefined}
            data-approval={step.includes("approv") ? "true" : undefined}
          >
            <span class="lifecycle-number">{String(index + 1).padStart(2, "0")}</span>
            <span>{step}</span>
          </li>
        {/each}
      </ol>
    {/if}
  </div>

  <figcaption class="visually-hidden">{preview.source} / source-derived visual</figcaption>
</figure>

<style>
  /*
    The study is drawn, not photographed: it reads the ink of the plum plate it
    is mounted on, so the same component can move surfaces without a second set
    of colours.
  */
  .project-preview {
    position: relative;
    isolation: isolate;
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    margin: 0;
    color: var(--ink);
    container-type: inline-size;
  }
  .project-preview::before {
    content: "";
    position: absolute;
    inset: 8% 0;
    z-index: -1;
    background-image: linear-gradient(var(--rule) 1px, transparent 1px), linear-gradient(90deg, var(--rule) 1px, transparent 1px);
    background-size: 2.5rem 2.5rem;
    opacity: 0.18;
    mask-image: radial-gradient(ellipse, #000, transparent 72%);
    pointer-events: none;
  }
  .project-art {
    display: flex;
    flex: 1;
    flex-direction: column;
    justify-content: center;
    width: 100%;
    max-width: 46rem;
    min-height: 0;
    margin-inline: auto;
    padding-block: 0.75rem;
  }
  [data-kind="lifecycle"] .project-art {
    /* Fourteen steps want the full plate, not a centred column. */
    max-width: none;
  }
  .preview-star {
    color: var(--accent);
    font: 400 2rem/1 var(--font-mono);
  }
  .boundary-root {
    display: grid;
    justify-items: center;
    gap: 0.25rem;
  }
  .boundary-root p {
    font: 500 clamp(1.5rem, 3cqi, 2.25rem)/1.2 var(--font-mono);
    letter-spacing: -0.05em;
  }
  .boundary-root p > span {
    color: var(--accent);
  }
  .boundary-connectors {
    display: block;
    width: 100%;
    height: 2.25rem;
    overflow: visible;
  }
  .boundary-connectors path {
    stroke: var(--accent);
    stroke-opacity: 0.8;
    vector-effect: non-scaling-stroke;
  }
  .boundary-packages {
    display: grid;
    /* Equal columns and no gap keep the branch endpoints on their dots. */
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0;
    padding: 0;
    list-style: none;
  }
  .boundary-packages li {
    display: grid;
    align-content: start;
    justify-items: center;
    gap: 0.5rem;
    padding-inline: 0.5rem;
    text-align: center;
  }
  .boundary-stack {
    width: min(100%, 8.5rem);
    height: auto;
    margin-block: 0.25rem 0.5rem;
    fill: color-mix(in srgb, var(--accent) 8%, var(--background));
    stroke: color-mix(in srgb, var(--accent) 55%, var(--rule));
    stroke-width: 0.8;
  }
  .boundary-stack-top {
    fill: color-mix(in srgb, var(--background) 90%, var(--accent));
    stroke: var(--accent);
  }
  .boundary-stack-grid {
    fill: none;
    stroke-opacity: 0.35;
  }
  .boundary-point {
    width: 0.4rem;
    height: 0.4rem;
    margin-top: -0.2rem;
    border-radius: 50%;
    background: var(--accent);
  }
  .boundary-packages strong {
    font: 500 clamp(0.6875rem, 1.8cqi, 0.9375rem)/1.4 var(--font-mono);
    overflow-wrap: anywhere;
  }
  .boundary-packages li > span:last-child {
    max-width: 18ch;
    color: var(--muted-ink);
    font-size: 0.8125rem;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  [data-kind="compose"] .project-art {
    display: grid;
    grid-template-columns: minmax(0, 0.6fr) minmax(0, 1.4fr);
    gap: clamp(1.5rem, 4cqi, 3rem);
    align-items: center;
    max-width: 52rem;
  }
  .compose-port {
    display: grid;
    gap: 0.75rem;
  }
  .compose-port > span,
  .compose-role {
    color: var(--muted-ink);
    font: 400 0.6875rem/1.5 var(--font-mono);
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .compose-port strong {
    color: var(--accent-ink);
    font: 500 clamp(2.25rem, 5cqi, 3.5rem)/1 var(--font-mono);
    letter-spacing: -0.08em;
  }
  .compose-port strong > span {
    color: var(--accent);
  }
  .compose-services {
    position: relative;
    isolation: isolate;
    display: grid;
    gap: 1.5rem;
  }
  .compose-services::before {
    content: "";
    position: absolute;
    inset: 0 50%;
    z-index: -1;
    border-left: 1px solid var(--accent);
  }
  .compose-service {
    display: grid;
    gap: 0.75rem;
    padding: 1rem 1.25rem;
    border: 1px solid var(--rule);
    border-radius: 0.5rem;
    background: var(--background);
  }
  .compose-service strong {
    overflow-wrap: anywhere;
    font: 500 0.875rem/1.4 var(--font-mono);
  }
  .compose-image {
    color: var(--muted-ink);
    font: 400 0.6875rem/1.4 var(--font-mono);
  }
  .lifecycle-caption {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 1.5rem;
    font-weight: 600;
    letter-spacing: -0.025em;
    font-size: clamp(1.25rem, 2.4cqi, 1.75rem);
  }
  .lifecycle-caption .preview-star {
    font-size: 2rem;
  }
  .lifecycle-excerpt {
    display: none;
  }
  .lifecycle-caption p > span {
    color: var(--accent);
  }
  .lifecycle-steps {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.25rem 1.5rem;
    padding: 0;
    list-style: none;
  }
  .lifecycle-steps li {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
    padding-block: 0.55rem;
    border-top: 1px solid var(--rule);
    font: 400 0.8125rem/1.4 var(--font-mono);
    overflow-wrap: anywhere;
  }
  .lifecycle-number {
    color: var(--muted-ink);
    font-size: 0.6875rem;
    /* The step's own number must never wrap: it is a two-digit ordinal, and a
       wrapped one reads as a different step. */
    flex: none;
  }
  .lifecycle-steps [data-approval="true"] {
    color: var(--accent-ink);
    border-color: color-mix(in srgb, var(--accent) 50%, var(--rule));
  }
  @container (max-width: 640px) {
    .project-art {
      max-width: none;
    }
    [data-kind="compose"] .project-art {
      grid-template-columns: 1fr;
      gap: 1rem;
    }
    .compose-port {
      display: flex;
      align-items: baseline;
      gap: 0.75rem;
    }
    .compose-port strong {
      font-size: 2rem;
    }
    .compose-services {
      gap: 1rem;
    }
    .compose-service {
      padding: 0.75rem;
    }
    .lifecycle-steps {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.2rem 0.75rem;
    }
  }
  @container (max-width: 380px) {
    .boundary-packages li > span:last-child {
      font-size: 0.75rem;
    }
  }
</style>
