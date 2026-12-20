/**
 * Turn Astro/Shiki's <pre> into the writing listing.
 *
 * Fence metadata is read from `data-code-meta` (stamped by the Shiki
 * transformer). The supported shape is intentionally small:
 *
 *   python title="solve.py" {22} ins={23-24} collapse={1-8}
 *   annotations={22:"the candidate check; one known block is enough"}
 *
 * Line numbers come from each line's original `data-line-number`, so collapsing
 * the top of a listing does not renumber it. The copy action clones the <code>,
 * removes notes, and copies the source; rendered line numbers never enter the
 * clipboard. `data-line` belongs to the page entrance, so a code line must not
 * claim it or the whole listing joins the heading stagger.
 */

const LANG_LABELS = {
  cpp: "C++",
  c: "C",
  h: "C",
  python: "Python",
  py: "Python",
  javascript: "JavaScript",
  js: "JavaScript",
  typescript: "TypeScript",
  ts: "TypeScript",
  solidity: "Solidity",
  sol: "Solidity",
  bash: "Shell",
  sh: "Shell",
  shell: "Shell",
  zsh: "Shell",
  console: "TTY",
  ansi: "TTY",
  terminal: "TTY",
  text: "Text",
  plaintext: "Text",
  yaml: "YAML",
  json: "JSON",
  html: "HTML",
  css: "CSS",
  sql: "SQL",
};

const TERMINALS = new Set(["ansi", "console", "terminal"]);

const h = (tagName, properties = {}, children = []) => ({
  type: "element",
  tagName,
  properties,
  children,
});

const t = (value) => ({ type: "text", value: String(value ?? "") });

const asArray = (value) => (Array.isArray(value) ? value : value ? [value] : []);

const classList = (node) => asArray(node.properties?.className ?? node.properties?.class).map(String);

const hasClass = (node, name) => classList(node).includes(name);

const skipSpace = (text, i) => {
  while (i < text.length && /[\s,]/.test(text[i])) i += 1;
  return i;
};

const readBalanced = (text, start) => {
  const open = text[start];
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  let quote = "";
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      if (ch === "\\" && i + 1 < text.length) {
        i += 1;
        continue;
      }
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return { value: text.slice(start + 1, i), end: i + 1 };
    }
  }
  return { value: text.slice(start + 1), end: text.length };
};

const readValue = (text, i) => {
  if (text[i] === '"' || text[i] === "'") {
    const quote = text[i];
    let value = "";
    for (i += 1; i < text.length; i += 1) {
      if (text[i] === "\\" && i + 1 < text.length) {
        value += text[i + 1];
        i += 1;
        continue;
      }
      if (text[i] === quote) return { value, end: i + 1 };
      value += text[i];
    }
    return { value, end: i };
  }
  if (text[i] === "{" || text[i] === "[") {
    const balanced = readBalanced(text, i);
    return { value: balanced.value, end: balanced.end };
  }
  const start = i;
  while (i < text.length && !/[\s,]/.test(text[i])) i += 1;
  return { value: text.slice(start, i), end: i };
};

/**
 * Parse the small key=value / {ranges} grammar used by fences.
 * Values may be quoted, braced, or bare. A bare brace group means line marks.
 */
const parseMeta = (raw = "") => {
  const result = {
    marks: [],
    ins: [],
    del: [],
    collapse: [],
    annotations: new Map(),
    attrs: {},
  };
  let i = 0;
  while (i < raw.length) {
    i = skipSpace(raw, i);
    if (i >= raw.length) break;
    if (raw[i] === "{") {
      const range = readBalanced(raw, i);
      result.marks.push(...parseRanges(range.value));
      i = range.end;
      continue;
    }
    const keyStart = i;
    while (i < raw.length && !/[\s,=]/.test(raw[i])) i += 1;
    const key = raw.slice(keyStart, i);
    if (!key) {
      i += 1;
      continue;
    }
    i = skipSpace(raw, i);
    if (raw[i] !== "=") {
      result.attrs[key] = true;
      continue;
    }
    i += 1;
    i = skipSpace(raw, i);
    const value = readValue(raw, i);
    result.attrs[key] = value.value;
    i = value.end;
  }

  result.marks = [...new Set(result.marks)];
  result.ins = parseRanges(result.attrs.ins ?? "");
  result.del = parseRanges(result.attrs.del ?? "");
  result.collapse = parseRanges(result.attrs.collapse ?? "");
  if (result.attrs.mark) result.marks.push(...parseRanges(result.attrs.mark));
  result.marks = [...new Set(result.marks)];
  result.annotations = parseAnnotations(result.attrs.annotations ?? result.attrs.notes ?? "");
  return result;
};

