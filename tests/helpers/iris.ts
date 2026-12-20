export type Box = { width: number; height: number };

const number = String.raw`[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?`;
const length = `(${number})(px|%)`;
const pattern = new RegExp(
  String.raw`^circle\(\s*${length}(?:\s+at\s+${length}\s+${length})?\s*\)$`, "i",
);

// A missing 'at' defaults to the centre. Reject everything outside this
// contract, including an absent clip or a box with no measurable area.
export function measure(clip: string, { width, height }: Box) {
  const match = pattern.exec(clip.trim());
  if (!match) throw new Error(`Unsupported clip-path: ${clip}`);
  const px = (index: number, reference: number) =>
    match[index + 1] === "%" ? Number(match[index]) * reference / 100 : Number(match[index]);
  const radius = px(1, Math.hypot(width, height) / Math.SQRT2);
  const x = match[3] === undefined ? width / 2 : px(3, width);
  const y = match[5] === undefined ? height / 2 : px(5, height);
  const farthest = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  if (!(width > 0 && height > 0 && radius >= 0) || ![radius, farthest].every(Number.isFinite)) {
    throw new Error(`Invalid iris geometry: ${clip} in ${width}×${height}`);
  }
  return { radius, farthest, x, y };
}

type Reading = ReturnType<typeof measure>;
const tolerance = 0.5; // CSS pixels

export function covers({ radius, farthest }: Reading) {
  return radius + tolerance >= farthest;
}

export function assertRevealShape(samples: Reading[]) {
  if (!samples.length || !covers(samples[0])) throw new Error("Incomplete initial cover");
  let previous = samples[0].radius;
  let partial = false;
  for (const sample of samples) {
    if (sample.radius > previous + tolerance) throw new Error("Radius grows during reveal");
    if (!covers(sample) && sample.radius > tolerance) partial = true;
    previous = sample.radius;
  }
  if (!partial) throw new Error(`No intermediate radius in ${samples.map(s => s.radius.toFixed(2))}`);
  if (previous > tolerance) throw new Error(`Cover still closed at ${previous}px`);
}
