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
  aboutCover: undefined,

  /** Work cover and reel, 01 WordyChain. Landscape 3:2, 1800 x 1200. */
  wordychain: undefined,

  /** Work reel, 02 JMC. Landscape 3:2, 1800 x 1200. */
  jmc: undefined,

  /** Work reel, 03 harness-agentic-sdlc. Landscape 3:2, 1800 x 1200. */
  harness: undefined,

  /** Challenges cover, full bleed. Landscape 16:9, 2400 x 1350. */
  challengesCover: undefined,

  /** Decorative cut-outs, transparent or paper-backed, used with multiply. */
  decorShards: undefined,
  decorMandala: undefined,
  decorFlourish: undefined,

  /** A seamless paper/ink texture tile, 1024 x 1024. */
  texturePaper: undefined,
};
