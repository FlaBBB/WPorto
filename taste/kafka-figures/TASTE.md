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

## The door, six plates

1. Curtain, full width — 0.04
2. Torn black sheet behind the type — 0.18
3. Split red — 0.42
4. Split cyan — 0.50
5. Figure, alpha — 0.12
6. Torn top mask (SVG) — static

The type sits on plate 2, a torn black scrap, not on a flat panel. The curtain
runs edge to edge (no black third); the torn top mask is an SVG `mask-image`, so
the paper above shows through an irregular contour instead of a border.
