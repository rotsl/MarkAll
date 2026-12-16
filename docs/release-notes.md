<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Release notes

## 0.1.0 — 2026-12-16

Initial public release.

### Added

- `.ma` document format based on CommonMark and GitHub Flavoured Markdown,
  with YAML front matter and fenced block extensions for markwhen, gantt,
  timeline, calendar, mermaid, plot, vega, vega-lite, plotly, graphviz,
  csv, json, yaml, html, math, and typst. Unknown extensions are preserved
  verbatim.
- Shared TypeScript rendering engine:
  - Source-preserving parser with byte-accurate source ranges.
  - Conversion engine for `.ma` ↔ `.md`, `.ma` ↔ `.mw`, and exports to
    HTML, Typst, and LaTeX, with a structured conversion report.
  - Knowledge graph engine with wikilink resolution, backlinks, tag-based
    inference, shortest path, connected components, degree centrality,
    PageRank, cycle detection, orphan detection, unresolved-link reporting,
    and GraphML/JSON export.
  - Markwhen-compatible timeline parser and a deterministic scheduling
    engine with finish-to-start, start-to-start, finish-to-finish, and
    start-to-finish dependencies, lead/lag, working calendars, critical
    path analysis, and circular dependency detection.
  - Constrained expression evaluator for computed documents, with circular
    variable detection and no filesystem, network, or arbitrary code
    execution.
  - Scientific plot configuration model and vector-only SVG renderer.
  - Allowlist HTML and SVG sanitiser and a strict Content Security Policy.
- Standalone `markall` CLI: `render`, `validate`, `convert`, `export`,
  `graph`, `evaluate`, `schedule`, `doctor`, `--version`, `--help`.
- SwiftUI document apps for macOS, iPadOS, and iOS, with a WebKit bridge to
  the shared renderer.
- GitHub Actions workflows for CI, manual macOS release, manual unsigned
  iOS release, and Zensical documentation deployment to GitHub Pages.
- Zensical-based user documentation at <https://rotsl.automatorpi.uk/MarkAll/>.
- Apache-2.0 licensing with complete SPDX coverage via REUSE.toml.

### Changed

- Added a browser-only renderer bundle and an external bridge that works
  with the WebKit page's Content Security Policy. The app sends document
  JSON after the renderer is ready.
- Standardised local and CI renderer builds on `scripts/build-renderer.sh`.
  The app package now contains only the browser bundle and its HTML bridge.
- Updated build and release workflows to generate the Xcode project and
  stage renderer assets before compiling.
- Added ignore and source-archive rules for local audit reports, completion
  notes, agent instructions, and other private development files.

### Fixed

- Corrected XcodeGen paths and added macOS and iOS XCTest targets.
- Fixed Swift compilation issues and the native/WebKit renderer API
  mismatch.
- Replaced the blocked inline-script approach with CSP-compatible external
  scripts.
- Corrected the Zensical configuration and enabled strict documentation
  builds.

### Verification

- Repository verification: 13 checks passed.
- Renderer tests: 133 unit tests and 24 browser integration tests passed.
- Apple tests: 7 XCTest cases passed on macOS and 7 on the iOS simulator.
- Universal macOS Release build, unsigned iOS archive, and simulator launch
  passed.

### Known limitations

- Release binaries are unsigned. Users must sign them with their own Apple
  Developer credentials before distribution.
- Optional LaTeX and Pandoc integration is documented but not bundled.

See the [changelog](https://github.com/rotsl/MarkAll/blob/main/CHANGELOG.md)
for the full history.
