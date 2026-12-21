# Authoring a writing piece

A piece is one Markdown file in `src/content/writing/`. The directory above is the only
place the collection reads (`*.md`); this `guide/` folder is documentation and is not
published.

---

## 1. Frontmatter

```yaml
---
title: "Writeup Event 2024"
deck: "One sentence that tells the reader what the piece proves."
kind: "Crypto, reverse engineering, blockchain"
language: "English"              # or "Indonesian"; the footer adapts
dateLabel: "2024"
year: "2024"
order: 3                         # list order + previous/next
event: "Event Name 2024"
result: "1st place with Team"
contribution: "6 solves · 4 first bloods"
cover: "/images/writing/event/cover.png"
coverAlt: "What the cover shows."
coverCaption: "The result graphic, as published."
coverWidth: 1325
coverHeight: 664
chapters:
  - id: cry-aesaas
    name: "Cry/AESaaS"
    label: "AESaaS"
    points: "First blood"        # optional; appears under the rail label
  - id: rev-python
    name: "Rev/Python is Hard"
    label: "Python is Hard"
    points: ""
---
```

`chapters[].id` is a contract: the rail reads it, and the heading needs the same id.
Write chapter headings as HTML when you need a stable id:

```html
<h2 id="cry-aesaas">Cry/AESaaS</h2>
```

`h2` and `h3` get a `#` anchor automatically. Existing ids are never replaced.

---

## 2. Code fences

Every fence needs a language. Supported: `c`, `cpp`, `python`, `javascript`,
`typescript`, `solidity`, `bash`, `shell`, `json`, `yaml`, `html`, `css`, `sql`,
`text`, plus `console` / `ansi` / `terminal` for a transcript.

The frame supplies line numbers, copy, language label, and a title. The info string after
the language is the control surface:

````markdown
```python title="solve.py" {22} ins={23-24} del={21} collapse={1-8} annotations={22:"one known block is enough"}
# ...
```
````

| Control | Meaning |
| --- | --- |
| `title="..."` / `file="..."` | Header name; also the tab label inside `:::tabs`. |
| `{22}` or `{22,30-34}` | Acid line mark(s). |
| `ins={...}` / `del={...}` | Green/red diff lines with `+` / `−`. |
| `collapse={1-8}` | Lines hidden behind a “Show N hidden lines” bar. One range is enough. |
| `annotations={22:"..."}` | Handwritten note **after** line 22, inside the frame. `notes=` is an alias. |
| `caption="..."` | Small caption under the listing. |
| `wrap` | Wrap long lines instead of horizontal scroll. |

Rules:

- Line numbers start at 1 at the first content line (the line after the opening fence).
- Copy action copies the source, excludes line numbers and annotations, and includes
  collapsed lines.
- `console`, `ansi`, `terminal` get a blue header, no line numbers, and shell
  highlighting. The label is `TTY`.
- A code block with no language still renders but is plain `TEXT`; this is almost never
  what you want.
- Annotations are a reading aid, not evidence. Keep one note per listing; put longer
  arguments in prose or a `:::note`.

### Tabs

Two or more code fences inside `:::tabs` become a tab strip. Tab labels come from
`title`; without a title, the language is used.

````markdown
:::tabs
```python title="rounds.py"
num_printed = output_len(rounds)
```

```console title="solve.py"
$ python3 solve.py
[+] Flag: CJ{...}
```
:::
````

Without JavaScript all panels are shown stacked; with JavaScript the tab buttons appear.

---

## 3. Directive reference

A directive is a line that starts with `:::`; close it with `:::` on its own line. Blank
lines around the directive, and around tables inside it, are required.

### Challenge fact card

Put this at the start of each solve, after the chapter heading.

```markdown
:::challenge{name="Cry/AESaaS" category="Cryptography" points="-" solves="-" result="First blood" solver="flab · Team" files="chall,libc.so.6"}
A brief statement of the bug and the primitive. This is the only prose in the card.

Flag: CJ{a78bed0c9adf}
:::
```

