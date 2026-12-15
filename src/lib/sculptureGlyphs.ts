/**
 * The opening sculpture's glyph sprites.
 *
 * A star is a single character drawn in one of two inks, at a size that changes
 * every frame. Drawing that with `fillText` means the canvas re-parses the font
 * string, re-shapes the glyph and re-rasterises it for every star of every
 * frame — over a thousand times a frame on the opening.
 *
 * The glyph set is fixed, so the shapes can be rasterised once, at the largest
 * size the field can draw at the device-pixel-ratio cap, and blitted afterwards.
 * Drawing one sprite is a `drawImage` with an alpha, which lets the render loop
 * skip the font and paint state changes entirely.
 *
 * Every glyph in an ink and ground is packed into one atlas, so the stage holds
 * four textures rather than one per glyph, and the rasterisation happens in four
 * canvases instead of dozens — the visible start-up cost of this optimisation is
 * a handful of milliseconds, not a frame budget.
 *
 * This module only builds the sprites. The field's renderer reads them, and the
 * component rebuilds them once the page's monospace face has loaded so the mark
 * is drawn in the site's own type rather than the fallback.
 */

import {
  DENSE_GLYPHS,
  GLYPHS,
  STAR_INK,
  STAR_INK_ON_PAPER,
  STAR_VIOLET,
  STAR_VIOLET_ON_PAPER,
} from "./stars";

/**
 * One glyph's cell, in device pixels. It is drawn at `SPRITE_FONT_SIZE`, leaving
 * a margin so the widest star does not clip. At the field's maximum on-screen
 * size and the device-pixel-ratio cap, the sprite is never upscaled.
 */
export const SPRITE_SIDE = 120;
const SPRITE_FONT_SIZE = 96;

/**
 * The destination box for a drawn star is `size * SPRITE_SCALE`; the glyph's ink
 * then lands at the same size a `fillText` of that font size produced.
 */
export const SPRITE_SCALE = SPRITE_SIDE / SPRITE_FONT_SIZE;

/** The ink sets: index 0 is the opening's dark ground, 1 is the site's paper. */
const GROUNDS = [
  [STAR_INK, STAR_VIOLET],
  [STAR_INK_ON_PAPER, STAR_VIOLET_ON_PAPER],
] as const;

/**
 * Per ground (0 = the opening's dark, 1 = the site's paper), per tint
 * (0 = ink, 1 = the violet accent). Glyph `g` sits at `x = g * SPRITE_SIDE`;
 * the ground and tint are baked in so a frame never builds a colour string.
 */
export type GlyphSprites = {
  atlases: HTMLCanvasElement[][];
};

/**
 * Rasterises every glyph once. Returns `undefined` when an offscreen canvas
 * cannot provide a 2D context; the component treats that like a canvas that
 * cannot draw and falls back to the static mark.
 */
export function createGlyphSprites(fontFamily: string): GlyphSprites | undefined {
  const atlases: HTMLCanvasElement[][] = [];

  for (const tints of GROUNDS) {
    const byTint: HTMLCanvasElement[] = [];

    for (const color of tints) {
      const atlas = document.createElement("canvas");
      atlas.width = SPRITE_SIDE * GLYPHS.length;
      atlas.height = SPRITE_SIDE;
      const context = atlas.getContext("2d");
      if (!context) return undefined;

      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillStyle = `rgb(${color})`;

      for (let index = 0; index < GLYPHS.length; index += 1) {
        const glyph = GLYPHS[index];
        const weight = DENSE_GLYPHS.has(glyph) ? 400 : 300;
        context.font = `${weight} ${SPRITE_FONT_SIZE}px ${fontFamily}`;
        context.fillText(
          glyph,
          index * SPRITE_SIDE + SPRITE_SIDE / 2,
          SPRITE_SIDE / 2,
        );
      }

      byTint.push(atlas);
    }

    atlases.push(byTint);
  }

  return { atlases };
}
