<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Changelog

## [0.2.0]

- Follow links between notes in the graph. Move a slider to update a plot without losing its scale.
- Type Greek letters, subscripts and powers in prose. Use **Help → Syntax glossary** to adjust suggestions. Each calculation block keeps its own values.
- The Rust editor adds a searchable sidebar and live preview. Both Mac editors can create an optional file list for Codex or Claude.
- On Mac, iPhone and iPad, share a document with Shortcuts or open MarkAll from the new syntax widget.
- PDF exports keep numbered lists and place page breaks around figures. Image exports retain the preview colours.
- Every package includes the example workspace and seven worked templates.

## [0.1.0] - 2026-12-16

Initial release for macOS, iPhone and iPad.

### Writing and editing

- Open native MarkAll (`.ma`), Markdown (`.md`) and Markwhen (`.mw`) documents.
  Switch between source, live preview and split view. Unknown fenced blocks
  survive a round trip through the editor.
- Start from a paper, report, proposal, poster or chapter template. Edit
  tables and task checkboxes in the preview.
- Search the current file, replace one match or all matches, and adjust
  the font, size, line height and zoom.
- Use the command palette, keyboard shortcuts, high contrast, Dynamic Type
  and reduced motion. Read events and graph relationships as lists.

### Workspaces and planning

- Browse folders, open documents and preview local files. Links and media
  can use relative or absolute paths inside the selected workspace.
- Explore backlinks, tags, citations and unresolved links. Export the
  knowledge graph as GraphML or JSON.
- Plan work in timeline, calendar and Gantt views. Adjust dates, inspect
  dependencies and identify critical paths and circular dependencies.

### Research and publishing

- Typeset equations with custom macros. Move sliders to recalculate values.
  Equations stay visible when variables are missing or depend on each other.
- Plot functions and datasets, including distributions, regression lines,
  residuals, correlations, learning curves, ROC and precision–recall curves,
  and confusion matrices.
- Format BibTeX citations and references with APA, Chicago author–date,
  IEEE, MLA, Nature or a local CSL style.
- Render Mermaid and Graphviz diagrams offline. Set fonts, colours and
  sizes for diagrams, HTML, captions and figure numbers. The preview keeps
  scripts and event handlers inactive.

### Conversion and export

- Convert between MarkAll, Markdown and Markwhen. Choose source preservation,
  maximum compatibility or rendered Markdown and review the conversion report.
- Export native `.ma`, HTML, PDF, SVG, PNG, CSV, JSON, ICS, Typst and LaTeX.
  Choose paper size, margins, orientation and page numbering for PDF.
- Package a document and its assets in a portable `.mapack` file.
- Use the `markall` command line to validate, convert and render documents,
  evaluate expressions, calculate schedules and export graphs.

### Availability

- The universal Mac build supports Apple silicon and Intel. Device builds
  for iPhone and iPad require signing. A separate simulator build runs on
  Apple silicon.
- The app uses WebKit for PDF output. Typst and LaTeX exports contain
  source files for compilation with external tools.
- [Read the MarkAll guide](https://rotsl.automatorpi.uk/MarkAll/).
