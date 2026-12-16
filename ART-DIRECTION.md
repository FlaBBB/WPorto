# Art direction — the printed press

The site is a printed poster set, not a screenshot gallery. Type is set by the
site; **the artwork carries the image**. Every large visual is a slot: the page
draws a fallback, and a printed plate can replace it without touching the layout.

Reference: **John Kafka** — one electric field, dense hand-drawn linework, a
hard seam between type and art, blown paper whites, and a press that is always a
couple of millimetres out of register. The taste is extracted in
[`taste/john-kafka/`](taste/john-kafka/index.html): palette, type scale, the
signature poster rebuilt in code, and the printer's marks.

## The rules

- **One electric field.** Cobalt `#1b3ee8`, acid `#d9f542` or magenta `#ef5ce0`
  — one per composition, never two at equal weight. The rest is bone paper
  `#f5f4ef` and ink `#131211`.
- **No soft anything.** No gradients, bloom, blur, glow or drop shadows. Depth
  comes from overlap, hard edges and the number of lines.
- **Linework is dense.** Hundreds of tapered strokes, drawn in bunches, with
  hatch shadows and 3/6 stitch dashes inside the forms. A shape with four lines
  is a caption, not a plate.
- **Register is visible.** Black edges are printed twice: signal red `#d93a22`
  at −2px, cyan `#00a6c8` at +2px, multiply. The SVG platemarks do this; the
  generated plates are printed clean and the page supplies the crops and chips.
- **Paper is a shape.** The white in the plate is the page, cut hard. The type
  band is never a hole: it carries vertical type, crop brackets and a folio.
- **No text inside the image.** The page sets the words. Letters in the art
  collide with the site's own typography.
- **No invented screenshots or faces.** Diagrams, objects, patterns and
  abstraction are welcome; a fake UI or a stranger's portrait is not.

## The slots

| Slot | File | Size | Where | Composition |
|---|---|---|---|---|
| `aboutCover` | `public/art/print/about-field.webp` | 1300×2084 | About cover, right 48% | Fan palms, arched fronds and blooms in cobalt, acid and magenta, dense at the right, cut hard by the seam. Left side quiet. |
| `coverField` | `public/art/print/cover-field.webp` | 2000×704 | Home band + Writing plate + 404 fragment | A wide crop of the same field: dense at the right, thinning to bare paper at the left. |
| `wordychain` | `public/art/print/work-stack.webp` | 2000×1730 | Work cover, left 54%; reel 01 | An exploded axonometric stack of five plates and folded ribbons, dense black hatching and callout lines, cobalt/magenta/acid. |
| `jmc` | `public/art/print/work-jmc.webp` | 2000×1467 | Reel 02 | Two engraved vessels, cobalt and acid, joined by one magenta thread. |
| `harness` | `public/art/print/work-harness.webp` | 2000×1467 | Reel 03 | A ring of eight engraved beads in cobalt, acid and magenta, one black, with dashed guide circles. |
| `challengesCover` | *(drawn)* | — | Challenges cover | `ChallengeMap` overlays the paper; the image slot stays `undefined`. |

The **Writing** cover uses the `coverField` plate rather than the event
scoreboard screenshot: the writeup itself is the evidence, and a screenshot of a
CTF platform pulls the page back into the browser. The factual caption moved to
the cover text.

## Generating a plate

The runner is `/home/FlaB/tmp/qwen-fusal-modal` (Qwen-Image-2.1 Q8_0 on an L4,
ComfyUI). **The settings matter more than the prompt.**

- **CFG 1.0 was the bug.** It switches guidance off, so the model returned the
  soft, washed, painterly average. At `--cfg 3.0` with 40 steps the same model
  returns crisp flat inks and follows the palette.
- Use `--steps 40 --cfg 3.0`, a negative prompt
  (`gradient, soft shading, airbrush, blurred, pastel, muted, brown, beige, gold,
  sepia, text, watermark, photorealistic, 3d render`) and 1536–1920 px.
- Ask for the palette by name: *electric cobalt blue, acid chartreuse, hot
  magenta, dense black, on bone white*, and *four flat spot inks only*.
- Ask for *dense fine black engraving, hatching, dashed contours, callout lines,
  cut hard by the frame* — density is what makes the plate.
- Leave a quiet third for the page's type.
- Post: crop the empty margin, map near-white to `#f5f4ef`
  (`magick … -fuzz 4% -fill '#f5f4ef' -opaque white`), resize to the slot's
  2× width, WebP q72–80.
- Record the seed, size and prompt in the page's plate comment or the commit.

## Upscaling

Everything is generated at 1344–1920 px, then upscaled ×2 with **Kandinsky
ImageSR 2.0** (MIT, BF16 transformer + FLUX VAE) on Modal. The upscale runs on
the *generated plate*, never on the public file: `public/art/` holds downscales,
and the figure is a cut of its plate.

