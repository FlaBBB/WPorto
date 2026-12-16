# The figurative taste — John Kafka, four references

The extraction behind the door scene. Canvas: [index.html](index.html) (seven
pieces: sources, measured palettes, the hair grammar, the eye, the fabric, the
signature plate, the six-layer anatomy).

## What the references actually do

Four plates: a red-curtain profile with gold earrings, a close-up face split
red/cyan, a magenta field with lavender hair and acid accents, and a warm
close-up with pearls and a lace collar.

- **Skin is paper, not flesh.** Bone white `#f2e6d2` / `#fbf6ef`, with lavender
  `#b9b8e8` in the shadows and a single red accent at the lip or lash. No tan
  midtone, no grey shading.
- **Hair is a bundle of closed ribbons.** Sixty to a hundred tapered strands,
  each filled bone/peach with a dark-red `#600707` outline. White gaps are the
  highlights; the strands cross and occlude instead of blending.
- **The split is on every silhouette.** Red `#cf0305` on one side, cyan
  `#00a6c8` on the other, 2–4px; it reads as a misregistered print, not a glow.
- **Fabric is dense and flat.** Oxblood `#600707` and black damask, gold
  `#c3896e` thread, drawn at a 100–150px repeat. It is a field, never a texture
  overlay.
- **The eye carries the drawing.** Red lash strokes `#9a0607`, a pale blue iris
  `#8fb8e8`, a black pupil, a paper sclera, and the skin shadow as a flat
  lavender shape.
- **Jewels are three marks.** Gold body, garnet `#9a0607` stone, one white
  specular dot. No rendered metal.
- **Composition is a crop.** Face and shoulders fill the frame; a hand, a
  curtain or a collar frames the face; one flat field is left for type.
- **Palette per plate, not one palette.** Red room (`#150202`–`#cf0305`), cobalt
  room (`#e3e3f7`–`#c04032`), magenta room (`#fb18fb`–`#a860ee`), warm room
  (`#18100b`–`#dca872`). One room per section.

## The prompt recipe

Runner: Qwen-Image-2.1 Q8_0 on Modal. **CFG 3.0, 40 steps, 40px multiples.**
The negative prompt must include `gradient, soft shading, airbrush, blurred,
pastel, muted, photorealistic, 3d render, text, watermark`.

**Hero plate** (1344×1792):

> Flat screen-printed anime close-up portrait, three-quarter profile, eyes
> closed, long pale hair drawn as hundreds of individual tapered ribbons with
> bone-white highlights and dark-red outlines, bone-white skin with lavender
> shadows, red lash strokes, a pale blue iris, ornate oxblood and black damask
> collar with gold thread, heavy gold and garnet earrings, deep ink-black field;
> flat spot inks only, hard edges, no gradients, strong red/cyan chromatic
> aberration on every silhouette, no text.

**Curtain back** (1920×1088):

> Deep oxblood and black baroque curtain, dense flat damask, gold thread, bone
> engraving, right two-thirds; left third almost pure black for type; no
> figures, no gradients.

**Ornaments** (1344×1344, on `#00FF00`):

> One [object], flat screen-printed line art with bone-white outline and
> hatching, isolated and centred on pure chroma green, nothing else, no shadow,
> no gradient.

Key the green with `-fuzz 7–9% -transparent '#00ff00'`, then **despill**: any
remaining pixel where `g > r + 8 and g > b + 8` becomes the local ink.

## What the model gets wrong

- Hands and lace collars come back **photorealistic 3D** even at CFG 3 and with
  `3d render` in the negative. They do not belong in this collage: reject them.
- A rectangular crop of the portrait is **not** a cutout. Passing it through a
  luminance alpha keeps the pale background as a rectangle. Key only assets
  generated on chroma green, or use the whole portrait with an alpha matte.
- The portrait's black is `#010007`, not `#000`; match the scene ground to it.
- A full portrait on black can be used directly as a **plate** (its black merges
  with the section); a chroma-keyed one can be layered over the curtain.

## The door, final

A rendered head on a flat body filled with graffiti, newspaper and a grid, on
bone paper. To the right of her back, a trail of cut-out plates piles up: a dome
of anemones, a tangle of black lace with garnet drops, a cobalt fan. The head is
printed again as a red ghost and a cyan ghost, a few pixels apart, so the hair
carries the split and moves at its own depth. A vertical **Contact** is set in
white with `mix-blend-mode: difference`, so it reverses whatever it crosses —
paper, flowers, lace. Every plate has a `data-depth`: the character is not a
still image with decorations; her ghosts, the trail and the type all drift at
different rates.

The earlier six-plate curtain/torn-sheet study is kept in the branch history as
an experiment, not in the door.

## The clothes fall away from the head (X, 2025–26)

Four posts by [@john_kafka02](https://x.com/john_kafka02) — ERRATA
(2062498384498544953), STRAY (2055286750155866231) and the untitled post
(2049109596745453833) — settle the garment rule:

- **The head stays rendered.** Hair strands, lash by lash, a wet eye, skin with
  a little blush. That is the only part that is allowed to look observed.
- **The neck is the last real thing.** Below it, the body becomes a **flat
  silhouette** — a paper cut-out — with no folds, no seams, no shading, no 3D
  collar. The shape can be white on white and exist only through its outline.
- **The garment is a field, not a fabric.** The silhouette is filled with
  hand-drawn graffiti lettering, torn newspaper columns, thin grids, geometric
  triangles or a damask panel. The pattern is clipped to the shape; it does not
  wrap around a body.
- **The further from the head, the more it dissolves.** Shoulders keep a
  contour; the torso breaks into white, stripes or pattern panels; the legs and
  feet become marks, or disappear into the paper.
- **The ground is paper.** Bone paper or a collage of flat vertical panels
  (pale blue, oxblood, black). Never a black room: the head is the only dark
  anchor.
- **Split stays at the boundary** between the rendered head and the flat body,
  red one side, cyan the other.

Prompt grammar:

> rendered anime head, pale skin, detailed eye, [hair] · from the neck down a
> flat paper silhouette filled with [graffiti / newspaper / grid / damask] · no
> folds, no shading, no realistic clothing · the silhouette dissolves into bone
> paper · plain paper ground · black ink, oxblood, cobalt, one acid accent.

The door's first proof is `paper-hero` (below); the illustrative references are
not shipped.
