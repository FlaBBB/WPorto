/**
 * The drawing half of the opening sculpture.
 *
 * It is kept out of the Svelte component so the render loop is one plain
 * function over the built field: no reactive state, no DOM reads, no per-frame
 * allocation. The spellings of the projection and the alpha ramp are the ones
 * the sculpture has always used; what changed is how the glyph reaches the
 * canvas. A star used to set a fresh `font` and `fillStyle` string and call
 * `fillText`; now it blits a pre-rasterised sprite (see `sculptureGlyphs.ts`)
 * and sets one alpha. The per-star font change was the loop's most expensive
 * repeated state change.
 *
 * The body rotation is computed once per frame here, rather than per particle.
 * `project()` remains the shared, tested projection for other scenes; this loop
 * inlines the same arithmetic with the frame's trigonometry already resolved.
 */

import {
  AMBIENT_VIOLET_TONE,
  FIELD_VIOLET_TONE,
  GLYPHS,
} from "./stars";
import {
  GATHER_STAGGER,
  MAX_ROT_X,
  clamp01,
  easeGather,
  type Field,
  type Particle,
} from "./sculptureField";
import { SPRITE_SCALE, SPRITE_SIDE, type GlyphSprites } from "./sculptureGlyphs";

/** The pose the two layers are drawn at: the break, the drift and the clock. */
export type SculpturePose = {
  /** How far the mark is assembled, 1 whole and 0 fully scattered. */
  gather: number;
  /** How far the handover drift has travelled, 0 to 1. */
  parallax: number;
  /**
   * How far the surface has lifted from the opening's dark to the site's paper,
   * 0 to 1. The star ink follows this rather than switching on the click: paper
   * ink on the still-dark ground would make the cloud disappear for the first
   * half of the handover.
   */
  surfaceLift: number;
  /** Seconds since the page started, for glyph rotation and the body sway. */
  clock: number;
  /** The field's body rotation around Y, published once per frame. */
  bodyRotationY: number;
};

const GLYPH_COUNT = GLYPHS.length;

/** The scale cap the projection has always applied to the nearest stars. */
const MAX_SCALE = 2.2;

/**
 * Draws the mark's particle field. The path is the same one the old `fillText`
 * loop traced; only the glyph rasterisation and the per-particle trigonometry
 * changed.
 */
