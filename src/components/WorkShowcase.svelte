<script lang="ts">
  import { onMount } from "svelte";
  import type { Project } from "../lib/portfolio";
  import ProjectPreview from "./ProjectPreview.svelte";

  /**
   * Work: a full-width project takeover.
   *
   * A compact typographic index names all three projects and one project owns the
   * scene at a time. The selection is a native radio group, so it works before
   * hydration, without JavaScript, by tap, and with the arrow keys; the checked
   * radio reveals its own panel through a sibling selector in the stylesheet.
   * Hover only enhances that same state — it never owns the visitor's scroll.
   *
   * Each panel keeps the project's source-derived study, its narrative, the
   * documented facts, and both outbound references. Nothing here invents a
   * product screen or an outcome the repository does not state.
   */
  let { projects }: { projects: Project[] } = $props();
  let host: HTMLDivElement;

  onMount(() => {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const entries = [...host.querySelectorAll<HTMLElement>(".work-entry")];
    const HOVER_INTENT = 110;
    let hoverTimer = 0;

    function clearIntent() {
      window.clearTimeout(hoverTimer);
      hoverTimer = 0;
    }

    /** Take a project the pointer is resting on, without moving the page. */
    function select(entry: HTMLElement) {
      const input = entry.querySelector<HTMLInputElement>(".work-choice");
      if (!input || input.checked) return;
      host.dataset.input = "pointer";
      input.checked = true;
    }

    const listeners = entries.map((entry) => {
      // Resizing can deliver pointerenter under a resting cursor (notably in
      // Firefox). Only actual pointer movement may take over a keyboard choice.
      const move = (event: PointerEvent) => {
        if (!finePointer.matches || event.pointerType !== "mouse" || event.buttons || hoverTimer) return;
        if (entry.querySelector(".work-choice:checked")) return;
        hoverTimer = window.setTimeout(() => {
          hoverTimer = 0;
          if (document.hidden || !finePointer.matches) return;
          // Never move a focused link under a keyboard visitor.
          const focused = document.activeElement;
          if (focused instanceof HTMLElement && focused.matches("a") && host.contains(focused)) return;
          select(entry);
        }, HOVER_INTENT);
      };
      entry.addEventListener("pointermove", move);
      entry.addEventListener("pointerleave", clearIntent);
      return () => {
        entry.removeEventListener("pointermove", move);
        entry.removeEventListener("pointerleave", clearIntent);
      };
    });

    // WebKit can drop :focus-visible while arrows move between native radios, so
    // the ring also follows the stage's last input kind.
    function press() {
      clearIntent();
      host.dataset.input = "pointer";
    }

    function key() {
      clearIntent();
      host.dataset.input = "keyboard";
    }

    host.addEventListener("pointerdown", press);
    host.addEventListener("keydown", key);
    host.addEventListener("change", clearIntent);
    finePointer.addEventListener("change", clearIntent);
    document.addEventListener("visibilitychange", clearIntent);
    host.dataset.hoverReady = "";

    return () => {
      clearIntent();
      delete host.dataset.hoverReady;
      for (const remove of listeners) remove();
      host.removeEventListener("pointerdown", press);
      host.removeEventListener("keydown", key);
      host.removeEventListener("change", clearIntent);
      finePointer.removeEventListener("change", clearIntent);
      document.removeEventListener("visibilitychange", clearIntent);
    };
  });
</script>

<div class="work-stage" data-input="keyboard" bind:this={host}>
  <header class="work-head">
    <p class="eyebrow">01 / Work</p>
    <h2 id="selected-evidence-heading" class="section-title">Selected work.</h2>
    <p class="work-hint" id="work-index-hint">
      <span class="work-hover-hint">Hover a project to open it.</span>
      <span class="work-touch-hint">Choose a project to open it.</span>
      <span class="visually-hidden">Use the arrow keys to change projects.</span>
    </p>
  </header>

  <div
    class="work-index"
    role="radiogroup"
    aria-label="Selected work"
    aria-describedby="work-index-hint"
  >
    {#each projects as project, index}
      <div class="work-entry">
        <!--
          A literal default preserves a native choice made before hydration. The
          radio, its index row, and its panel are siblings, so the checked state
          alone can reveal the matching panel in CSS.
        -->
        {#if index === 0}
          <input
            class="work-choice visually-hidden"
            type="radio"
            name="work-project"
            id={`${project.id}-choice`}
            value={project.id}
            aria-labelledby={`${project.id}-name`}
            checked
          />
        {:else}
          <input
            class="work-choice visually-hidden"
            type="radio"
            name="work-project"
            id={`${project.id}-choice`}
            value={project.id}
            aria-labelledby={`${project.id}-name`}
          />
        {/if}
        <label class="work-index-row" for={`${project.id}-choice`}>
          <span class="work-index-number" aria-hidden="true">{project.index}</span>
          <span class="work-index-name" id={`${project.id}-name`}>{project.name}</span>
          <span class="work-index-kind" aria-hidden="true">{project.kind}</span>
        </label>

        <article class="work-panel" aria-labelledby={`${project.id}-heading`}>
          <div class="work-panel-copy">
            <div class="work-panel-head">
              <p class="work-panel-meta">
                <span aria-hidden="true">{project.index}</span>
                <span>{project.kind}</span>
              </p>
              <h3 id={`${project.id}-heading`}>{project.name}</h3>
              <p class="project-deck">{project.deck}</p>
            </div>
            <p class="project-narrative">{project.narrative}</p>
            <div class="project-structure" aria-label={project.structureLabel}>
              {#each project.structure as item}<span>{item}</span>{/each}
            </div>
            <a class="project-link" href={project.href} aria-label={`Source: ${project.name}`}>
              <span>Source<span class="project-link-name">: {project.name}</span></span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>

          <!--
            The artifact is the right half of the scene: the source study mounted
            on the stage's own surface and cut by its right and bottom edges. It
            is the same truthful drawing, not a screenshot and not decoration.
          -->
          <div class="work-artifact">
            <ProjectPreview {project} />
            <div class="work-artifact-caption">
              <p class="project-copy">{project.copy}</p>
              <a
                class="preview-reference"
                href={project.preview.href}
                aria-label={`Preview reference: ${project.preview.source}`}
              >
                {project.preview.source} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        </article>
      </div>
    {/each}
  </div>
</div>
