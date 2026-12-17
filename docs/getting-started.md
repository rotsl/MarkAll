<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Getting started

This guide walks through creating your first MarkAll document and using the
views that are currently available. Install MarkAll first by following the
[installation guide](installation/index.md).

## Create a document

On macOS, choose File → New (or press Cmd-N). On iOS and iPadOS, tap the
plus button in the document browser. New documents open in Split view.
Use Insert to start
from a template or add an example. Save the document before inserting an
image so MarkAll can use a relative path.

A minimal MarkAll document looks like this:

```
---
markall: 1.0
title: My First Document
---

# My First Document

Hello, MarkAll.
```

The YAML front matter between the `---` lines holds metadata. The
`markall: 1.0` field identifies the document as a MarkAll file. The rest is
ordinary Markdown.

## Switch views

Use the view menu in the toolbar. Split shows the text beside the preview.
Choose Data Table to inspect a dataset, Scientific Plot to focus on a plot
or Publication Preview to check section numbers. Graph shows links between
documents in an open workspace.

## Add a timeline

Insert a fenced `markwhen` block:

````
```markwhen
2026-01-15: Project kickoff
2026-02-01 / 2026-03-15: Development
2026-03-20: Release
```
````

Choose Timeline to see the three events. Drag the kickoff marker one day
to the right, then switch to Source to check the new date.

## Add an equation

Inline math uses single dollar signs; display math uses double dollar signs:

```
The decay follows $N(t) = N_0 e^{-\lambda t}$.

$$
E = mc^2
$$
```

## Link to another document

Use a wikilink:

```
See [[Literature Review]] for background.
```

If a document named `Literature Review.ma` exists in the same workspace,
the link resolves automatically. Switch to Graph view to see the
relationship.

## Export

Choose Export in the toolbar. On macOS you can also use File → Export.
Choose HTML to share a page or PDF to share a fixed layout. Check the
[PDF settings](publishing/pdf-compilation.md) before exporting.

![Export menu with the native MarkAll format, PDF, HTML and other formats](assets/screenshots/export.png)

## Next steps

- Read the [MarkAll syntax reference](reference/markall-syntax.md) for the
  full format.
- Learn the [timeline guide](timelines/timeline-guide.md) and
  [Gantt guide](timelines/gantt-guide.md).
- Explore the [knowledge graph guide](graph/knowledge-graph-guide.md).
- See [PDF compilation](publishing/pdf-compilation.md) for scientific
  publishing.
