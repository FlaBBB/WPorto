<script lang="ts">
  import { onMount } from "svelte";
  import type { WritingEntry } from "../lib/writing";
  import { padIndex } from "../lib/writing";

  /**
   * Writing: one writeup, presented as one investigation.
   *
   * The five challenges are the writeup's contents, not five articles. All five
   * are listed at once and one of them is selected; the reading area beside the
   * list shows that challenge's deck, approach and link, and the evidence caption
   * names it. The selection is a native radio group, so it survives hydration,
   * works without JavaScript, and answers to the arrow keys. Hover only enhances
   * the same state; nothing here autoplays or moves the page.
   *
   * The plate is the real event scoreboard, kept in its own colours. That is the
   * only place on this surface where the CTF's palette appears.
   */
  let { entries, allHref = "/writing/" }: {
    entries: WritingEntry[];
    allHref?: string;
  } = $props();

  const entry = $derived(entries[0]);
  let host: HTMLDivElement;

  onMount(() => {
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    const choices = [...host.querySelectorAll<HTMLInputElement>(".writing-choice")];
    const HOVER_INTENT = 110;
    let hoverTimer = 0;

    function clearIntent() {
      window.clearTimeout(hoverTimer);
      hoverTimer = 0;
    }

    /** Select a challenge the pointer is resting on, without moving the page. */
    function select(choice: HTMLInputElement) {
      if (choice.checked) return;
      host.dataset.input = "pointer";
      choice.checked = true;
    }

    const listeners = choices.map((choice) => {
      const row = choice.nextElementSibling as HTMLElement;
      // Resizing can deliver pointerenter under a resting cursor. Only real
      // pointer movement may take over a keyboard choice.
      const move = (event: PointerEvent) => {
        if (!finePointer.matches || event.pointerType !== "mouse" || event.buttons || hoverTimer) return;
        if (choice.checked) return;
        hoverTimer = window.setTimeout(() => {
          hoverTimer = 0;
          if (document.hidden || !finePointer.matches) return;
          select(choice);
        }, HOVER_INTENT);
      };
      row.addEventListener("pointermove", move);
      row.addEventListener("pointerleave", clearIntent);
      return () => {
        row.removeEventListener("pointermove", move);
        row.removeEventListener("pointerleave", clearIntent);
      };
    });

    host.addEventListener("pointerdown", clearIntent);
    host.addEventListener("keydown", clearIntent);
    host.addEventListener("change", clearIntent);
    finePointer.addEventListener("change", clearIntent);
    document.addEventListener("visibilitychange", clearIntent);
    host.dataset.hoverReady = "";

    return () => {
      clearIntent();
      delete host.dataset.hoverReady;
      for (const remove of listeners) remove();
      host.removeEventListener("pointerdown", clearIntent);
      host.removeEventListener("keydown", clearIntent);
      host.removeEventListener("change", clearIntent);
      finePointer.removeEventListener("change", clearIntent);
      document.removeEventListener("visibilitychange", clearIntent);
    };
  });
</script>

<div class="writing-investigation" bind:this={host}>
  <header class="writing-head">
    <div class="writing-heading">
      <p class="eyebrow">03 / Writing</p>
      <h2 id="writing-heading" class="section-title writing-title">
        <span class="writing-title-line">One writeup.</span>
        <span class="writing-title-line writing-title-accent">Five rabbit holes.</span>
      </h2>
      {#if entry}
        <p class="writing-result">
          <span>{entry.result}</span>
          <span aria-hidden="true">·</span>
          <span>{entry.event}</span>
          <span aria-hidden="true">·</span>
          <time datetime={entry.date}>{entry.dateLabel}</time>
        </p>
        <p class="writing-deck">{entry.deck}</p>
      {/if}
    </div>
    <a class="writing-all" href={allHref}>
      All writing <span aria-hidden="true">↗</span>
    </a>
  </header>

  {#if entry}
    <div class="writing-body">
      <div
        class="writing-challenges"
        role="radiogroup"
        aria-label={`Challenges in ${entry.title}. Choose one to read its approach; use the arrow keys to move between them.`}
      >
        {#each entry.challenges as challenge, index}
          {#if index === 0}
            <input
              class="writing-choice visually-hidden"
              type="radio"
              name="writing-challenge"
              id={`${challenge.slug}-choice`}
              value={challenge.slug}
              aria-labelledby={`${challenge.slug}-name`}
              checked
            />
          {:else}
            <input
              class="writing-choice visually-hidden"
              type="radio"
              name="writing-challenge"
              id={`${challenge.slug}-choice`}
              value={challenge.slug}
              aria-labelledby={`${challenge.slug}-name`}
            />
          {/if}
          <label class="writing-challenge-row" for={`${challenge.slug}-choice`}>
            <span class="writing-challenge-number" aria-hidden="true">{padIndex(index)}</span>
            <span class="writing-challenge-name" id={`${challenge.slug}-name`}>{challenge.name}</span>
            <span class="writing-challenge-points">{challenge.points}</span>
          </label>
        {/each}
      </div>

      <div class="writing-detail-column">
        <!--
          All five readings share one cell, so the area holds its height and the
          evidence below never shifts when the visitor changes challenge.
        -->
        <div class="writing-details">
          {#each entry.challenges as challenge}
            <article class="writing-detail" data-slug={challenge.slug}>
              <p class="writing-detail-deck">{challenge.deck}</p>
              <p class="writing-detail-approach">{challenge.approach}</p>
              <a class="writing-detail-link" href={challenge.href}>
                Full writeup for {challenge.name} <span aria-hidden="true">↗</span>
              </a>
            </article>
          {/each}
        </div>

        <!--
          The real event scoreboard, kept in colour: the CTF's own orange and
          category colours are evidence, not decoration to be toned into the page.
        -->
        <figure class="writing-evidence">
          <div class="writing-evidence-frame">
            <img
              src={entry.image}
              alt={entry.cover.alt}
              width={entry.imageSize.width}
              height={entry.imageSize.height}
              loading="lazy"
              decoding="async"
            />
          </div>
          <figcaption>
            <p class="writing-evidence-meta">
              <span class="writing-evidence-label">TCP1P International 2024 / Reverse</span>
              <span class="writing-focus">
                {#each entry.challenges as challenge}
                  <span data-slug={challenge.slug}>{challenge.name} · {challenge.points}</span>
                {/each}
              </span>
            </p>
            <span>{entry.cover.caption}</span>
          </figcaption>
        </figure>
      </div>
    </div>

    <footer class="writing-footer">
      <a class="text-link" href={entry.href}>
        Read the full writeup <span aria-hidden="true">↗</span>
      </a>
      <p class="writing-footer-note">
        {entry.contribution} <span aria-hidden="true">·</span> {entry.result}
      </p>
    </footer>
  {/if}
</div>
