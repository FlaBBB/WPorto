/**
 * Repeated page furniture, built once per writing render.
 *
 * Order matters:
 *   challenge cards extract their flag line before the generic flag pass;
 *   flags become sealed blocks before headings get anchors;
 *   code blocks become figures before tabs look for them;
 *   figures wrap raw images before any other pass looks at an <img>.
 */

import katex from "katex";

const h = (tagName, properties = {}, children = []) => ({
  type: "element",
  tagName,
  properties,
  children,
});

const t = (value) => ({ type: "text", value: String(value ?? "") });
const raw = (value) => ({ type: "raw", value: String(value) });

const asArray = (value) => (Array.isArray(value) ? value : value ? [value] : []);
const classList = (node) => asArray(node.properties?.className ?? node.properties?.class).map(String);
const hasClass = (node, name) => classList(node).includes(name);
const prop = (node, name) => {
  const properties = node.properties ?? {};
  return properties[name] ?? properties[name.replace(/-([a-z])/g, (_, c) => c.toUpperCase())];
};

const textOf = (ctx, node) => ctx.textContent(node).replace(/\s+/g, " ").trim();

const parseJson = (value, fallback = {}) => {
  if (!value || typeof value !== "string") return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const dash = (value) => (value && String(value).trim() ? String(value).trim() : "—");

const splitList = (value) =>
  String(value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const details = (value) =>
  h("details", { className: ["flag"], "data-flag": value }, [
    h("summary", { className: ["flag-summary"] }, [
      h("span", { className: ["flag-bar"] }, [t("Redacted")]),
      h("span", { className: ["flag-reveal"] }, [t("Reveal")]),
      h("span", { className: ["flag-hide"] }, [t("Hide")]),
    ]),
    h("div", { className: ["flag-value"] }, [
      h(
        "button",
        {
          className: ["flag-copy"],
          type: "button",
          "data-copy": value,
          "aria-label": "Copy flag to clipboard",
          title: "Click to copy",
        },
        [h("code", {}, [t(value)])],
      ),
      h("span", { className: ["flag-copied"], "data-copy-feedback": "", "aria-live": "polite" }),
    ]),
  ]);

const challengePlugin = () => ({
  name: "writing-challenge",
  element: {
    filter: ["aside"],
    visit(node, ctx) {
      if (!hasClass(node, "challenge") || prop(node, "data-card")) return;
      const attrs = parseJson(prop(node, "data-challenge"));
      const children = asArray(node.children);
      let flag = "";
      const brief = [];
      for (const child of children) {
        const text = textOf(ctx, child);
        const match = text.match(/^Flag:\s*(.+)$/i);
        if (match) {
          flag = match[1].trim();
          continue;
        }
        brief.push(child);
      }

      const category = attrs.category || "Challenge";
      const stamp = attrs.result || "";
      const result = dash(attrs.result);
      const points = dash(attrs.points);
      const solves = dash(attrs.solves);

      const rows = [];
      if (attrs.author) rows.push(h("div", {}, [h("dt", {}, [t("Author")]), h("dd", {}, [t(attrs.author)])]));
      if (attrs.solver) rows.push(h("div", {}, [h("dt", {}, [t("Solver")]), h("dd", {}, [t(attrs.solver)])]));
      if (attrs.files) {
        rows.push(
          h("div", {}, [
            h("dt", {}, [t("Files")]),
            h(
              "dd",
              { className: ["challenge-files"] },
              splitList(attrs.files).map((file) => h("code", {}, [t(file)])),
            ),
          ]),
        );
      }
      if (flag) {
        rows.push(
          h("div", {}, [
            h("dt", {}, [t("Flag")]),
            h("dd", { className: ["challenge-flag"] }, [details(flag)]),
          ]),
        );
      }

      const header = h("header", { className: ["challenge-head"] }, [
        h("p", { className: ["challenge-kicker"] }, [
          h("span", { className: ["pip"], "aria-hidden": "true" }),
          h("span", {}, [t("Challenge facts")]),
          h("span", { "aria-hidden": "true" }, [t("·")]),
          h("span", {}, [t(category)]),
        ]),
        stamp ? h("span", { className: ["stamp"] }, [t(stamp)]) : null,
      ].filter(Boolean));

      const stats = h("dl", { className: ["challenge-stats"] }, [
        h("div", {}, [h("dt", {}, [t("Points")]), h("dd", {}, [h("span", { className: ["dash"] }, [t(points)]), h("small", {}, [t("at solve")])])]),
        h("div", {}, [h("dt", {}, [t("Solves")]), h("dd", {}, [h("span", { className: ["dash"] }, [t(solves)]), h("small", {}, [t("event")])])]),
        h("div", {}, [h("dt", {}, [t("Result")]), h("dd", {}, [h("span", { className: ["dash"] }, [t(result)]), h("small", {}, [t("with team")])])]),
      ]);

      const cardId = prop(node, "id");
      const cardNote = prop(node, "data-note");
      const card = h(
        "aside",
        {
          className: ["challenge"],
          "data-card": "true",
          "aria-label": `Challenge facts: ${attrs.name || category}`,
          ...(cardId ? { id: cardId } : {}),
          ...(cardNote ? { "data-note": cardNote } : {}),
        },
        [
          header,
          brief.length ? h("div", { className: ["challenge-brief"] }, brief) : null,
          stats,
          rows.length ? h("dl", { className: ["challenge-rows"] }, rows) : null,
        ].filter(Boolean),
      );

      ctx.replaceNode(node, card);
    },
  },
});

const flagPlugin = () => ({
  name: "writing-flags",
  element: [
    {
      filter: ["h2", "h3", "h4", "p"],
      visit(node, ctx) {
        const text = textOf(ctx, node);
        const match = text.match(/^Flag:\s*(.+)$/i);
        if (!match) return;
        const block = h("div", { className: ["flag-block"], "data-ready": "true" }, [
          h("span", { className: ["flag-label"] }, [t("Flag")]),
          details(match[1].trim()),
        ]);
        ctx.replaceNode(node, block);
      },
    },
    {
      filter: ["div"],
      visit(node, ctx) {
        if (!hasClass(node, "flag-block") || prop(node, "data-ready")) return;
        const text = textOf(ctx, node).replace(/^Flag:\s*/i, "").trim();
        if (!text) return;
        const label = prop(node, "data-label") || "Flag";
        ctx.replaceNode(node, h("div", { className: ["flag-block"], "data-ready": "true" }, [
          h("span", { className: ["flag-label"] }, [t(label)]),
          details(text),
        ]));
      },
    },
    {
      filter: ["span"],
      visit(node, ctx) {
        if (!hasClass(node, "flag-inline") || prop(node, "data-ready")) return;
        const value = textOf(ctx, node);
        if (!value) return;
        ctx.replaceNode(node, h("span", {
          className: ["flag-inline"],
          tabindex: "0",
          role: "button",
          "aria-label": `Reveal flag ${value}`,
          "data-flag": value,
          "data-ready": "true",
        }, [h("span", { className: ["flag-inline-text"] }, [t(value)])]));
      },
    },
  ],
});

const slug = (value) => {
  const base = String(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
  return base || "section";
};

const headingPlugin = () => {
  let seen = new Map();
  return {
    name: "writing-headings",
    before() {
      seen = new Map();
    },
    element: {
      filter: ["h2", "h3", "h4"],
      visit(node, ctx) {
        const text = textOf(ctx, node);
        if (!text) return;
        let id = String(node.properties?.id || slug(text));
        const count = seen.get(id) || 0;
        seen.set(id, count + 1);
        if (count > 0) id = `${id}-${count + 1}`;

        const anchor = h("a", {
          className: ["heading-anchor"],
          href: `#${id}`,
          "data-copy-anchor": `#${id}`,
          "aria-label": `Copy link to section: ${text}`,
        }, [t("#")]);

        const next = {
          ...node,
          properties: { ...node.properties, id },
          children: [...asArray(node.children), anchor],
        };
        ctx.replaceNode(node, next);
      },
    },
  };
};

const parsePins = (rawPins) => {
  if (!rawPins) return [];
  const out = [];
  for (const part of String(rawPins).split(";")) {
    const match = part.match(/^\s*([\d.]+)\s*,\s*([\d.]+)\s*:\s*(.+?)\s*$/);
    if (!match) continue;
    out.push({ x: Number(match[1]), y: Number(match[2]), label: match[3] });
  }
  return out;
};

const figurePlugin = () => {
  let count = 0;

  const build = (attrs, fallbackAlt = "", extra = {}) => {
    const src = attrs.src;
    if (!src) return null;
    const alt = attrs.alt || fallbackAlt || "";
    const caption = attrs.caption || attrs.title || alt;
    const credit = attrs.credit || "";
    const pins = parsePins(attrs.pins);
    const width = Number(attrs.width) || undefined;
    const height = Number(attrs.height) || undefined;
    const wide = attrs.wide === "true" || (width && width > 900);
    const note = attrs.note || attrs.margin || extra.note || "";
    const n = ++count;
    const id = attrs.id || extra.id || `figure-${n}`;

    const image = h("img", {
      src,
      alt,
      ...(width ? { width } : {}),
      ...(height ? { height } : {}),
      ...(width && height ? { style: `aspect-ratio:${width}/${height}` } : {}),
      loading: "lazy",
      decoding: "async",
      "data-figured": "true",
    });

    const pinNodes = pins.map((pin, index) => {
      const pinId = `${id}-pin-${index + 1}`;
      return [
        h("button", {
          className: ["fig-pin"],
          type: "button",
          style: `left:${pin.x}%;top:${pin.y}%`,
          "data-pin": pinId,
          "data-pin-label": pin.label,
          "aria-label": `Pin ${index + 1}: ${pin.label}`,
          "aria-pressed": "false",
          title: `${index + 1}: ${pin.label}`,
        }, [h("span", { className: ["fig-pin-dot"], "aria-hidden": "true" })]),
        h("span", {
          className: ["fig-pin-label"],
          "data-pin-for": pinId,
          style: `left:${pin.x}%;top:${pin.y}%`,
          hidden: true,
        }, [t(pin.label)]),
      ];
    });

    const pinLegend =
      pins.length > 0
        ? h(
            "ol",
            { className: ["fig-pins"], "aria-label": `Figure ${n} callouts` },
            pins.map((pin, index) => {
              const pinId = `${id}-pin-${index + 1}`;
              return h("li", {}, [
                h(
                  "button",
                  {
                    className: ["fig-pin-item"],
                    type: "button",
                    "data-pin-trigger": pinId,
                    "aria-pressed": "false",
                  },
                  [
                    h("span", { className: ["fig-pin-num"] }, [t(String(index + 1).padStart(2, "0"))]),
                    h("span", { className: ["fig-pin-text"] }, [t(pin.label)]),
                  ],
                ),
              ]);
            }),
          )
        : null;

    const frame = h("div", { className: ["figure-frame"] }, [image, ...pinNodes.flat()]);
    const figcaption = h("figcaption", {}, [
      h("span", { className: ["fig-no"] }, [t(`Fig. ${String(n).padStart(2, "0")}`)]),
      h("span", { className: ["fig-cap"] }, [t(caption)]),
      h("span", { className: ["fig-actions"] }, [
        credit ? h("span", { className: ["credit"] }, [t(credit)]) : null,
        h("a", {
          className: ["fig-zoom"],
          href: src,
          target: "_blank",
          rel: "noopener",
          "data-zoom": src,
          "data-zoom-caption": caption,
          "aria-label": `Open figure ${n}: ${caption}`,
        }, [t("Open ↗")]),
      ].filter(Boolean)),
    ]);

    return h("figure", {
      className: ["figure", ...(wide ? ["figure--wide"] : [])],
      id,
      ...(width ? { style: `--figure-w:${width}px` } : {}),
      ...(note ? { "data-note": note } : {}),
      "data-figure": String(n),
      "data-rendered": "true",
    }, [frame, pinLegend, figcaption].filter(Boolean));
  };

  return {
    name: "writing-figures",
    before() {
      count = 0;
    },
    element: [
      {
        filter: ["figure"],
        visit(node, ctx) {
          if (!hasClass(node, "figure") || prop(node, "data-rendered")) return;
          const attrs = parseJson(prop(node, "data-figure"));
          const figure = build(attrs, "", {
            id: prop(node, "id"),
            note: prop(node, "data-note"),
          });
          if (figure) ctx.replaceNode(node, figure);
        },
      },
      {
        filter: ["p"],
        visit(node, ctx) {
          const children = asArray(node.children).filter(
            (child) => !(child.type === "text" && !child.value.trim()),
          );
          if (children.length !== 1) return;
          const image = children[0];
          if (!(image.type === "element" && image.tagName === "img")) return;
          if (prop(image, "data-figured")) return;
          const figure = build(
            {
              src: prop(image, "src"),
              alt: prop(image, "alt"),
              title: prop(image, "title"),
              width: prop(image, "width"),
              height: prop(image, "height"),
            },
            prop(image, "alt"),
          );
          if (figure) ctx.replaceNode(node, figure);
        },
      },
      {
        filter: ["img"],
        visit(node, ctx) {
          if (prop(node, "data-figured")) return;
          const parent = ctx.parent(node);
          if (parent?.type === "element" && (parent.tagName === "p" || parent.tagName === "a" || parent.tagName === "picture" || hasClass(parent, "figure"))) return;
          const figure = build(
            {
              src: prop(node, "src"),
              alt: prop(node, "alt"),
              title: prop(node, "title"),
              width: prop(node, "width"),
              height: prop(node, "height"),
            },
            prop(node, "alt"),
          );
          if (figure) ctx.replaceNode(node, figure);
        },
      },
    ],
  };
};

const tabsPlugin = () => {
  let sequence = 0;
  return {
    name: "writing-tabs",
    before() {
      sequence = 0;
    },
    element: {
      filter: ["div"],
      visit(node, ctx) {
        if (!hasClass(node, "tabs") || prop(node, "data-tabs")) return;
        const panels = asArray(node.children).filter(
          (child) => child.type === "element" && hasClass(child, "codeblock"),
        );
        if (panels.length < 2) return;
        const group = ++sequence;
        const bar = h("div", { className: ["tabs-bar"], role: "tablist" });
        const body = h("div", { className: ["tabs-panels"] });
        panels.forEach((panel, index) => {
          const tabId = `tab-${group}-${index + 1}`;
          const panelId = `panel-${group}-${index + 1}`;
          const label = prop(panel, "data-title") || prop(panel, "data-lang") || `Tab ${index + 1}`;
          bar.children.push(
            h("button", {
              className: ["tab-button"],
              type: "button",
              role: "tab",
              id: tabId,
              "aria-controls": panelId,
              "aria-selected": index === 0 ? "true" : "false",
              tabindex: index === 0 ? "0" : "-1",
              "data-tab": tabId,
            }, [t(label)]),
          );
          body.children.push(
            h("div", {
              className: ["tab-panel"],
              role: "tabpanel",
              id: panelId,
              "aria-labelledby": tabId,
              hidden: index !== 0,
            }, [panel]),
          );
        });
        ctx.replaceNode(node, h("div", {
          className: ["tabs"],
          "data-tabs": "true",
          "data-label": prop(node, "data-label") || "Files",
        }, [bar, body]));
      },
    },
  };
};

const mathPlugin = () => ({
  name: "writing-math",
  element: [
    {
      filter: ["span"],
      visit(node, ctx) {
        if (!hasClass(node, "math-inline")) return;
        const source = textOf(ctx, node);
        if (!source) return;
        const html = katex.renderToString(source, {
          displayMode: false,
          throwOnError: false,
          strict: "ignore",
          trust: false,
          output: "htmlAndMathml",
        });
        ctx.replaceNode(node, h("span", { className: ["math-inline"] }, [raw(html)]));
      },
    },
    {
      filter: ["div"],
      visit(node, ctx) {
        if (!hasClass(node, "math-block")) return;
        const source = textOf(ctx, node);
        if (!source) return;
        const html = katex.renderToString(source, {
          displayMode: true,
          throwOnError: false,
          strict: "ignore",
          trust: false,
          output: "htmlAndMathml",
        });
        ctx.replaceNode(node, h("div", { className: ["math-block"] }, [raw(html)]));
      },
    },
  ],
});

const dataTablePlugin = () => ({
  name: "writing-data-table",
  element: {
    filter: ["figure"],
    visit(node, ctx) {
      if (!hasClass(node, "data-table") || prop(node, "data-table-ready")) return;
      const children = asArray(node.children);
      if (children.some((child) => child.type === "element" && hasClass(child, "data-table-scroll"))) return;
      const wrapped = children.map((child) =>
        child.type === "element" && child.tagName === "table"
          ? h("div", { className: ["data-table-scroll"] }, [child])
          : child,
      );
      ctx.replaceNode(node, {
        ...node,
        properties: { ...node.properties, "data-table-ready": "true" },
        children: wrapped,
      });
    },
  },
});

let snState = {
  noteSeq: 0,
  refSeq: 0,
  notesByKey: new Map(),
  notesByFor: new Map(),
  anchorIds: new Map(),
};

const sidenoteCollectPlugin = () => ({
  name: "writing-sidenotes-collect",
  before() {
    snState = {
      noteSeq: 0,
      refSeq: 0,
      notesByKey: new Map(),
      notesByFor: new Map(),
      anchorIds: new Map(),
    };
  },
  element: {
    filter: ["aside", "figure", "div", "details", "span"],
    visit(node, ctx) {
      if (node.tagName === "aside" && hasClass(node, "sidenote")) {
        const n = ++snState.noteSeq;
        const labelText = prop(node, "data-label") || "Margin note";
        let key = prop(node, "data-sn-id") || slug(labelText);
        if (snState.notesByKey.has(key)) key = `${key}-${n}`;
        const domId = `sn-${n}`;
        const targetFor = prop(node, "data-sn-for") || "";
        const entry = { num: n, key, domId, label: labelText, targetFor };
        snState.notesByKey.set(key, entry);
        if (targetFor) snState.notesByFor.set(targetFor, entry);
        ctx.replaceNode(node, {
          ...node,
          properties: {
            ...node.properties,
            id: domId,
            "data-sn-key": key,
            "data-sn-num": String(n),
          },
        });
        return;
      }

      if (node.tagName === "span" && hasClass(node, "sidenote-ref")) {
        const key = String(prop(node, "data-ref") || textOf(ctx, node)).trim();
        if (!key) return;
        const anchorId = prop(node, "id") || `sn-src-${++snState.refSeq}`;
        if (!snState.anchorIds.has(key)) snState.anchorIds.set(key, anchorId);
        ctx.replaceNode(node, {
          ...node,
          properties: {
            ...node.properties,
            id: anchorId,
            "data-sn-key-raw": key,
          },
        });
        return;
      }

      const noteKey = String(prop(node, "data-note") || "").trim();
      if (noteKey) {
        const existingId = prop(node, "id");
        const anchorId = existingId || `sn-src-${++snState.refSeq}`;
        if (!snState.anchorIds.has(noteKey)) snState.anchorIds.set(noteKey, anchorId);
        if (!existingId) {
          ctx.replaceNode(node, {
            ...node,
            properties: { ...node.properties, id: anchorId },
          });
        }
      }
    },
  },
});

const chipFor = (entry) =>
  h(
    "a",
    {
      className: ["sidenote-chip"],
      href: `#${entry.domId}`,
      "data-sn-ref": entry.key,
      "data-sn-num": String(entry.num),
      "aria-label": `Margin note ${entry.num}: ${entry.label}`,
    },
    [t(`Note ${entry.num}`)],
  );

const appendIntoChild = (children, matchClass, transform) =>
  asArray(children).map((child) =>
    child?.type === "element" && hasClass(child, matchClass) ? transform(child) : child,
  );

const sidenoteWirePlugin = () => ({
  name: "writing-sidenotes-wire",
  element: {
    filter: ["aside", "figure", "div", "details", "span"],
    visit(node, ctx) {
      if (node.tagName === "span" && hasClass(node, "sidenote-ref")) {
        const key = String(prop(node, "data-sn-key-raw") || prop(node, "data-ref") || textOf(ctx, node)).trim();
        const entry = snState.notesByKey.get(key);
        if (!entry) return;
        ctx.replaceNode(
          node,
          h(
            "a",
            {
              className: ["sidenote-ref"],
              href: `#${entry.domId}`,
              id: prop(node, "id"),
              "data-sn-ref": entry.key,
              "data-sn-num": String(entry.num),
              "aria-label": `Margin note ${entry.num}: ${entry.label}`,
            },
            [t(String(entry.num))],
          ),
        );
        return;
      }

      if (node.tagName === "aside" && hasClass(node, "sidenote")) {
        if (prop(node, "data-has-head")) return;
        const key = prop(node, "data-sn-key");
        const entry = snState.notesByKey.get(key);
        if (!entry) return;
        const backId = entry.targetFor || snState.anchorIds.get(entry.key) || "";
        const badge = backId
          ? h(
              "a",
              {
                className: ["sidenote-badge"],
                href: `#${backId}`,
                "data-sn-back": entry.key,
                "aria-label": `Back to reference for note ${entry.num}`,
                title: `Jump to reference ${entry.num}`,
              },
              [t(String(entry.num))],
            )
          : h("span", { className: ["sidenote-badge"] }, [t(String(entry.num))]);
        const head = h("header", { className: ["sidenote-head"] }, [
          badge,
          h("span", { className: ["sidenote-title"] }, [t(entry.label)]),
        ]);
        ctx.replaceNode(node, {
          ...node,
          properties: { ...node.properties, "data-has-head": "true" },
          children: [head, ...asArray(node.children)],
        });
        return;
      }

      const noteKey = String(prop(node, "data-note") || "").trim();
      const elId = String(prop(node, "id") || "").trim();
      const entry = (noteKey && snState.notesByKey.get(noteKey)) || (elId && snState.notesByFor.get(elId));
      if (!entry || prop(node, "data-sn-target")) return;

      const chip = chipFor(entry);
      let nextChildren = [...asArray(node.children)];
      let nextProps = {
        ...node.properties,
        "data-sn-target": entry.key,
        "data-sn-num": String(entry.num),
      };

      if (hasClass(node, "codeblock")) {
        nextChildren = appendIntoChild(nextChildren, "cb-head", (head) => ({
          ...head,
          children: appendIntoChild(head.children, "cb-left", (left) => ({
            ...left,
            children: [...asArray(left.children), chip],
          })),
        }));
      } else if (hasClass(node, "figure")) {
        nextChildren = nextChildren.map((child) =>
          child?.type === "element" && child.tagName === "figcaption"
            ? {
                ...child,
                children: appendIntoChild(child.children, "fig-actions", (actions) => ({
                  ...actions,
                  children: [chip, ...asArray(actions.children)],
                })),
              }
            : child,
        );
      } else if (hasClass(node, "data-table")) {
        const tableLabel = prop(node, "data-label") || "Data";
        nextChildren = [
          h("div", { className: ["data-table-head"] }, [
            h("span", {}, [t(tableLabel)]),
            chip,
          ]),
          ...nextChildren,
        ];
        nextProps["data-has-head"] = "true";
      } else if (hasClass(node, "challenge")) {
        nextChildren = appendIntoChild(nextChildren, "challenge-head", (head) => ({
          ...head,
          children: appendIntoChild(head.children, "challenge-kicker", (kicker) => ({
            ...kicker,
            children: [...asArray(kicker.children), chip],
          })),
        }));
      } else if (hasClass(node, "tabs")) {
        nextChildren = appendIntoChild(nextChildren, "tabs-bar", (bar) => ({
          ...bar,
          children: [...asArray(bar.children), chip],
        }));
      } else if (hasClass(node, "callout") || hasClass(node, "theorem") || hasClass(node, "proof")) {
        const blockLabel = prop(node, "data-label") || "";
        nextChildren = [
          h("div", { className: ["block-note-head"] }, [
            h("span", { className: ["block-note-label"] }, [t(blockLabel)]),
            chip,
          ]),
          ...nextChildren,
        ];
        nextProps["data-has-head"] = "true";
      } else if (node.tagName === "details" && (hasClass(node, "spoiler") || hasClass(node, "hint"))) {
        nextChildren = nextChildren.map((child) =>
          child?.type === "element" && child.tagName === "summary"
            ? { ...child, children: [...asArray(child.children), chip] }
            : child,
        );
      }

      ctx.replaceNode(node, {
        ...node,
        properties: nextProps,
        children: nextChildren,
      });
    },
  },
});

export const writingComponents = [
  challengePlugin(),
  flagPlugin(),
  headingPlugin(),
  figurePlugin(),
  tabsPlugin(),
  dataTablePlugin(),
  sidenoteCollectPlugin(),
  sidenoteWirePlugin(),
  mathPlugin(),
];
