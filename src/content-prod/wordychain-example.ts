/* GENERATED from ../verify/wordychain-tests/examples.ts by scripts/sync-2c-example.mjs — edit there, not here. */

/** The example shape, as the assertion file declares it. */
export type Mode = "easy" | "medium" | "hard";

export type ChainExample = {
  mode: Mode;
  title: string;
  /** Words in play order; the first is the starter, the rest are submitted answers. */
  words: string[];
  /** The suffix the server selects after each word except the last. */
  suffixes: string[];
  draws?: number[];
  /** Where the chain starts: the server's own starter, or a match started elsewhere. */
  kind: "server" | "custom";
};

export const EXAMPLES: ChainExample[] = [
  // the server's own starter, then the two draws the brief names
  { mode: "medium", title: "Medium", words: ["biru", "uang", "angpau"], suffixes: ["u", "ang"], kind: "server", draws: [0, 0.99] },
  // matches started at another word: these are game-core checks, not a server match
  { mode: "easy", title: "Easy", words: ["makan", "nasi", "ikan"], suffixes: ["n", "i"], kind: "custom", draws: [0, 0] },
  { mode: "hard", title: "Hard", words: ["jepang", "angpau"], suffixes: ["ang"], kind: "custom", draws: [0] },
];