# Third-Party Notices

This file acknowledges third-party software, formats, and specifications that
MarkAll interoperates with or references. MarkAll's own source code is licensed
under the Apache License 2.0 (see `LICENSE`).

MarkAll does not vendor or redistribute the source code of the projects below
unless explicitly stated. Where a bundled copy is included, the corresponding
licence is preserved alongside it.

## Referenced specifications and formats

- **CommonMark** — a rationalized version of Markdown syntax.
  Specification: https://commonmark.org/ — licensed under CC-BY-SA 4.0.
- **GitHub Flavored Markdown** — Markdown extensions published by GitHub.
  Specification: https://github.github.com/gfm/ — licensed under CC-BY-SA 4.0.
- **YAML 1.2** — a human-friendly data serialization language.
  Specification: https://yaml.org/ — made available for unrestricted use.
- **Markwhen** — a text-language for timelines.
  Project: https://markwhen.com/ — MIT licensed; MarkAll implements a
  compatible parser and does not redistribute Markwhen source.
- **LaTeX** — a document preparation system and math typesetting language.
  Project: https://www.latex.org/ — LPPL licensed.
- **Typst** — a modern markup-based scientific typesetting system.
  Project: https://typst.app/ — Apache-2.0 licensed.
- **Mermaid** — diagramming and charting in text.
  Project: https://mermaid.js/ — MIT licensed.
- **Graphviz DOT** — a graph description language.
  Project: https://graphviz.org/ — EPL 1.0 licensed.
- **GraphML** — an XML-based graph exchange format.
  Specification: http://graphml.graphdrawing.org/ — made available for use.
- **Vega-Lite** — a high-level grammar for interactive graphics.
  Project: https://vega.github.io/vega-lite/ — BSD-3-Clause licensed.
- **Plotly.js** — a declarative charting library.
  Project: https://plotly.com/javascript/ — MIT licensed.
- **BibTeX** — a bibliography management format.
  Specification: https://ctan.org/pkg/biblatex — LPPL/ODbL as applicable.

## Build and runtime dependencies

The MarkAll renderer package (`Renderer/`) declares its dependencies in
`Renderer/package.json`. Each dependency is permissively licensed and
compatible with Apache-2.0 distribution:

- **KaTeX** (`katex`) — MIT, Copyright 2013–2020 Khan Academy and other
  contributors. Bundled by the renderer to typeset equations into MathML
  without network access.
- **MathJax** 3.2.2 — Apache-2.0, Copyright The MathJax Consortium.
  The supplied TeX/SVG bundle is used in the offline native preview.
- **Mermaid** 11.4.0 — MIT, Copyright 2014–2022 Knut Sveidqvist.
  The supplied offline bundle contains components including DOMPurify
  (Copyright Cure53 and contributors, Apache-2.0 or MPL-2.0), js-yaml,
  Lodash (Copyright OpenJS Foundation and contributors; based on
  Underscore.js by Jeremy Ashkenas, DocumentCloud, and Investigative
  Reporters & Editors), and Cytoscape. Their embedded license notices
  remain in the bundle. MIT and Apache-2.0 license texts are in `LICENSES/`.
- **Viz.js** 3.32.0 (MIT, Copyright Michael Daines) bundles Graphviz
  (EPL-1.0) and Expat (MIT) for local diagram rendering. The
  [Viz.js source](https://github.com/mdaines/viz-js) describes the build.
- **CiteMe Engine** 0.4.0 (MIT, Copyright 2026 Daniel Nichiata) uses
  Hayagriva to format references offline.
- The [Citation Style Language styles](https://github.com/citation-style-language/styles)
  and [US English locale](https://github.com/citation-style-language/locales)
  retain the contributors and credits listed in each XML file. The only
  changes are licence and provenance comments. The files are distributed
  under CC BY-SA 3.0. See the bundled styles and licence text.
- **fflate** 0.8.3 (MIT, Copyright 2026 Arjun Barrett) creates portable ZIP archives.
- **Papa Parse** 5.5.3 (MIT, Copyright 2015 Matthew Holt) reads and writes CSV files.
- **TypeScript** (`typescript`) — Apache-2.0. Used at build time only.
- **@types/node** — MIT. Used at build time only.

The WebView loads MathJax and Mermaid from local bundled assets. KaTeX is
used for self-contained HTML and document macros.

## Inspiration

MarkAll's user-facing concepts are inspired by the design of several
open-source writing and research tools, whose authors deserve credit for
pioneering ideas that MarkAll builds upon:

- Typora — live-preview Markdown editing.
- Obsidian — local knowledge graphs and backlinks.
- Markwhen — timeline-as-text.
- Quarto — scientific publishing from Markdown.
- Overleaf — collaborative LaTeX authoring.
- OmniPlan — project scheduling and Gantt charts.
- Apple Notes — frictionless local note capture.
- Jupyter and Mathematica notebooks — computed documents.

MarkAll is an independent work and is not affiliated with or endorsed by any
of the above projects. All product names and trademarks are the property of
their respective owners.
