/**
 * Build-time syntax highlighting for writing fences.
 *
 * Astro's Sätteri pipeline drops the fence info string before its highlight
 * step, so `title=`, `{9}` and `annotations=` cannot survive there. The mdast
 * pass still has them. Highlight here, return the Shiki HTML, and let the HAST
 * pass build the listing around it.
 *
 * The highlighter is created once per build; the language is mapped only for
 * the grammar, while the original tag stays on the node for labels and for
 * deciding whether the frame is a terminal.
 */
import { createHighlighter } from "shiki";
import { paperInkTheme } from "./theme.mjs";
import { codeMetaTransformer } from "./shiki-transformer.mjs";

const SUPPORTED = [
  "c",
  "cpp",
  "python",
  "javascript",
  "typescript",
  "solidity",
  "bash",
  "shell",
  "json",
  "yaml",
  "html",
  "css",
  "sql",
  "text",
];

const ALIASES = {
  py: "python",
  js: "javascript",
  ts: "typescript",
  sol: "solidity",
  sh: "bash",
  zsh: "bash",
  console: "bash",
  ansi: "bash",
  terminal: "bash",
  plaintext: "text",
};

let highlighterPromise;

const getHighlighter = () => {
  highlighterPromise ??= createHighlighter({
    themes: [paperInkTheme],
    langs: SUPPORTED,
  });
  return highlighterPromise;
};

export const highlightCode = async (code, lang, meta = "") => {
  const original = String(lang || "text").toLowerCase();
  const grammar = ALIASES[original] || original;
  const highlighter = await getHighlighter();
  const loaded = highlighter.getLoadedLanguages();
  const actual = loaded.includes(grammar) ? grammar : "text";

  return highlighter.codeToHtml(code, {
    lang: actual,
    theme: paperInkTheme,
    meta: { __raw: meta || "", __lang: original },
    transformers: [codeMetaTransformer],
  });
};
