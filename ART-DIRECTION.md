# Art direction — the image slots

The site is a printed monograph, not a screenshot gallery. Type is set by the
site; **the artwork carries the image**. Every large visual is a slot: a printed
SVG stands in today, and a generated picture can replace it without touching the
layout.

Reference: **John Kafka** — flat colour fields, hard edges, high contrast,
delicate linework, ornament at full density, type that overlaps the art. Not
Yoneyama Mai's camera bloom, and not a gradient anywhere.

## The rules

- **Flat colour only.** No gradients, no bloom, no soft shadows, no blur.
  Overlaps make new flat colours (multiply), like a two-ink print.
- **High contrast.** Paper `#f3ecde`, ink `#221b18`, wine `#6d2a34`,
  gold `#d9b478`, rose `#e3b7b4`, jade `#7d9a8f`, cobalt `#2d3557`.
  Any image should sit on this palette; colours outside it will look pasted on.
- **Paper is the ground.** Art may be cropped by the page edge, but it should
  read as printed on paper, not as a glowing screen.
- **No text inside the image.** The page sets the words. Letters in the art
  will collide with the site's own typography.
- **No invented screenshots or faces.** Diagrams, objects, patterns and
  abstraction are welcome; a fake UI or a stranger's portrait is not.
- **Leave negative space** where the layout puts type: the left 40% of a cover,
  the top-left of the About cover, the centre of the Work reel plate.

## The slots

| Slot | File (suggested) | Ratio / pixels | Where it appears | Composition |
|---|---|---|---|---|
| `aboutCover` | `public/art/about-cover.webp` | 4:5 — 1600×2000 | About cover, right 56% | A printed portrait of the monogram: the FLAB mark large, cropped by the right edge, one flat colour field behind it. Keep the left third quiet; the statement crosses it. |
| `wordychain` | `public/art/wordychain.webp` | 3:2 — 1800×1200 | Work cover + reel panel 01 | Five overlapping planes/ribbons, one per package (web, realtime, shared, dictionary, game-core), flat rose/gold/jade/wine/cobalt, thin ink rules. |
| `jmc` | `public/art/jmc.webp` | 3:2 — 1800×1200 | Work reel panel 02 | Two vessels on paper — an application and a database — joined by one gold thread. Flat rose and jade, ink outlines. |
| `harness` | `public/art/harness.webp` | 3:2 — 1800×1200 | Work reel panel 03 | A ring of eight beads (request → verify) with one bead marked in wine. Ink ring, gold ground or paper. |
| `challengesCover` | `public/art/challenges-cover.webp` | 16:9 — 2400×1350 | Challenges cover, full bleed | The star chart: eight clusters, twenty-two nodes, ink lines on paper, one flat accent per category. The left half must stay quiet for the title. |

The Writing and Article covers use real screenshots of the event scoreboard
(`src/lib/writing.ts`: `image`, `cover.src`). Replace them only with something
equally factual; they are evidence, not decoration.

## How to wire a generated image

1. Put the file in `public/art/` (webp or jpg, quality ~82, under ~400 KB,
   usually 1800–2400 px on the long edge).
2. Open `src/lib/art.ts` and set the slot's path:

```ts
export const ART = {
  aboutCover: "/art/about-cover.webp",
  wordychain: "/art/wordychain.webp",
  // ...
};
```

3. Update the `alt` in the page if the picture says something new. The frame,
   crop, hover and responsive behaviour are already defined by `PlateSlot`.

Leave a slot `undefined` to keep the drawn placeholder; nothing else changes.

## Prompt starters

Use these as a base and keep the palette/contrast language in every prompt.

- **aboutCover:** "Editorial poster, flat screen-print, a giant cream
  lowercase 'flab' wordmark on a deep wine field, gold mis-registered offset,
  thin ink orbit rings, cropped by the right edge, paper texture, no gradients,
  no text, high contrast, 4:5."
- **wordychain:** "Flat two-ink editorial illustration of five translucent
  overlapping planes stacked like sheets of silk, rose gold jade wine cobalt,
  thin ink outlines, on warm cream paper, no gradients, no text, 3:2."
- **jmc:** "Flat editorial illustration of two porcelain vessels on cream
  paper, one rose, one jade, joined by a single gold thread, ink outlines,
  screen-print, no gradients, no text, 3:2."
- **harness:** "Flat editorial illustration of a ring of eight pearls on warm
  paper, one pearl in deep wine, thin ink ring, gold accents, screen-print, no
  gradients, no text, 3:2."
