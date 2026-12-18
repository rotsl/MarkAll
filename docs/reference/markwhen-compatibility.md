<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Markwhen compatibility

MarkAll implements a Markwhen-compatible parser for the core timeline syntax.
You can open `.mw` files directly, or embed Markwhen source inside a `.ma`
document with a fenced `markwhen` block.

## Supported syntax

```
2026-01-15: Kickoff
2026-02-01 / 2026-03-15: Development
2026-03-20: Release #milestone [color:#0a0]
```

- Single dates produce milestones.
- Date ranges (`/`) produce events with a start and end.
- Tags use `#tag` syntax.
- `[color:#hex]` and `[link:url]` set the colour and link.
- Section headers use `# Section` with indentation for nesting.

## Date semantics

MarkAll accepts ISO dates (`2026-01-15`), short dates (`2026-01`), years
(`2026`), ISO timestamps (`2026-01-15T10:30:00Z`), and relative dates
(`today`, `tomorrow`, `yesterday`, `in 3 days`, `next week`, `last month`).
Relative dates resolve against the current date in your local timezone.

## Round-tripping

Converting `.mw` to `.ma` wraps the source in a fenced `markwhen` block and
adds `markall: 1.0` front matter. Converting `.ma` to `.mw` extracts every
`markwhen`, `timeline`, `gantt`, and `calendar` block; other content is
reported as unsupported in the conversion report.

Choose **Export** and select the format you need.

## Known limitations

MarkAll's Markwhen parser covers the timeline syntax. Some Markwhen
features (custom group colours, advanced recurrence rules) may not round-trip
losslessly. Use the conversion report to see what was preserved or dropped.

## Editor suggestions

Type three backticks and select `markwhen` to insert a dated example. Edit its dates and labels or choose `calendar`, `timeline` or `gantt` for another view. See the [syntax glossary](syntax-glossary.md) for more options.