const parseRanges = (raw) => {
  const out = [];
  for (const part of String(raw).split(",")) {
    const token = part.trim();
    if (!token) continue;
    const match = token.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) continue;
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    for (let n = Math.min(start, end); n <= Math.max(start, end); n += 1) {
      if (n > 0) out.push(n);
    }
  }
  return out;
};

const parseAnnotations = (raw) => {
  const out = new Map();
  const source = String(raw).trim();
  if (!source) return out;
  // Split at top-level commas only; annotation text can contain commas.
  const pieces = [];
  let current = "";
  let quote = "";
  let depth = 0;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      current += ch;
      if (ch === "\\" && i + 1 < source.length) {
        current += source[i + 1];
        i += 1;
        continue;
      }
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === "{") depth += 1;
    if (ch === "}") depth -= 1;
    if (ch === "," && depth === 0) {
      pieces.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  pieces.push(current);

  for (const piece of pieces) {
    const match = piece.match(/^\s*(\d+)\s*[:=]\s*([\s\S]+)$/);
    if (!match) continue;
    let text = match[2].trim();
    if ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith("'") && text.endsWith("'"))) {
      text = text.slice(1, -1).replace(/\\(["'])/g, "$1");
    }
    out.set(Number(match[1]), text);
  }
  return out;
};

const inline = (text) => {
  const out = [];
  const parts = String(text).split(/(`[^`]+`)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      out.push(h("code", {}, [t(part.slice(1, -1))]));
    } else {
      out.push(t(part));
    }
  }
  return out;
};

const languageLabel = (lang) => LANG_LABELS[lang] || (lang ? lang.toUpperCase() : "TEXT");

const codePlugin = () => {
  let sequence = 0;

  return {
    name: "writing-code",
    before() {
      sequence = 0;
    },
    element: {
      filter: ["pre"],
      visit(pre, ctx) {
        if (hasClass(pre, "codeblock") || hasClass(pre, "math")) return;
        const code = asArray(pre.children).find(
          (child) => child.type === "element" && child.tagName === "code",
        );
        if (!code) return;

        const rawLang =
          pre.properties?.["data-writing-lang"] ||
          pre.properties?.dataWritingLang ||
          pre.properties?.["data-code-language"] ||
          pre.properties?.dataCodeLanguage ||
          pre.properties?.["data-language"] ||
          "";
        const lang = String(rawLang || "plaintext").toLowerCase();
        if (lang === "math") return;

        const meta = parseMeta(
          pre.properties?.["data-code-meta"] || pre.properties?.dataCodeMeta || "",
        );
        const terminal = TERMINALS.has(lang) || Boolean(meta.attrs.terminal);
        const wrap = Boolean(meta.attrs.wrap);
        const title = String(meta.attrs.title || meta.attrs.file || "").trim();
        const caption = String(meta.attrs.caption || "").trim();
        const note = String(meta.attrs.note || meta.attrs.margin || "").trim();
        const customId = String(meta.attrs.id || "").trim();
        const label = languageLabel(lang);
        const id = `listing-${++sequence}`;
        const bodyId = `${id}-body`;

        const flagValue = (value) => String(value ?? "").trim().toLowerCase();
        const closedRequested =
          meta.attrs.minimized === true ||
          meta.attrs.folded === true ||
          meta.attrs.closed === true ||
          meta.attrs.collapsed === true ||
          flagValue(meta.attrs.minimized) === "true" ||
          flagValue(meta.attrs.folded) === "true" ||
          flagValue(meta.attrs.default) === "closed" ||
          flagValue(meta.attrs.open) === "false";
        const openRequested =
          meta.attrs.open === true ||
          flagValue(meta.attrs.open) === "true" ||
          flagValue(meta.attrs.default) === "open" ||
          flagValue(meta.attrs.minimized) === "false" ||
          flagValue(meta.attrs.folded) === "false";
        const defaultMinimized = closedRequested && !openRequested;

        const marked = new Set(meta.marks);
        const inserted = new Set(meta.ins);
        const deleted = new Set(meta.del);
        const collapsed = new Set(meta.collapse);

        const lines = [];
        let lineNo = 0;
        for (const child of asArray(code.children)) {
          if (!(child.type === "element" && hasClass(child, "line"))) {
            lines.push(child);
            continue;
          }
          lineNo += 1;
          const classes = new Set(classList(child));
          const properties = {
            ...child.properties,
            "data-line-number": String(lineNo),
          };
          delete properties.class;
          delete properties.className;
          if (marked.has(lineNo)) classes.add("is-marked");
          if (meta.annotations.has(lineNo)) {
            classes.add("has-note");
            properties["data-annotated"] = "true";
          }
          if (inserted.has(lineNo)) {
            properties["data-diff"] = "ins";
          } else if (deleted.has(lineNo)) {
            properties["data-diff"] = "del";
          }
          if (collapsed.has(lineNo)) {
            properties.hidden = true;
            properties["data-collapsed"] = "true";
          }
          properties.className = [...classes];

          lines.push({ ...child, properties, children: [...asArray(child.children)] });
          if (meta.annotations.has(lineNo)) {
            lines.push(
              h(
                "span",
                {
                  className: ["cb-note"],
                  "data-for-line": String(lineNo),
                  role: "note",
                  ...(collapsed.has(lineNo) ? { hidden: true, "data-collapsed": "true" } : {}),
                },
                [
                  h("span", { className: ["cb-note-inner"] }, [
                    h("span", { className: ["cb-note-gutter"], "aria-hidden": "true" }, [t("↳")]),
                    h("span", { className: ["cb-note-body"] }, [
                      h("span", { className: ["cb-note-label"] }, [t(`Line ${lineNo}`)]),
                      h("span", { className: ["cb-note-text"] }, inline(meta.annotations.get(lineNo))),
                    ]),
                  ]),
                ],
              ),
            );
          }
        }

        const digits = String(Math.max(1, lineNo)).length;
        const nextCode = h(
          "code",
          {
            id,
            "data-line-numbers": terminal || meta.attrs.lineNumbers === "false" ? "false" : "true",
            style: `--ln: ${digits};`,
          },
          lines,
        );

        const nextPre = h(
          "pre",
          {
            className: ["cb-pre"],
            tabindex: "0",
            ...(wrap ? { "data-wrap": "true" } : {}),
            ...(terminal ? { "data-terminal": "true" } : {}),
          },
          [nextCode],
        );

        const hiddenCount = lines.filter((line) => line.properties?.hidden).length;
        const collapseButton =
          hiddenCount > 0
            ? h(
                "button",
                {
                  className: ["cb-collapse"],
                  type: "button",
                  "data-collapse": id,
                  "data-count": String(hiddenCount),
                  "aria-expanded": "false",
                },
                [t(`Show ${hiddenCount} hidden ${hiddenCount === 1 ? "line" : "lines"}`)],
              )
            : null;

        const bodyChildren = [];
        const firstHidden = meta.collapse.length ? Math.min(...meta.collapse) : Infinity;
        if (collapseButton && firstHidden <= 3) bodyChildren.push(collapseButton);
        bodyChildren.push(nextPre);
        if (collapseButton && firstHidden > 3) bodyChildren.push(collapseButton);

        const toggleButton = h(
          "button",
          {
            className: ["cb-toggle"],
            type: "button",
            "data-code-toggle": id,
            "data-lines": String(lineNo),
            "aria-controls": bodyId,
            "aria-expanded": defaultMinimized ? "false" : "true",
          },
          [t(defaultMinimized ? `Expand (${lineNo}L)` : "Minimize")],
        );

        const figure = h(
          "figure",
          {
            className: ["codeblock", ...(terminal ? ["codeblock--terminal"] : [])],
            "data-lang": lang,
            "data-title": title || label,
            "data-minimizable": "true",
            "data-minimized": defaultMinimized ? "true" : "false",
            ...(customId ? { id: customId } : {}),
            ...(note ? { "data-note": note } : {}),
            ...(terminal ? { "data-terminal": "true" } : {}),
          },
          [
            h("div", { className: ["cb-head"] }, [
              h("span", { className: ["cb-left"] }, [
                h("span", { className: ["cb-file"] }, [t(title || label)]),
                h("span", { className: ["cb-lang"] }, [t(title ? label : "Listing")]),
              ]),
              h("span", { className: ["cb-actions"] }, [
                toggleButton,
                h("button", { className: ["cb-copy"], type: "button", "data-copy-from": id }, [t("Copy")]),
              ]),
            ]),
            h("div", { className: ["cb-body"], id: bodyId }, bodyChildren),
            caption ? h("figcaption", { className: ["cb-caption"] }, [t(caption)]) : null,
          ].filter(Boolean),
        );

        ctx.replaceNode(pre, figure);
      },
    },
  };
};

export const writingCode = [codePlugin()];