- `name`, `category`, `points`, `solves`, `result`, `solver`, `author`, `files` are
  optional. `files` is comma-separated and becomes chips.
- A paragraph whose entire text is `Flag: ...` is removed from the brief and placed in
  the sealed flag row. The flag is not a secret; see the warning below.
- `result` becomes the stamp. Use `First blood`, `Solved`, etc.; it does not have to be a
  claim the page verifies.

### Flags

Block form:

```markdown
:::flag{label="Flag"}
CJ{a78bed0c9adf}
:::
```

Inline form:

```markdown
The sealed value is :flag[CJ{a78bed0c9adf}] in the prose.
```

Inline spoiler: `:spoiler[the sentence that gives the move away]`. It is a focusable ink bar;
open it with focus/hover. Use a block `:::spoiler` when the content is a paragraph.

The value is behind a hard ink bar (not blur). Open it with click or keyboard, then click
the value to copy it; the same control becomes the hide toggle.
The text is in the DOM; this is a spoiler affordance, **not** a security boundary.

### Callouts

```markdown
:::note{title="Copy, not select"}
Every listing has a copy action.
:::
```

Types: `note`, `gotcha`, `warning`, `tip`. `title` is optional; the type is the default
label. `gotcha`/`warning` use red; `tip` uses acid.

### Spoiler and hint

Both are native `<details>`; no JavaScript is required to read them.

```markdown
:::spoiler{title="The one move"}
The reset frees the plaintext; case 3 still trusts it.
:::

:::hint{title="Hint 01"}
Invert the last round first; there is no MixColumns.
:::
```

Do not nest a `:::spoiler` and a `:::hint` with the same three colons. Put them as
siblings; if you truly need nesting, use four colons for the outer container.

### Figure

```markdown
:::figure{src="/images/writing/event/scoreboard.png" alt="The event scoreboard at close." caption="The final board." credit="Source: event scoreboard" width=1325 height=664 pins="24,91+65,40,30,6:1st · with team;78,55:Runner-up"}
:::
```

- Numbered automatically (`FIG. 01`, `FIG. 02`) in reading order.
- Click the image to enlarge it. Without JavaScript the image links to the original file.
- Keep numbered controls and explanations in the expanded viewer. The article shows
  the image, caption, optional credit and annotation count. The renderer supplies
  these automatically. Do not add an `Open ↗` link or a list of buttons to the article.
- `pins` are numbered annotations in the viewer. Use `x,y:label` for a point or
  `x,y,width,height:label` for a box. All values are percentages of the image, measured
  from the top left. Keep boxes within the image.
- Join targets with `+` to share one number and label, including mixed points and boxes.
  Separate annotations with `;`. For example, `20,35+60,10,25,8:Same value;40,80:Output`
  highlights a point and a box together as 01 and a separate point as 02.
- Each figure in a `:::figrow` owns its own `pins`. Numbering restarts at 01 on each
  image. Count the labels, even when a label has several targets. Use a point for a
  single location and a box for a region. Check that badges leave the evidence legible.
- Use positive box dimensions. An invalid target drops its entire numbered group.
  Keep semicolons out of labels because they start the next group.
- A raw image (`<img src="..." alt="...">` or `![alt](src)`) is wrapped automatically;
  the alt becomes the caption. Use the directive when you need credit, pins, or a wide
  plate.

### Margin note, theorem, proof

```markdown
:::margin{label="Margin note"}
A long listing is not evidence by itself. The mark is the claim.
:::

:::theorem{title="Invariant"}
The printed length is not the round count.
:::

:::proof{title="Proof"}
The transition updates both fields atomically.
:::
```

At 1200 px and wider, margin notes float into the right gutter; below that they sit in
the reading flow with a blue rule.

### Math

Math is KaTeX, built at build time.

```markdown
Inline: :math[16\ \text{bytes}]

:::math
A \oplus B = B \oplus A
:::
```

Do not use `$...$` in this content: register names like `$rbp` are common in pwn notes
and would be parsed as maths. The directive form is unambiguous.

