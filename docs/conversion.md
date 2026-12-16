<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Format conversion

MarkAll converts between `.ma`, `.md`, and `.mw`, and exports to HTML, PDF,
SVG, PNG, CSV, JSON, ICS, GraphML, Typst, and LaTeX.

Choose **Export → MarkAll (.ma, native)** to save a native copy of an
open Markdown or Markwhen document. Choose a mode and review the conversion
report under **Export → Last Conversion Report** before sharing the result.

## Three conversion modes

1. **Preserve source** — keep the original source byte-for-byte where
   possible. Default for `.ma` ↔ `.md` and `.ma` ↔ `.mw`.
2. **Maximum compatibility** — drop MarkAll-specific metadata so the output
   opens cleanly in any Markdown editor. Use for sharing with collaborators
   who do not have MarkAll.
3. **Fully rendered** — render extensions to their nearest plain-Markdown
   equivalent. Use for static publishing pipelines.

## The conversion report

Every conversion produces a structured report listing what was preserved,
transformed, dropped as unsupported, missing, or potentially lossy. Use
`--report` to print it:

```sh
markall convert doc.ma --to md --mode compatible --report
```

## Round-tripping

`.ma` → `.md` → `.ma` preserves body content. The `markall:` front matter
is dropped in compatible mode and re-added when converting back. Unknown
fenced extensions are preserved verbatim through every conversion.

## Opening .md and .mw files

Opening a `.md` or `.mw` file does not change its extension or native
format. MarkAll treats it as a MarkAll document in memory; saving writes
back in the original format unless you explicitly export.

## CLI

```sh
markall convert doc.ma --to md --out doc.md
markall convert schedule.mw --to ma --out schedule.ma
markall export doc.ma --format html --out doc.html
markall export doc.ma --format typst --out doc.typ
markall export doc.ma --format latex --out doc.tex
```

Choose **Export → PDF** on Mac, iPhone or iPad. The CLI exports
Typst and LaTeX source for compilation with your own tools.
