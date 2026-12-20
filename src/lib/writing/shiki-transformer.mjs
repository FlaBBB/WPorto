/**
 * Keep the fence info string on the generated <pre>.
 *
 * Astro hands the raw info string to Shiki as `meta.__raw`; by the time the
 * HAST plugin runs, the original fence is gone. Stamping it on the node lets a
 * later pass parse `title=`, `{9}`, `annotations=` and the rest without
 * re-parsing the source.
 *
 * The inline background/foreground is also removed here: the code frame owns
 * the surface, and an inline style would beat the stylesheet.
 */
export const codeMetaTransformer = {
  name: "writing-code-meta",
  pre(node) {
    const raw = this.options?.meta?.__raw;
    const lang = this.options?.lang;
    const original = this.options?.meta?.__lang;
    node.properties ??= {};
    node.properties["data-code-meta"] = raw || "";
    if (lang) node.properties["data-code-language"] = lang;
    if (original) node.properties["data-writing-lang"] = original;
    delete node.properties.style;
  },
};