### Data table

```markdown
:::data{label="Register snapshot after reset"}
| Register | Value | Note |
| --- | --- | --- |
| `rdi` | `0x000055…` | stale plaintext |
| `num_printed` | `16` | survives reset |
:::
```

If the table is the last child, put a blank line before the closing `:::`; otherwise
Markdown may treat the closing line as another table row.

---

## 4. Images and assets

- Put piece assets under `public/images/writing/<slug>/`.
- Use a real `alt`: it is read by screen readers and becomes the default caption.
- Give width/height when known; it reserves the frame and avoids layout shift.
- Prefer the `:::figure` directive for evidence that needs a number, credit, pins, or
  zoom.
- A figure opens the full-size image; the dialog is keyboard-accessible and closes on
  Escape or backdrop click.

---

## 5. Page furniture (automatic)

You do not write these:

- **Rail**: chapter ids, labels, optional points; current chapter is marked on scroll.
- **Heading anchors**: hover/focus a heading to reveal `#`; click copies the section URL.
- **Search**: `Ctrl K` / `Cmd K`, or the button on the writing index and article header.
  The index is generated from the collection; no separate JSON file.
- **Previous / next**: from the collection's `order`.
- **Print**: navigation, rail, copy buttons, tabs, and zoom are removed; code wraps;
  folded details are printed open.
- **Flag copy / listing copy / tabs / zoom / pins**: all progressive enhancements. The
  page still reads without JavaScript.

---

## 6. Accessibility and no-JS

- Every interactive control is a native `button`, `a`, `details`, or `dialog`; no div
  with a click handler.
- Flags and spoilers use `<details>`, so they open without JavaScript.
- Tabs show all panels when JavaScript is unavailable; the tab strip is hidden.
- Collapsed lines are shown when JavaScript is unavailable; the collapse button is
  hidden.
- Search is hidden without JavaScript; a search box that cannot search is noise.
- Figure zoom is an `<a href>` first; the dialog is an enhancement.
- Keep the `alt` and caption specific. “Screenshot from the challenge” is not evidence.

---

## 7. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Rail does not move | Heading id differs from `chapters[].id`. |
| Code has no colour | Missing language after the backticks. |
| `:::` appears as body text | Closing line was consumed by a table or list. Add a blank line before `:::`. |
| Annotation on the wrong line | Count from the first line **inside** the fence, not the file line. |
| Tabs show only one file | Fewer than two code fences inside `:::tabs`, or a fence is outside the directive. |
| Figure caption is generic | Give the image a specific `alt`; or set `caption` on `:::figure`. |
| A plain numbered list or `Open ↗` appears below a thumbnail | Check the served HTML for the old `.fig-pins` or `.fig-zoom` controls. Restart Astro after changing Markdown plugins and reload the article. Compare against a fresh build before editing coordinates. |
| An annotation is missing | Check every target in the group. Each takes two or four numbers in percent, without a percent sign. Check the right and bottom edges stay within 100. |
| Flag cannot be copied | Copy is a JS enhancement; the value is still selectable/readable in the DOM. |
| Layout pushes sideways | A raw element is wider than the prose. Use a figure/code frame; check at 390 px. |
| Search misses a chapter | The chapter has no frontmatter entry; search indexes frontmatter, not body text. |

## 8. Before publishing

```bash
npm run check
npm run build
```

Then open one article at 390, 728, and 1280 px and check:

1. No horizontal page overflow (code frames may scroll internally).
2. Every fence has a language and, where useful, a title.
3. Challenge cards show the right category/result; flags reveal and copy.
4. Open each annotated image. Check that the count matches the viewer's labels,
   selecting one label highlights every related target, and the targets stay aligned
   after zooming. Close with Escape and verify the article has no inline pin controls.
5. Tabs switch, or all panels show with JavaScript disabled.
6. `Ctrl K` finds the piece and its chapters.
7. Print preview keeps the argument and drops the controls.
