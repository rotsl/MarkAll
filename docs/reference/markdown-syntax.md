<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Markdown syntax

MarkAll accepts any CommonMark Markdown document. The full CommonMark
specification is at <https://commonmark.org/>. GitHub Flavored Markdown
extensions (tables, task lists, strikethrough, autolinks) are also accepted.

## Block elements

- Headings: `#` to `######`.
- Paragraphs: separated by blank lines.
- Ordered and unordered lists, nestable by indentation.
- Code blocks: indented (4 spaces) or fenced (```` ``` ````).
- Blockquotes: `>`.
- Thematic breaks: `---`, `***`, or `___` on a line.
- HTML blocks: a line starting with `<`.

## Inline elements

- Emphasis: `*italic*` or `_italic_`.
- Strong: `**bold**` or `__bold__`.
- Strikethrough: `~~deleted~~`.
- Code: `` `inline code` ``.
- Links: `[text](url)`.
- Images: `![alt](url)`.
- Autolinks: `<https://example.com>`.

## Line endings

MarkAll accepts both LF and CRLF line endings and preserves them on
round-trip. A document opened and saved unchanged is byte-identical.

## What MarkAll adds

MarkAll layers these extensions on top of CommonMark:

- YAML front matter.
- Fenced block extensions (see the
  [MarkAll syntax reference](markall-syntax.md)).
- Wikilinks `[[name]]` and citations `@key`.
- Callouts `> [!variant]`.
- Math blocks `$$...$$`.
- Definition lists.

See the [MarkAll syntax reference](markall-syntax.md) for details.

## Scientific notation in prose

Write `lambda_1` for λ₁, `e^x` for eˣ and `H_2O` for H₂O. Put source in backticks to preserve the spelling. See [scientific mathematics](../science/mathematics.md) for the full notation.

## Editor suggestions

Type three backticks on a new line and select a language. For an absolute image path outside your workspace, choose the matching file in the preview to grant access. See the [syntax glossary](syntax-glossary.md) for more options.
