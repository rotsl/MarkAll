<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Third-party acknowledgements

MarkAll interoperates with and references several open-source projects and
open specifications. MarkAll's own source code is licensed under the Apache
License 2.0. See the
[full third-party notices](https://github.com/rotsl/MarkAll/blob/main/THIRD_PARTY_NOTICES.md)
in the repository for the complete list.

## Specifications and formats

- [CommonMark](https://commonmark.org/) — CC-BY-SA 4.0.
- [GitHub Flavored Markdown](https://github.github.com/gfm/) — CC-BY-SA 4.0.
- [YAML 1.2](https://yaml.org/) — unrestricted use.
- [Markwhen](https://markwhen.com/) — MIT.
- [LaTeX](https://www.latex.org/) — LPPL.
- [Typst](https://typst.app/) — Apache-2.0.
- [Mermaid](https://mermaid.js/) — MIT.
- [Graphviz DOT](https://graphviz.org/) — EPL 1.0.
- [GraphML](http://graphml.graphdrawing.org/) — unrestricted use.
- [Vega-Lite](https://vega.github.io/vega-lite/) — BSD-3-Clause.
- [Plotly.js](https://plotly.com/javascript/) — MIT.
- [BibTeX](https://ctan.org/pkg/biblatex) — LPPL/ODbL as applicable.

## Renderer dependencies

- [KaTeX](https://katex.org/) — MIT; bundled for offline MathML equation
  rendering.
- [MathJax](https://www.mathjax.org/) — Apache-2.0; used for offline SVG
  equations in the native preview.
- [Mermaid](https://mermaid.js.org/) — MIT; used for offline diagram rendering.
- fflate (MIT) reads and writes portable packages.
- Papa Parse (MIT) reads and writes CSV data.
- [TypeScript](https://www.typescriptlang.org/) — Apache-2.0.
- [@types/node](https://github.com/DefinitelyTyped/DefinitelyTyped) — MIT;
  build-time type definitions.

The native preview loads its math and diagram resources locally.

## Inspiration

MarkAll's design is inspired by Typora, Obsidian, Markwhen, Quarto,
Overleaf, OmniPlan, Apple Notes, Jupyter, and Mathematica notebooks.
MarkAll is an independent work and is not affiliated with or endorsed by
any of these projects. All product names and trademarks are the property
of their respective owners.

## Diagrams and citations

MarkAll uses Viz.js for Graphviz diagrams and citeme-engine-wasm for
citation formatting. The bundled [CSL styles](https://github.com/citation-style-language/styles)
include author credits and licence information in each file.
