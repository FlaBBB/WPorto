export const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

export const mix = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

/** Smooth only the camera's authored keyframes; scroll itself stays reversible. */
export const smooth = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

/** The single deterministic pose shared by geometry, lighting and DOM copy. */
export function sampleMonolithPose(progress: number, mobile = false) {
  const p = clamp(progress);
  const formation = smooth(p / 0.24);
  const opening = smooth((p - 0.26) / 0.2);
  const entry = smooth((p - 0.42) / 0.23);
  const exit = smooth((p - 0.76) / 0.24);
  const spread = mobile ? 0.75 : 2.35;
  return {
    formation,
    opening,
    entry,
    exit,
    monolithOpacity: smooth(p / 0.12) * (1 - smooth((p - 0.48) / 0.17)),
    markOpacity: 1 - smooth(p / 0.17),
    shellX: mix(mobile ? 0.47 : 0.73, spread, opening),
    shellAngle: mix(0, mobile ? 0.07 : 0.16, opening),
    shellDepth: mix(0.42, mobile ? 1.05 : 1.9, opening),
    chamberOpacity: smooth((p - 0.28) / 0.18) * (1 - smooth((p - 0.77) / 0.12)),
    cameraX: mix(mobile ? 1.35 : 5.8, mobile ? 0.8 : 2.2, entry) + exit * (mobile ? 1.2 : 5),
    cameraY: mix(mobile ? 0.8 : 1.15, mobile ? 0.8 : 1.35, entry) + exit * 0.8,
    cameraZ: mix(mobile ? 17 : 15.2, mobile ? 18 : 17.2, entry) + exit * (mobile ? 5 : 10),
    targetX: mix(mobile ? 0.25 : 1.4, mobile ? 0 : 0.6, entry) + exit * (mobile ? 0 : 1.2),
    targetY: mix(mobile ? 0.2 : 0.35, mobile ? 0.2 : 0.4, entry) + exit * 0.5,
  };
}