- **challengesCover:** "Ink star chart on warm cream paper, eight clusters of
  small nodes, thin hairline constellation lines, flat gold wine jade cobalt
  marks, lots of paper, editorial print, no gradients, no text, 16:9."

## The generated set

The first set was generated on Modal with **Qwen-Image-2.1 (Q8_0, ComfyUI)**
from the runner in `/home/FlaB/tmp/qwen-fusal-modal`, 25 steps, CFG 1.0, flat
screen-print prompts, then cropped and converted to WebP. The chosen files:

| Slot | File | Source |
|---|---|---|
| `aboutCover` | `public/art/generated/about-field.webp` | `about-field-v1` |
| `wordychain` | `public/art/generated/work-a.webp` | `work-field-a-v1` (cropped 6% right) |
| `jmc` | `public/art/generated/work-b.webp` | `work-field-b-v1` (cropped 4% right) |
| `harness` | `public/art/generated/work-c.webp` | `work-field-c-v1` (cropped 4% right) |
| `challengesCover` | `public/art/generated/challenges-field.webp` | `challenges-field-v2` |
| `decorMandala` | `public/art/generated/shape-mandala.webp` | `shape-mandala-v1` (multiply) |
| `decorFlourish` | `public/art/generated/shape-flourish.webp` | `shape-flourish-v1` (cut out) |
| `decorShards` | `public/art/generated/shape-shards.webp` | `shape-shards-v1` (cut out, on the 404) |

The prompts and per-image metadata live beside the raw renders in
`art-incoming/` (git-ignored); the chosen files are the only ones committed.
The decorative shapes are generated on white and cut out to alpha before they
ship, so they sit on paper or wine without a box. The mandala opens the
contact plate, the shards mark the 404, the flourish is wired for the next
surface; the paper texture and the icons still use the drawn placeholders.

## The model

The set was made with **Qwen-Image-2.1 (Q8_0, ComfyUI, L4)**: 25 steps, CFG
1.0, 95–120 s per image, about **$0.94 for the 20-image batch**. The wider
shortlist and the one alternative that was actually tested (Chroma1-HD) are in
[ART-RESEARCH.md](ART-RESEARCH.md): Chroma loses on gradients and airbrushed
shading, the larger Chinese models cannot fit the L4, and the licences of
Krea/Kolors rule them out. **Stay on Qwen.** The cheapest next experiment is
the Apache-2.0 [Poster Style REDMOND](https://artificialguy.com/blog/poster-style-redmond-lora-flux-qwen-zimage)
LoRA (81 MB, trigger `POSTER.`) on the same runner (~$0.05), not a base switch.

Two honest notes: the generated paper is lighter than `#f3ecde` (about
`#fbf5e1`), so full-bleed images must either multiply into the page or keep
their type on a paper panel; and CFG 1.0 makes negative prompts inert, so
exclusions belong in the positive prompt.

## The printed marks

Six black-on-white marks — `arrow`, `star`, `crown`, `key`, `eye`, `spark` —
are cut to alpha and stored in `public/art/print/icons/`. The site's UI still
uses the drawn SVG glyphs because they stay crisp at 16–28 px; the raster marks
are there for larger decorative use. The generated paper and ink textures stay
with the batch in `art-incoming/` (git-ignored); the ink tile is effectively
seamless, the paper tile has a faint seam.

### Prompt lessons for the next batch

- Name the medium first: "flat two-ink screen-print editorial illustration on
  warm cream paper".
- List the muted inks and the exclusions explicitly: "dusty rose, antique
  gold, sage jade, deep wine; no vivid magenta, no bright teal, no gradient".
- Reserve the type area in its own sentence: "the left third almost completely
  empty warm cream paper".
- For a swash, ask for a "bold tapered brush stroke"; "flourish" produced a
  thin oval ring. Skip generated torn edges (they read as a photographed
  strip); the drawn `TornEdge` is better.
- Cut-outs: "plain white paper, nothing else on the page" — then the asset can
  be cut to alpha cleanly.
- The current fields are 1200–1280 px on the long edge. For 2× displays, ask
  for 1600–1800 px next time; the layout scales, the files are the limit.

## What is already drawn

The placeholders are real SVGs, not grey boxes: `Sigil`, `ProjectPlate`,
`ChallengeMap`, `PatternStrip`, `Bloom`. They share the palette and can stay if
an image is not generated.
