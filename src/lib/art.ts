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
  /** About cover, right half. Portrait 4:5, 1600 x 2000. */
  aboutCover: "/art/generated/about-field.webp",

  /** Work cover and reel, 01 WordyChain. Landscape 3:2, 1800 x 1200. */
  wordychain: "/art/generated/work-a.webp",

  /** Work reel, 02 JMC. Landscape 3:2, 1800 x 1200. */
  jmc: "/art/generated/work-b.webp",

  /** Work reel, 03 harness-agentic-sdlc. Landscape 3:2, 1800 x 1200. */
  harness: "/art/generated/work-c.webp",

  /** Challenges cover, full bleed. Landscape 16:9, 2400 x 1350. */
  challengesCover: "/art/generated/challenges-field.webp",

  /** Decorative cut-outs, transparent or paper-backed, used with multiply. */
  decorShards: "/art/generated/shape-shards.webp",
  decorMandala: "/art/generated/shape-mandala.webp",
  decorFlourish: "/art/generated/shape-flourish.webp",

  /** A seamless paper/ink texture tile, 1024 x 1024. */
  texturePaper: undefined,
};


/** Alt text for the generated slots; the drawn fallback carries its own. */
export const ART_ALT: Record<string, string> = {
  aboutCover: "A dense ornamental field of flat roses, palms and arches printed on cream paper.",
  wordychain: "Five flat sheets of rose, gold, jade, wine and cobalt stacked like paper, one for each package.",
  jmc: "Two flat vessels, one rose and one jade, joined by a single gold thread on cream paper.",
  harness: "A ring of large rose, jade and gold beads joined by a line, one bead in deep wine.",
  challengesCover: "An ink star chart of eight clusters and twenty-two nodes on cream paper.",
};
