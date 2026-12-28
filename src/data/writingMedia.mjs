// Generated responsive media lookup for large writing images. Originals stay untouched for zoom/loupe.
export const WRITING_VARIANTS = {
  "/images/writing/tcp1p-cover.webp": {
    "base": "/images/writing/r/tcp1p-cover",
    "widths": [
      720,
      1080
    ],
    "full": 2648
  },
  "/images/writing/tcp1p/average-flag-checker-02.webp": {
    "base": "/images/writing/r/tcp1p__average-flag-checker-02",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/average-flag-checker-03.webp": {
    "base": "/images/writing/r/tcp1p__average-flag-checker-03",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/average-flag-checker-04.webp": {
    "base": "/images/writing/r/tcp1p__average-flag-checker-04",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/ida-ghidra-me-02.webp": {
    "base": "/images/writing/r/tcp1p__ida-ghidra-me-02",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/nyann-03.webp": {
    "base": "/images/writing/r/tcp1p__nyann-03",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/nyann-04.webp": {
    "base": "/images/writing/r/tcp1p__nyann-04",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/nyann-05.webp": {
    "base": "/images/writing/r/tcp1p__nyann-05",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/serial-03.webp": {
    "base": "/images/writing/r/tcp1p__serial-03",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/serial-04.webp": {
    "base": "/images/writing/r/tcp1p__serial-04",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/wannaflag-03.webp": {
    "base": "/images/writing/r/tcp1p__wannaflag-03",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/wannaflag-04.webp": {
    "base": "/images/writing/r/tcp1p__wannaflag-04",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/wannaflag-05.webp": {
    "base": "/images/writing/r/tcp1p__wannaflag-05",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/wannaflag-06.webp": {
    "base": "/images/writing/r/tcp1p__wannaflag-06",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/wannaflag-07.webp": {
    "base": "/images/writing/r/tcp1p__wannaflag-07",
    "widths": [
      720,
      1080
    ],
    "full": 2048
  },
  "/images/writing/tcp1p/wannaflag-08.webp": {
    "base": "/images/writing/r/tcp1p__wannaflag-08",
    "widths": [
      720,
      1080
    ],
    "full": 1472
  },
  "/images/writing/cyber-jawara/Byt9Ls3gJg.webp": {
    "base": "/images/writing/r/cyber-jawara__Byt9Ls3gJg",
    "widths": [
      720,
      1080
    ],
    "full": 2650
  },
  "/images/writing/cyber-jawara/SyvHrR2ekx.webp": {
    "base": "/images/writing/r/cyber-jawara__SyvHrR2ekx",
    "widths": [
      720,
      1080
    ],
    "full": 1224
  },
  "/images/writing/cyber-jawara/r1u3paheJe.webp": {
    "base": "/images/writing/r/cyber-jawara__r1u3paheJe",
    "widths": [
      720,
      1080
    ],
    "full": 2732
  }
};

export function writingSrcSet(src) {
  const entry = WRITING_VARIANTS[src];
  if (!entry) return undefined;
  return [
    ...entry.widths.map((w) => `${entry.base}-${w}.webp ${w}w`),
    `${src} ${entry.full}w`,
  ].join(", ");
}
