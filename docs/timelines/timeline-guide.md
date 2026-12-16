<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Timeline guide

Choose Timeline to see dated events. Drag an event with a full date to
move it. Hold Shift while dragging to change its end date.

A timeline is a chronological view of dated events. In MarkAll, timelines
live inside `markwhen` or `timeline` fenced blocks. The same content can
also be saved as a standalone `.mw` file.

## A simple timeline

````
```markwhen
2026-01-15: Project kickoff
2026-02-01 / 2026-03-15: Development
2026-03-20: Release
```
````

The native preview renders the events as a chart. The timeline engine and
CLI can also parse timeline data.

## Sections and nesting

Indent section headers with `#` to group events:

````
```markwhen
# Phase 1
  2026-01-15: Requirements
  2026-01-20 / 2026-02-10: Design
# Phase 2
  2026-02-15 / 2026-03-15: Build
  2026-03-20: Release
```
````

## Tags, colours, and links

Tags use `#tag`. Colours use `[color:#hex]`. Links use `[link:url]`.

```
2026-03-20: Release #milestone [color:#0a0] [link:https://example.com]
```

## Date formats

- `2026-01-15` — full date.
- `2026-01` — month precision.
- `2026` — year precision.
- `2026-01-15T10:30:00Z` — full timestamp.
- `today`, `tomorrow`, `yesterday`, `in 3 days`, `next week`,
  `last month` — relative dates.

## Filtering and search

Switch to Calendar to filter by title, section or tag. Choose Export →
ICS to save all dated events.
