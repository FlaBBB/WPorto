/**
 * The code listing theme.
 *
 * The site has one light room: paper, ink, cobalt and acid. Syntax colours are
 * chosen from that room, not from a dark editor theme. Comments sit at 45% ink
 * so they can be read without disappearing; strings carry the red accent;
 * keywords and types carry cobalt. Nothing here introduces a new palette.
 *
 * Shiki needs a TextMate theme, not CSS variables, so the values are repeated.
 * They match `src/styles/x2c.css` exactly.
 */
export const paperInkTheme = {
  name: "paper-ink",
  type: "light",
  colors: {
    "editor.background": "#f7f6f1",
    "editor.foreground": "#121110",
    "editorLineNumber.foreground": "#97938b",
    "editorLineNumber.activeForeground": "#153aff",
    "editor.selectionBackground": "#e3ff13",
    "editor.inactiveSelectionBackground": "#e3ff1366",
  },
  semanticHighlighting: true,
  tokenColors: [
    {
      scope: ["comment", "punctuation.definition.comment", "string.comment"],
      settings: { foreground: "#6f6b63" },
    },
    {
      scope: [
        "keyword",
        "keyword.control",
        "keyword.operator.new",
        "storage",
        "storage.type",
        "storage.modifier",
        "keyword.other",
      ],
      settings: { foreground: "#153aff" },
    },
    {
      scope: [
        "string",
        "string.quoted",
        "string.template",
        "constant.other.symbol",
        "markup.inline.raw",
        "meta.embedded.expression",
      ],
      settings: { foreground: "#b52c16" },
    },
    {
      scope: [
        "constant.numeric",
        "constant.language",
        "constant.character",
        "constant.other.color",
        "support.constant",
      ],
      settings: { foreground: "#8a3d12" },
    },
    {
      scope: [
        "entity.name.function",
        "support.function",
        "meta.function-call",
        "variable.function",
        "entity.name.method",
      ],
      settings: { foreground: "#153aff" },
    },
    {
      scope: [
        "entity.name.type",
        "entity.name.class",
        "support.type",
        "support.class",
        "storage.type.class",
        "storage.type.enum",
        "storage.type.struct",
      ],
      settings: { foreground: "#153aff" },
    },
    {
      scope: [
        "variable",
        "variable.parameter",
        "variable.other",
        "identifier",
        "meta.object-literal.key",
        "support.variable",
      ],
      settings: { foreground: "#121110" },
    },
    {
      scope: [
        "punctuation",
        "meta.brace",
        "keyword.operator",
        "punctuation.definition",
        "punctuation.separator",
        "punctuation.terminator",
      ],
      settings: { foreground: "#5c5852" },
    },
    {
      scope: [
        "entity.name.tag",
        "entity.other.attribute-name",
        "support.type.property-name",
        "meta.tag",
      ],
      settings: { foreground: "#153aff" },
    },
    {
      scope: ["invalid", "invalid.illegal"],
      settings: { foreground: "#b52c16", fontStyle: "underline" },
    },
    {
      scope: ["markup.heading", "markup.bold"],
      settings: { foreground: "#121110", fontStyle: "bold" },
    },
    {
      scope: ["markup.italic"],
      settings: { foreground: "#121110", fontStyle: "italic" },
    },
  ],
};
