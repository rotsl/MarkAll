<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

<img align="right" src="Resources/Branding/MarkAllLogo.png" width="72" alt="MarkAll logo">

# MarkAll

[![CI](https://img.shields.io/github/actions/workflow/status/rotsl/MarkAll/continuous-integration.yml?branch=main&label=CI&style=flat-square)](https://github.com/rotsl/MarkAll/actions/workflows/continuous-integration.yml)
[![Documentation](https://img.shields.io/github/actions/workflow/status/rotsl/MarkAll/documentation.yml?branch=main&label=Documentation&style=flat-square)](https://rotsl.automatorpi.uk/MarkAll/)
[![crates.io](https://img.shields.io/crates/v/markall-macos?label=crates.io&style=flat-square)](https://crates.io/crates/markall-macos)
[![Homebrew](https://img.shields.io/badge/Homebrew-rotsl%2Ftap-2563eb?style=flat-square)](https://github.com/rotsl/homebrew-tap#markall-for-apple-silicon)
[![Platforms](https://img.shields.io/badge/Platforms-macOS%20%C2%B7%20iOS%20%C2%B7%20iPadOS-2563eb?style=flat-square)](https://rotsl.automatorpi.uk/MarkAll/installation/)
[![License](https://img.shields.io/badge/License-Apache%202.0-2563eb?style=flat-square)](https://github.com/rotsl/MarkAll/blob/main/LICENSE)

> Everything in plain text.

MarkAll edits plain text on macOS, iPadOS and iOS. Open a Markdown file,
a MarkAll document or a Markwhen schedule. Split view opens with your source
beside the preview. You can tick off a task or move a dated event in the
preview and see the change in the text.

The app renders equations, plots and Mermaid diagrams offline. To share a
document, export a PDF or HTML file. To send the source and local media
together, choose a portable package.

![MarkAll in action](MA.gif)

## Rust and Homebrew for Apple silicon

[MarkAll Rust](Rust/README.md) runs on M-series Macs with macOS 14 or later.
Its native AppKit editor opens the source and preview side by side. Choose
**Example** and move the slider to see the decay curve and half-life change.
Rust calculates the results locally on the CPU.

### Cargo

With Rust 1.85 or later and the Xcode Command Line Tools installed,
install [markall-macos from crates.io](https://crates.io/crates/markall-macos).

```sh
cargo install --locked markall-macos
markall-macos ~/Research
```

### Homebrew

The [rotsl tap](https://github.com/rotsl/homebrew-tap) defines two packages
for the same editor.

| Package | Install command | Direct download (0.1.0) |
| --- | --- | --- |
| [Finder app](https://github.com/rotsl/homebrew-tap/blob/main/Casks/markall-rust.rb) | `brew install --cask rotsl/tap/markall-rust` | [App ZIP](https://rotsl.automatorpi.uk/MarkAll/downloads/markall-macos-0.1.0-arm64.zip) |
| [Terminal launcher](https://github.com/rotsl/homebrew-tap/blob/main/Formula/markall-macos.rb) | `brew install rotsl/tap/markall-macos` | [Terminal archive](https://rotsl.automatorpi.uk/MarkAll/downloads/markall-macos-0.1.0-arm64.tar.gz) |

Use the Swift app for citations, diagrams, media and the full set of export formats.

## Example workspace

Open [the examples](Examples/00%20Start%20here.ma) or choose **Workspace Files → Copy Examples**
in the Swift app. In MarkAll Rust, choose **File → Copy Examples** or run
`markall-macos --examples "MarkAll Examples"`. Open `00 Start here.ma`
in the new folder. Keep the media, bibliography and citation style together.

## Working with documents

- Choose Calendar to see dated events by month, week or day.
- Choose Gantt to check dependencies and the critical path.
- Open a workspace to search documents, follow backlinks and explore
  relationships between citations, headings and datasets.
- Use the command line to validate documents, convert formats, calculate
  schedules and export workspace graphs as JSON or GraphML.

MarkAll uses local files. You can work without an account or network access.

## Supported operating systems

- macOS on Apple Silicon (Intel supported where dependencies allow).
- iPadOS.
- iOS.

The shared TypeScript rendering engine requires Node.js 20 or later; the
native shell is built with Swift, SwiftUI, AppKit/UIKit, and WebKit. See the
installation guide for details.

## Installation

Unsigned release builds will be listed on the
[releases](https://github.com/rotsl/MarkAll/releases) page when public assets
are available. Sign them with your own Apple Developer credentials before
running them. See the
[macOS installation](https://rotsl.automatorpi.uk/MarkAll/installation/macos/) and
[iOS installation](https://rotsl.automatorpi.uk/MarkAll/installation/ios/) guides.

To build from source, clone the repository and open `MarkAll.xcodeproj` in
Xcode 16 or later. Generate the Xcode project from its specification and
build the shared renderer first:

```sh
brew install xcodegen
bash scripts/build-renderer.sh
(cd App && xcodegen generate)
open App/MarkAll.xcodeproj
```

## Example usage

Render a MarkAll document to a self-contained HTML page:

```sh
markall render research.ma --out research.html
```

Validate a document and report diagnostics:

```sh
markall validate research.ma
```

Convert between formats:

```sh
markall convert research.ma --to md --out research.md --report
markall convert schedule.mw --to ma --out schedule.ma
```

Build a knowledge graph from a workspace and export it as GraphML:

```sh
markall graph ./workspace --format graphml --out graph.graphml
```

## Working with research documents

Open Workspace Files to browse documents, data and local media. In Split
view, move a slider to recalculate a model or leave a variable undefined
to display its equation. Plot residuals, correlations and ROC curves
beside the data. Set `bibliography` and `csl` in front matter to format references offline.

Export a native MarkAll copy (.ma) to keep editable source.

## Documentation

Full user-facing documentation is published at
<https://rotsl.automatorpi.uk/MarkAll/>. It distinguishes current app and CLI
capabilities from formats and engines that do not yet have a native visual
interface.

## Privacy

MarkAll is local-first. It does not include telemetry, analytics, tracking,
advertising, mandatory accounts, cloud APIs, remote rendering, remote fonts,
CDN dependencies, background network requests, automatic document uploads, or
external crash-reporting services. All runtime resources are bundled locally.
See the [privacy guide](https://rotsl.automatorpi.uk/MarkAll/privacy/) for details.

## Licence

Copyright 2026 Rohan R. Licensed under the Apache License, Version 2.0. See
[LICENSE](LICENSE) and [NOTICE](NOTICE). Third-party attributions are in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

<p align="center"><strong>Mark ALL:</strong> <em>Write. Visualise. Publish</em></p>
