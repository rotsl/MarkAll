<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

<img align="right" src="Resources/Branding/MarkAllLogo.png" width="72" alt="MarkAll logo">

# MarkAll

[![Documentation](https://img.shields.io/badge/Documentation-0.2.0-2563eb?style=flat-square)](https://rotsl.automatorpi.uk/MarkAll/)
[![crates.io](https://img.shields.io/crates/v/markall-macos?label=crates.io&style=flat-square)](https://crates.io/crates/markall-macos)
[![Homebrew](https://img.shields.io/badge/Homebrew-rotsl%2Ftap-2563eb?style=flat-square)](https://github.com/rotsl/homebrew-tap#markall-for-apple-silicon)
[![Platforms](https://img.shields.io/badge/Platforms-macOS%20%C2%B7%20iOS%20%C2%B7%20iPadOS-2563eb?style=flat-square)](https://rotsl.automatorpi.uk/MarkAll/installation/)
[![License](https://img.shields.io/badge/License-Apache%202.0-2563eb?style=flat-square)](https://github.com/rotsl/MarkAll/blob/main/LICENSE)

> Everything in plain text. All because I wanted  .𐌌𐌀 own  extension 🥲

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
Choose **Example** to try a live plot. The full editor includes the workspace graph and export tools. Run `markall-macos --lightweight` for the simpler interface in the animation.

### Cargo

For [Cargo](https://crates.io/crates/markall-macos), install Xcode, Rust 1.85 or later and Node.js 20 or later with npm. The prebuilt Mac app includes everything it needs.

```sh
cargo install --locked markall-macos --version 0.2.0
markall-macos
```

### Homebrew

The [rotsl tap](https://github.com/rotsl/homebrew-tap) defines two packages
for the same editor.

| Package | Install command | Direct download (0.2.0) |
| --- | --- | --- |
| [Finder app](https://github.com/rotsl/homebrew-tap/blob/main/Casks/markall-rust.rb) | `brew install --cask rotsl/tap/markall-rust` | [App ZIP](https://rotsl.automatorpi.uk/MarkAll/downloads/markall-macos-0.2.0-arm64.zip) |
| [Terminal launcher](https://github.com/rotsl/homebrew-tap/blob/main/Formula/markall-macos.rb) | `brew install rotsl/tap/markall-macos` | [Terminal archive](https://rotsl.automatorpi.uk/MarkAll/downloads/markall-macos-0.2.0-arm64.tar.gz) |

## Example workspace

Every distribution includes [the example workspace](Examples/00%20Start%20here.ma). Choose **Copy Examples** in the sidebar or run `markall-macos --examples "MarkAll Examples"`. Open **00 Start here.ma**. Keep the documents, media and bibliography together.

## Working with documents

- Choose Calendar to see dated events by month, week or day.
- Choose Gantt to check dependencies and the critical path.
- Open a workspace to search documents, follow backlinks and explore
  relationships between citations, headings and datasets.
- Choose **Export** to save a document in another format or share a workspace
  graph as JSON or GraphML.

MarkAll uses local files. You can work without an account or network access.

## Install MarkAll 0.2.0

Choose a [download](https://rotsl.automatorpi.uk/MarkAll/#downloads) for macOS 14 or later, iPhone or iPad running version 17 or later. The universal Mac app supports Intel and Apple silicon. The iOS device package requires signing. See the [installation guide](https://rotsl.automatorpi.uk/MarkAll/installation/).

## Working with research documents

Open Workspace Files to browse documents, data and local media. In Split
view, move a slider to recalculate a model or leave a variable undefined
to display its equation. Plot residuals, correlations and ROC curves
beside the data. Set `bibliography` and `csl` in front matter to format references offline.

Export a native MarkAll copy (.ma) to keep editable source.

## Editor suggestions and linked notes

Type three backticks to choose a block, `\lam` for lambda or `type: r` for ROC, regression and residual plots. Open **Help → Syntax glossary** to edit or hide suggestions. Try **15 Typing and media** in the example workspace.

Select a graph node to open the note in the same window. **Inspect links on tap** lets you explore connections without opening files. For images outside the workspace, select the matching file in the preview to grant access.

## Greek letters and powers

Write `lambda_1` or `\lambda_1` for λ₁ and `e^x` for eˣ. Use braces for longer scripts, as in `x^{n+1}`. Each `computed` block has its own definitions. Put a plot after the block that supplies its values. Open **17 Greek letters and powers** to compare two decay curves that use the same variable names.

## Workspace index and Apple Shortcuts

On a Mac, the full Rust editor and the DMG app can write an optional index for Codex or Claude. Open a folder, choose **Appearance → Workspace index** and turn it on. **Copy index path** gives you the path to `.markall/assistant-index.json`. You decide which assistant may read the folder and what it should edit. Turn off the index to remove the JSON. Custom skills stay in `.markall/skills/`.

In the Apple apps, open the **Shortcuts** menu to share text or run a named shortcut. **Make MarkAll Document** converts text to a `.ma` file in Shortcuts. The small and medium widgets show syntax tips and open MarkAll. Try [the worked example](Examples/18%20Workspace%20index%20and%20shortcuts.ma).

**Fund Me** opens [GitHub Sponsors](https://github.com/sponsors/rotsl) in your browser.


## Documentation

Read the [MarkAll guide](https://rotsl.automatorpi.uk/MarkAll/) or [what changed in 0.2.0](CHANGELOG.md).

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
