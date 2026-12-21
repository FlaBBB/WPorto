# Writing cheatsheet

Copy-paste starting points. Full rules: [AUTHORING.md](./AUTHORING.md).

## Frontmatter

```yaml
---
title: "Writeup Event 2024"
deck: "One sentence."
kind: "Crypto, reverse engineering"
language: "English"
dateLabel: "2024"
year: "2024"
order: 3
event: "Event Name 2024"
result: "1st place with Team"
contribution: "6 solves · 4 first bloods"
cover: "/images/writing/event/cover.png"
coverAlt: "What the cover shows."
coverCaption: "The result graphic."
coverWidth: 1325
coverHeight: 664
chapters:
  - id: cry-aesaas
    name: "Cry/AESaaS"
    label: "AESaaS"
    points: "First blood"
---
```

## Chapter

```html
<h2 id="cry-aesaas">Cry/AESaaS</h2>
```

## Challenge card

```markdown
:::challenge{name="Cry/AESaaS" category="Cryptography" points="—" solves="—" result="First blood" solver="flab · Team" files="chall,libc.so.6"}
The reset frees the plaintext; case 3 still trusts the pointer.

Flag: CJ{a78bed0c9adf}
:::
```

## Code

````markdown
```python title="solve.py" {22} ins={23-24} del={21} collapse={1-8} annotations={22:"one known block is enough"}
# ...
```
````

```markdown
```console title="solve.py"
$ python3 solve.py
[+] Flag: CJ{...}
```
```

## Tabs

````markdown
:::tabs
```python title="rounds.py"
num_printed = output_len(rounds)
```

```console title="solve.py"
$ python3 solve.py
```
:::
````

## Flag

```markdown
:::flag{label="Flag"}
CJ{a78bed0c9adf}
:::
```

The closed bar reads `Redacted / Reveal`. Opening it turns the value into the copy control:
click it to copy, and the toggle becomes `Hide`.

Inline: `:flag[CJ{a78bed0c9adf}]` · `:spoiler[the move]`

## Callout

```markdown
:::note{title="Copy, not select"}
Every listing has a copy action.
:::
```

Types: `note` · `gotcha` · `warning` · `tip`.

## Spoiler / hint

```markdown
:::spoiler{title="The one move"}
The reset frees the plaintext; case 3 still trusts it.
:::

:::hint{title="Hint 01"}
Invert the last round first.
:::
```

## Figure

```markdown
:::figure{src="/images/writing/event/scoreboard.png" alt="The event scoreboard at close." caption="The final board." credit="Source: event scoreboard" width=1325 height=664 pins="24,91+65,40,30,6:1st · with team;78,55:Runner-up"}
:::
```

Pins: `x,y` (point) or `x,y,width,height` (box), in percent. Use `+` for more targets
under the same number and `;` for a new annotation. The example has two labels and
three targets. Click the image and select 01 to check the point and box together.
In a figure row, put `pins` on each `:::figure` that needs them. Leave the buttons and
numbering to the viewer.

## Margin / theorem / proof

```markdown
:::margin{label="Margin note"}
The mark is the claim; the rest is context.
:::

:::theorem{title="Invariant"}
The printed length is not the round count.
:::

:::proof{title="Proof"}
Both fields update in the same transition.
:::
```

## Math

```markdown
Inline: :math[16\ \text{bytes}]

:::math
A \oplus B = B \oplus A
:::
```

## Data table

```markdown
:::data{label="Register snapshot"}
| Register | Value | Note |
| --- | --- | --- |
| `rdi` | `0x000055…` | stale plaintext |
| `num_printed` | `16` | survives reset |

:::
```

## Rules of thumb

- Blank line before every closing `:::`; **required** after a table.
- Do not nest same-colon `:::spoiler` + `:::hint`; make them siblings.
- Each fence needs a language.
- Annotations count from the first line inside the fence.
- Flags are visual spoilers, not secrets.
- Test at 390 px: the page must not scroll sideways; code may.
