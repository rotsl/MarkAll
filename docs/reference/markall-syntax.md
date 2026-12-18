<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# MarkAll syntax reference

A MarkAll `.ma` file is a CommonMark Markdown document with YAML front
matter and a set of fenced block extensions. Every ordinary Markdown
document is valid MarkAll input.

## Front matter

A YAML block between two `---` lines at the top of the file. The `markall`
field declares the format version.

```yaml
---
markall: 1.0
title: Experimental Research
author: Rohan R
bibliography: references.bib
tags: [physics, decay]
---
```

## Headings, paragraphs, lists

Standard Markdown. Headings produce slugs used as internal anchors:

```markdown
# Experimental Research

Body paragraph.

- Item one
- Item two

1. First
2. Second
```

Task lists use the GitHub Flavored Markdown syntax:

```markdown
- [x] Done
- [ ] Todo
```

## Tables, blockquotes, callouts

Tables use the GitHub Flavored Markdown syntax with optional alignment
markers. Blockquotes use `>`. Callouts use the Obsidian-style syntax inside
a blockquote:

```markdown
| A | B |
|:--|:--|
| 1 | 2 |

> A blockquote.

> [!warning] Watch out
> Body text inside the callout.
```

Callout variants include `note`, `tip`, `info`, `warning`, `danger`, and
`success`.

## Wikilinks and backlinks

A wikilink points to another document by name. MarkAll resolves wikilinks
case-insensitively against the documents in the current workspace:

```markdown
See [[Literature Review]] and [[Experimental Results|the results]].
```

Backlinks are computed automatically: every document that links to the
current document is listed in the backlinks inspector.

## Citations

Citations use the Pandoc `@key` syntax:

```markdown
The method follows @smith2020.
```

A `bibliography:` field in front matter points to a `.bib` file. The
citation network appears in the knowledge graph.

## Mathematics

Inline math with single dollars, display math with double dollars:

```markdown
The decay follows $N(t) = N_0 e^{-\lambda t}$.

$$
E = mc^2
$$
```

Equations may carry a label for cross-reference:

```markdown
$$
N(t) = N_0 e^{-\lambda t}
\tag{1}
\label{eq:decay}
$$

As shown in equation \ref{eq:decay}, ...
```

## Fenced extensions

A fenced code block whose info string names a recognised extension is
rendered specially:

| Extension | Purpose |
| --- | --- |
| `markwhen` | Timeline events. |
| `gantt` | Gantt tasks. |
| `timeline` | Explicit timeline. |
| `calendar` | Calendar events. |
| `mermaid` | Mermaid diagrams. |
| `plot` | Scientific plots. |
| `vega` | Vega specs. |
| `vega-lite` | Vega-Lite specs. |
| `plotly` | Plotly specs. |
| `graphviz` | Graphviz DOT. |
| `csv` | Tabular CSV data. |
| `json` | JSON data. |
| `yaml` | YAML data. |
| `html` | Sanitised raw HTML. |
| `math` | Display math. |
| `typst` | Typst source. |

Unknown extension names are preserved verbatim and never dropped.

## Format versioning

The `markall:` front matter field carries the format version. MarkAll 0.2.0
reads and writes `1.0`. When a future version introduces breaking syntax, it
will bump the major version and continue to read older documents.

## Scientific notation in prose

Write `lambda_1` for λ₁, `e^x` for eˣ and `H_2O` for H₂O. Put source in backticks to preserve the spelling. See [scientific mathematics](../science/mathematics.md) for the full notation.

## Editor suggestions

Type `type: r` in a plot for ROC, regression and residual plots. Type `csl: n` in front matter for Nature. See the [syntax glossary](syntax-glossary.md) for more options.