```bash
/home/FlaB/tmp/qwen-fusal-modal/.venv/bin/modal run scripts/upscale_kandinsky.py
# one asset:      --only fig-hero-cut
# the prints too: --set prints --force
```

| Asset | Generated plate | Master |
|---|---|---|
| `scenes/fig-hero-cut` | `art-incoming/scenes/same-face-1.png` 1344×1792 | `upscaled/fig-hero-cut.png` 2688×3584 |
| `scenes/work-field` | `art-incoming/scenes/work-1.png` 1920×1088 | `upscaled/work-field.png` 3840×2176 |
| `scenes/chal-field` | `art-incoming/scenes/chal2-1.png` 1920×1088 | `upscaled/chal-field.png` 3840×2176 |
| `print/about-field` | tall garden plate, 1100×1763 (plate not kept) | `upscaled/about-field.webp` 2200×3526 |
| `print/cover-field` | wide band cropped off that plate | `upscaled/cover-field.webp` 3200×1126 |
| `print/work-stack` | `jk/gen/stack-test1.png` 1920×1280, cropped | `upscaled/work-stack.webp` 2800×2422 |
| `print/work-jmc` | `jk/gen/jmc-test1.png` 1600×1184 | `upscaled/work-jmc.webp` 2800×2054 |
| `print/work-harness` | `jk/gen/harness-test1.png` 1600×1184 | `upscaled/work-harness.webp` 2800×2054 |

- One L4, `creativity 4`, 25% tile overlap; the first run downloads 7.4 GB into
  the `wporto-upscale-cache` volume. Three scenes take ~3 min end to end.
- Scenes are written lossless as PNG so a cut can be keyed at full resolution;
  the print masters stay WebP q95. Each master has a JSON sidecar with its
  source, model revision and size.
- The plates were generated at 1536–1920 px, so their masters in the table came
  from the first ×2 run. Re-running `--set prints` reads the public files, which
  are downscales of those masters: it cannot add detail, only change it.
- The model keeps the hard edges and the hatching, and tightens the hairlines at
  the cost of some paper grain, which the site's `.n-grain` overlay puts back.
- Downscale a master to the slot's ×2 width, map near-white back to `#f5f4ef`,
  WebP q72–80. The five plates are 1.8 MB total.
- Do not feed the images through a second generative pass; the model is a
  resampler, not a repainter. At `creativity` above 5 it starts smoothing the
  screen-print dots.

## The door backdrop

The reference sets the figure against one huge printed plate and a small
rectangle block; the paper is the page. Only circles and rectangles are
allowed, and the one curve is a circle's arc, not a freehand cut:

| Surface | Shape | Rule |
|---|---|---|
| `.door-orbit` | 111vw disc | a circle clipped by the section rectangle; its top-left arc is the only curve on the page |
| `.door-panel--corner` | 16.6% × 30% | rectangle behind the top of the hair |

The plate is `backdrop-n.webp` (1536×1920), generated from the coat crop
`art-incoming/ref/coat-design.png` so it carries the jacket's exact design:
cobalt graffiti, magenta paint, signal-red grid, torn newsprint columns. It is
shown at 1:1 with `background-position: 0% 50%`, so the visible bay keeps the
small-scale density instead of a zoomed crop. `doorMain` and `doorCorner` both
point at it; the coat and the wall are now the same print, so the figure
camouflages into the plate the way the reference's black coat does, with the
pale head and hair as the anchor. Options kept in `art-incoming/backdrops/`:
`m` (darker coat print), `b` (large newsprint/graffiti strokes), `l` (dense
blue), `h` (quiet grid), `j` (dense torn newsprint). The far-left strip was
removed; the left edge stays paper.

## The three editions

The dark sections were extracted into three rooms in
[`taste/contrast-editions/`](taste/contrast-editions/index.html): each palette,
its measured WCAG pairs, the door at size and the section rhythm.

| Edition | Rooms | Branch |
|---|---|---|
| **A · Oxblood & Olive** | warm bone paper; olive method; oxblood door, writing and one colophon; gold display | `edition-a-oxblood` |
| **B · Cobalt & Ink** | cool paper; ink method; cobalt door; cobalt writing cover; acid links | `edition-b-cobalt` |
| **C · Magenta & Acid** | white paper; magenta method; near-black door and writing; cobalt work colophon; magenta display on paper | `edition-c-magenta` |

Each edition is its own git worktree under `.agents/worktrees/` and its own
page CSS (`src/styles/edition.css`). They share the plates, the type and the
layout; only the rooms and the paper accent change. `main` stays the base with
the current cobalt/ink press.

## Wiring a plate

1. Put the file in `public/art/print/`.
2. Set the path in `src/lib/art.ts` and update `ART_ALT`.
3. The frame, crop and ratio are already defined by `PlateSlot`; leave the slot
   `undefined` to keep the drawn `ChallengeMap` / `ProjectPlate` fallback.

The generated set is 1.5 MB total for five plates. Keep any new plate under
~500 KB; the hero plates are the only large downloads on the page.
