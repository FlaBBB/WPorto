<script lang="ts">
  type Source = {
    name: string;
    href: string;
  };

  type ProfileRecord = {
    capability: string;
    observedEvidence: string;
    qualification: string;
    sources: Source[];
  };

  let { records }: { records: ProfileRecord[] } = $props();
</script>
<!--
  Each row is a native `details`. The panel is wrapped so the disclosure
  controller can animate its height without touching the native open/close
  semantics; the Source paragraph stays outside `details`, so its links are
  always reachable and never hidden by a closed panel.

  The rows carry no entrance reveal: they live inside the Profile interlude, which
  is a still, immediately readable pause. The disclosure's own open/close is the
  only motion here.
-->
<ol class="evidence-ledger" aria-label="Technical Profile evidence ledger">
  {#each records as record, index}
    <li>
      <details name="technical-profile" open={index === 0}>
        <summary class="ledger-disclosure" aria-label={`Evidence detail: ${record.capability}`}>
          <span class="ledger-number" aria-hidden="true">0{index + 1}</span>
          <span class="ledger-capability">{record.capability}</span>
        </summary>
        <div class="ledger-panel">
          <dl id={`evidence-detail-${index}`} class="ledger-details">
            <div class="ledger-field">
              <dt>Observed evidence</dt>
              <dd>{record.observedEvidence}</dd>
            </div>
            <div class="ledger-field ledger-qualification">
              <dt>Qualification</dt>
              <dd>{record.qualification}</dd>
            </div>
          </dl>
        </div>
      </details>
      <p class="ledger-source">
        <span class="ledger-source-label">Source</span>
        {#each record.sources as source}
          <a href={source.href}>{source.name} ↗</a>
        {/each}
      </p>
    </li>
  {/each}
</ol>
