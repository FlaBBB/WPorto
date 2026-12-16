/**
 * The image slots.
 *
 * Every large artwork on the site is a slot: the page draws its own printed
 * SVG by default, and a generated image can replace it without touching the
 * layout. Put the file in `public/art/` and set its path here — the frame,
 * ratio, crop and hover behaviour are already defined by the page.
 *
 * Dimensions, composition and palette for each slot are in ART-DIRECTION.md.
 * Leave a slot `undefined` to keep the drawn placeholder.
 */
export const ART: Record<string, string | undefined> = {
  /** About cover, right half. Portrait, printed field. */
  aboutCover: "/art/print/about-field.webp",

  /** The cover band. A wide crop of the same field. */
  coverField: "/art/print/cover-field.webp",

  /** Writing cover. The printed pages. */
  writingPlate: "/art/print/cover-field.webp",

  /** The door scene: the night garden and its cut-out ornaments. */
  workField: "/art/scenes/work-field.webp",
  figCurtain: "/art/scenes/fig-curtain-full.webp",
  figSheet: "/art/scenes/fig-sheet.webp",
  figHero: "/art/scenes/fig-hero.webp",
  figHeroCut: "/art/scenes/fig-hero-cut.webp",
  figSplitRed: "/art/scenes/fig-split-red.webp",
  figSplitCyan: "/art/scenes/fig-split-cyan.webp",
  workPlates: "/art/scenes/plates-cut.webp",
  chalField: "/art/scenes/chal-field.webp",
  chalNodes: "/art/scenes/nodes-cut.webp",

  /** Work cover and reel, 01 WordyChain. The exploded stack. */
  wordychain: "/art/print/work-stack.webp",

  /** Work reel, 02 JMC. The two vessels. */
  jmc: "/art/print/work-jmc.webp",

  /** Work reel, 03 harness-agentic-sdlc. The bead ring. */
  harness: "/art/print/work-harness.webp",

  /** Challenges cover, full bleed. Landscape 16:9, 2400 x 1350. */
  challengesCover: undefined,

};


/** Alt text for the generated slots; the drawn fallback carries its own. */
export const ART_ALT: Record<string, string> = {
  aboutCover: "A dense screen-printed field of fan palms and arches in electric cobalt, acid green and magenta, cut hard by the frame.",
  coverField: "A wide band of fan palms printed in cobalt, acid and magenta, dense at the right and thinning to bare paper at the left.",
  writingPlate: "A printed plate for the writeup.",
  wordychain: "An exploded axonometric stack of paper plates in cobalt, acid and magenta, drawn in dense black engraving with callout lines.",
  jmc: "Two engraved vessels, one cobalt and one acid green, joined by a single magenta thread on bone paper.",
  harness: "A ring of eight engraved beads in cobalt, acid and magenta, one in black, joined by a single ink line and dashed guide circles.",
  challengesCover: "An ink star chart of eight clusters and twenty-two nodes on cream paper.",
};
