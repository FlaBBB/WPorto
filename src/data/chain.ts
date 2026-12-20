/* GENERATED from ../verify/wordychain-tests/chain.ts by scripts/sync-2c-chain.mjs — edit there, not here. */
/**
 * The chain as the page prints it, DERIVED from the fixture — the same function
 * the Work page imports, so the rendered DOM and the DOM test cannot use two
 * different readings of the same numbers.
 *
 * Per word, the marks are:
 *   in   — the letters that arrive from the previous word (start of this word)
 *   mid  — the letters in between, printed once
 *   out  — the letters this word hands on (end of this word; empty on the last)
 * and `out(n)` and `in(n+1)` are the same letters, by construction.
 *
 * For a server-started chain the build-level test recomputes the marks from the
 * real game (the chooser at each recorded draw), and never from this file.
 */
/* The shapes the generated example file also declares (kept in step with it by
   this script's caller: types only, no runtime coupling). */
export type Mode = "easy" | "medium" | "hard";
export type ChainExample = {
  mode: Mode;
  title: string;
  words: string[];
  suffixes: string[];
  draws?: number[];
  kind: "server" | "custom";
};

export type Piece = {
  word: string;
  /** letters arriving from the previous word */
  inLetters: string;
  /** letters between the incoming and outgoing marks */
  middle: string;
  /** letters handed to the next word */
  outLetters: string;
};

export function deriveChain(shape: { words: string[]; suffixes: string[] }): Piece[] {
  const { words, suffixes } = shape;
  return words.map((word, i) => {
    const handedOn = suffixes[i] ?? "";
    const handedIn = i > 0 ? (suffixes[i - 1] ?? "") : "";
    const middle = word.slice(handedIn.length, word.length - handedOn.length);
    if (handedIn + middle + handedOn !== word) {
      throw new Error(`chain: "${word}" is not ${JSON.stringify(handedIn)} + ${JSON.stringify(middle)} + ${JSON.stringify(handedOn)}`);
    }
    return { word, inLetters: handedIn, middle, outLetters: handedOn };
  });
}

/** The cells the page renders: one mark in, one mark out, and the middle. */
export function chainCells(example: ChainExample) {
  return deriveChain(example).map((piece, i) => ({
    ...piece,
    /** the join this word's outgoing letters belong to (null on the last word) */
    joinOut: piece.outLetters ? i : null,
    /** the join this word's incoming letters belong to (null on the first word) */
    joinIn: piece.inLetters ? i - 1 : null,
  }));
}

/** The expected DOM per word, for the test: [[out0], [in1, out1], [in2]] (empty marks omitted). */
export function expectedMarks(example: ChainExample): string[][] {
  return chainCells(example).map((c) => [...(c.joinIn === null ? [] : [c.inLetters]), ...(c.joinOut === null ? [] : [c.outLetters])]);
}

/** Colour per piece: one style per distinct piece, two styles in play. */
export function expectedStyles(example: ChainExample): Record<string, string> {
  const cells = chainCells(example);
  const pieces = [...new Set(cells.flatMap((c) => [c.inLetters, c.outLetters]).filter(Boolean))];
  return Object.fromEntries(pieces.map((p, i) => [p, i % 2 === 0 ? "cobalt" : "ink"]));
}

/**
 * The paragraph under the chain, filled from the chain data — shared by the page
 * and by the tests, so the words and letters in it cannot drift from the chain.
 *
 * The template uses `{first}`/`{second}` for the letters and `{0}`/`{1}` for the
 * first and second word. The returned parts alternate text and em: the caller
 * prints the words as emphasis, and the join produces the SAME string the
 * template describes, with no space added around any emphasised word.
 */
export function chainSentences(example: ChainExample, template: { caption: string }) {
  const first = example.suffixes[0] ?? "";
  const second = example.suffixes[1] ?? "";
  const [w0, w1] = example.words;
  const values = { first, second, "0": w0 ?? "", "1": w1 ?? "" } as Record<string, string>;
  const filled = template.caption.replace(/\{(first|second|0|1)\}/g, (_, key: string) => values[key] ?? "");
  const parts: { text: string; em: boolean }[] = [];
  const re = /\{(first|second|0|1)\}/g;
  let last = 0;
  for (const m of template.caption.matchAll(re)) {
    const index = m.index ?? 0;
    if (index > last) parts.push({ text: template.caption.slice(last, index), em: false });
    parts.push({ text: values[m[1] as string] ?? "", em: true });
    last = index + m[0].length;
  }
  if (last < template.caption.length) parts.push({ text: template.caption.slice(last), em: false });
  // the parts, joined without any separator, are the sentence itself
  if (parts.map((p) => p.text).join("") !== filled) throw new Error("chainSentences: the parts do not rebuild the sentence");
  return { parts, text: filled };
};