export function drawField(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  dpr: number,
  field: Field,
  pose: SculpturePose,
  sprites: GlyphSprites,
): void {
  const { particles, spreadZ, focalLength, assembledSize, scatteredSize } = field;
  const { gather, parallax, clock, bodyRotationY } = pose;

  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);

  const centreX = width / 2;
  const centreY = height / 2;

  // A gentle body rotation as the field opens up, so the cloud reads as a
  // volume. It relaxes to zero at full assembly, keeping the mark stable.
  const opening = 1 - gather;
  const rotX = Math.cos(clock * 0.09) * MAX_ROT_X * opening;
  const cosY = Math.cos(bodyRotationY);
  const sinY = Math.sin(bodyRotationY);
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);

  // Paper ink only once the ground is light enough to read it.
  const ground = pose.surfaceLift >= 0.5 ? 1 : 0;
  const spreadDepth = 1 / (2 * spreadZ);
  const scatterBase = scatteredSize + (assembledSize - scatteredSize) * gather;
  const drift = parallax > 0;
  const edgeScaleX = 1 / (width * 0.16);
  const edgeScaleY = 1 / (height * 0.16);

  for (let index = 0; index < particles.length; index += 1) {
    const particle: Particle = particles[index];

    const progress = clamp01(
      (gather - particle.delay) / (1 - GATHER_STAGGER),
    );
    const eased = easeGather(progress);

    const x = particle.sx + (particle.tx - particle.sx) * eased;
    let y = particle.sy + (particle.ty - particle.sy) * eased;
    const z = particle.sz + (particle.tz - particle.sz) * eased;

    // Parallax: the sky travels up as the opening hands over. Depth decides how
    // far each star moves, so the field reads as a volume being passed through
    // rather than a flat sheet being pushed.
    if (drift) {
      const depthRatio = clamp01((z + spreadZ) * spreadDepth);
      y -= parallax * height * (0.35 + (1 - depthRatio) * 1.15);
    }

    // Inlined `project()`: the frame's sines and cosines are already resolved,
    // so a star costs arithmetic instead of four trig calls.
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;
    const y1 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const denominator = focalLength + z2;
    if (denominator <= 1) continue;
    const scale = Math.min(MAX_SCALE, focalLength / denominator);
    const pointX = centreX + x1 * scale;
    const pointY = centreY + y1 * scale;
    if (
      pointX < -48 ||
      pointX > width + 48 ||
      pointY < -48 ||
      pointY > height + 48
    ) {
      continue;
    }

    // Nearer particles are larger, brighter and use denser glyphs.
    const depth = clamp01((z2 + spreadZ) * spreadDepth);
    const near = 1 - depth;
    const size = scatterBase * particle.size * scale;
    if (size < 1.1) continue;

    const glyphIndex =
      (particle.glyph +
        Math.floor(clock * particle.glyphRate + particle.glyphPhase)) %
      GLYPH_COUNT;

    const scatteredAlpha = 0.3 + near * 0.62;
    const assembledAlpha = 0.62 + near * 0.38;
    const baseAlpha =
      scatteredAlpha + (assembledAlpha - scatteredAlpha) * gather;
    let alpha = baseAlpha * (0.5 + 0.5 * Math.min(1, scale));

    // Fade fully to zero at the field edge so the cloud dissolves instead of
    // ending on the clipped boundary with a flat-cut glyph.
    const edge = clamp01(
      Math.min(
        pointX * edgeScaleX,
        (width - pointX) * edgeScaleX,
        pointY * edgeScaleY,
        (height - pointY) * edgeScaleY,
      ),
    );
    alpha *= edge;
    if (alpha < 0.01) continue;

    const tint = particle.tone > FIELD_VIOLET_TONE ? 1 : 0;
    const destination = size * SPRITE_SCALE;
    context.globalAlpha = alpha;
    context.drawImage(
      sprites.atlases[ground][tint],
      glyphIndex * SPRITE_SIDE,
      0,
      SPRITE_SIDE,
      SPRITE_SIDE,
      pointX - destination / 2,
      pointY - destination / 2,
      destination,
      destination,
    );
  }

  context.globalAlpha = 1;
}

/**
 * Draws the sparse ambient population behind the mark. These stars keep their
 * own drift clock and are the far layer, so they travel least in the parallax.
 */
export function drawAmbient(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  dpr: number,
  field: Field,
  pose: SculpturePose,
  sprites: GlyphSprites,
): void {
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, width, height);

  const { ambient } = field;
  const { clock, parallax } = pose;
  const ground = pose.surfaceLift >= 0.5 ? 1 : 0;

  for (let index = 0; index < ambient.length; index += 1) {
    const star = ambient[index];
    const x =
      star.ax + Math.sin(clock * star.freqX + star.phaseX) * star.amp;
    let y = star.ay + Math.cos(clock * star.freqY + star.phaseY) * star.amp;
    // The ambient population is the far layer, so it travels least.
    y -= parallax * height * 0.45;
    if (x < -32 || x > width + 32 || y < -32 || y > height + 32) continue;

    const glyphIndex =
      (star.glyph +
        Math.floor(clock * star.glyphRate + star.glyphPhase)) %
      GLYPH_COUNT;

    const pulse = 0.62 + 0.38 * Math.sin(clock * star.alphaFreq + star.alphaPhase);
    const alpha = star.baseAlpha * pulse;
    if (alpha < 0.01) continue;

    const tint = star.tone > AMBIENT_VIOLET_TONE ? 1 : 0;
    const destination = star.size * SPRITE_SCALE;
    context.globalAlpha = alpha;
    context.drawImage(
      sprites.atlases[ground][tint],
      glyphIndex * SPRITE_SIDE,
      0,
      SPRITE_SIDE,
      SPRITE_SIDE,
      x - destination / 2,
      y - destination / 2,
      destination,
      destination,
    );
  }

  context.globalAlpha = 1;
}
