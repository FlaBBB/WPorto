/**
 * Markdown directives → elements.
 *
 * The writing format is deliberately small: prose stays prose, and the repeated
 * page furniture is a directive. Everything else is a fenced code block or a
 * normal image/table.
 *
 *   :::challenge{...}   a fact card at the top of one solve
 *   :::note{title=...}  a callout (also gotcha, warning, tip)
 *   :::spoiler{title=..} a folded panel; :::hint is the same shape
 *   :::figure{...}      a numbered plate (images without it are wrapped too)
 *   :::figrow{cols=2}   a row of numbered plates
 *   :::flag             a sealed flag with copy
 *   :::margin{...}      a margin note (P2)
 *   :::theorem{...}     a display theorem with a QED mark
 *   :::math             display math; :math[...] is inline
 *   :::tabs             a tab strip over the code blocks inside it
 *   :::data{...}        a titled data table
 *
 * A container directive keeps its children. The later HAST passes build the
 * repeated chrome (headers, flags, buttons) and leave the prose alone.
 */

import { highlightCode } from "./highlight.mjs";

const code = {
  name: "writing-highlight",
  async code(node) {
    const lang = node.lang || "text";
    if (lang === "math") return;
    const html = await highlightCode(node.value, lang, node.meta || "");
    return { raw: html };
  },
};

const TITLES = {
  note: "Note",
  gotcha: "Gotcha",
  warning: "Warning",
  tip: "Tip",
};

const attr = (node, key, fallback = "") => {
  const value = node.attributes?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
};

const label = (node, fallback) => attr(node, "title") || attr(node, "label") || fallback;

const noteProps = (node) => {
  const note = attr(node, "note") || attr(node, "margin");
  const id = attr(node, "id");
  return {
    ...(note ? { "data-note": note } : {}),
    ...(id ? { id } : {}),
  };
};

const setElement = (ctx, node, tagName, className, properties = {}) => {
  ctx.setProperty(node, "data", {
    hName: tagName,
    hProperties: {
      ...properties,
      ...(className ? { className } : {}),
    },
  });
};

const summary = (text) => ({
  type: "paragraph",
  data: {
    hName: "summary",
    hProperties: { className: ["fold-title"] },
  },
  children: [{ type: "text", value: text }],
});

const container = {
  name: "writing-container-directives",
  containerDirective(node, ctx) {
    const name = node.name;

    if (name in TITLES) {
      setElement(ctx, node, "div", ["callout", `callout--${name}`], {
        "data-label": label(node, TITLES[name]),
        ...noteProps(node),
      });
      return;
    }

    switch (name) {
      case "challenge":
        setElement(ctx, node, "aside", ["challenge"], {
          "data-challenge": JSON.stringify(node.attributes ?? {}),
          ...noteProps(node),
        });
        return;
      case "spoiler":
        ctx.prependChild(node, summary(label(node, "Spoiler")));
        setElement(ctx, node, "details", ["spoiler"], {
          "data-label": label(node, "Spoiler"),
          ...noteProps(node),
        });
        return;
      case "hint":
        ctx.prependChild(node, summary(label(node, "Hint")));
        setElement(ctx, node, "details", ["hint"], noteProps(node));
        return;
      case "figure":
        setElement(ctx, node, "figure", ["figure"], {
          "data-figure": JSON.stringify(node.attributes ?? {}),
          ...noteProps(node),
        });
        return;
      case "figrow": {
        const requested = Number(attr(node, "cols", "2"));
        const cols = Math.min(3, Math.max(1, Number.isFinite(requested) ? requested : 2));
        setElement(ctx, node, "div", ["figure-row"], {
          "data-cols": String(cols),
          style: `--figure-cols:${cols}`,
          ...noteProps(node),
        });
        return;
      }
      case "flag":
        setElement(ctx, node, "div", ["flag-block"], {
          "data-label": label(node, "Flag"),
        });
        return;
      case "margin": {
        const snId = attr(node, "id");
        const snFor = attr(node, "for") || attr(node, "target");
        setElement(ctx, node, "aside", ["sidenote"], {
          "data-label": label(node, "Margin note"),
          ...(snId ? { "data-sn-id": snId } : {}),
          ...(snFor ? { "data-sn-for": snFor } : {}),
        });
        return;
      }
      case "theorem":
        setElement(ctx, node, "div", ["theorem"], {
          "data-label": label(node, "Theorem"),
          ...noteProps(node),
        });
        return;
      case "proof":
        setElement(ctx, node, "div", ["proof"], {
          "data-label": label(node, "Proof"),
          ...noteProps(node),
        });
        return;
      case "tabs":
        setElement(ctx, node, "div", ["tabs"], {
          "data-label": label(node, "Files"),
          ...noteProps(node),
        });
        return;
      case "data":
      case "table":
        setElement(ctx, node, "figure", ["data-table"], {
          "data-label": label(node, "Data"),
          ...noteProps(node),
        });
        return;
      case "math":
        setElement(ctx, node, "div", ["math-block"]);
        return;
      default:
        // Unknown container: keep the children, do not pretend to understand it.
        setElement(ctx, node, "div", ["directive", `directive--${name}`]);
    }
  },
  leafDirective(node, ctx) {
    const name = node.name;
    if (name === "figure") {
      setElement(ctx, node, "figure", ["figure"], {
        "data-figure": JSON.stringify(node.attributes ?? {}),
        ...noteProps(node),
      });
      return;
    }
    if (name === "ref" || name === "sn") {
      setElement(ctx, node, "span", ["sidenote-ref"], {
        ...(attr(node, "target") ? { "data-ref": attr(node, "target") } : {}),
      });
      return;
    }
    if (name === "flag") {
      setElement(ctx, node, "div", ["flag-block"], {
        "data-label": label(node, "Flag"),
      });
      return;
    }
    if (name === "kbd") {
      setElement(ctx, node, "kbd", ["kbd"]);
    }
  },
  textDirective(node, ctx) {
    const name = node.name;
    if (name === "ref" || name === "sn") {
      setElement(ctx, node, "span", ["sidenote-ref"], {
        ...(attr(node, "target") ? { "data-ref": attr(node, "target") } : {}),
      });
      return;
    }
    if (name === "flag") {
      setElement(ctx, node, "span", ["flag-inline"], {
        "data-label": label(node, "Flag"),
      });
      return;
    }
    if (name === "spoiler") {
      setElement(ctx, node, "span", ["spoiler-inline"], {
        "data-label": label(node, "Spoiler"),
        tabindex: "0",
      });
      return;
    }
    if (name === "math") {
      setElement(ctx, node, "span", ["math-inline"]);
      return;
    }
    if (name === "kbd") {
      setElement(ctx, node, "kbd", ["kbd"]);
      return;
    }
    if (name === "mark") {
      setElement(ctx, node, "mark", ["mark"]);
    }
  },
};

export const writingMdast = [code, container];
