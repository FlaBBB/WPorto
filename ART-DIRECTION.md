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

## Upscaling a plate

The plates are generated at 1400–1600 px, then upscaled ×2 with **Kandinsky
ImageSR 2.0** (MIT, BF16 transformer + FLUX VAE) on Modal:

```bash
/home/FlaB/tmp/qwen-fusal-modal/.venv/bin/modal run scripts/upscale_kandinsky.py
# one plate: --only work-jmc
```

- One L4, `creativity 4`, 25% tile overlap; the first run downloads 7.4 GB into
  the `wporto-upscale-cache` volume.
- The model keeps the hard edges and the hatching; at display size it removes a
  little of the paper grain, which the site's `.n-grain` overlay puts back.
- Downscale the ×2 result to the sizes in the table (1300–2000 px wide), map
  near-white back to `#f5f4ef`, WebP q74–80. The five plates are 1.8 MB total.
- Do not feed the images through a second generative pass; the model is a
  resampler, not a repainter. At `creativity` above 5 it starts smoothing the
  screen-print dots.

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
