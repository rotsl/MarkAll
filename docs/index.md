<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

<img src="assets/MarkAllLogo.png" width="64" alt="">

# MarkAll

[Version 0.2.0](release-notes.md) · [Downloads](#downloads)

> Everything in plain text.

MarkAll edits plain text on macOS, iPadOS and iOS. Open a Markdown file,
a MarkAll document or a Markwhen schedule. Split view opens with your source
beside the preview. You can tick off a task or move a dated event in the
preview and see the change in the text.

The app renders equations, plots and Mermaid diagrams offline. To share a
document, export a PDF or HTML file. To send the source and local media
together, choose a portable package.

## Rust and Homebrew for Apple silicon

On an M-series Mac, try **MarkAll Rust** for split-view writing and live
function plots. Open **02 Live model** in the example workspace to move a slider.
See the [Cargo instructions and Homebrew packages](installation/macos.md#rust-and-homebrew-for-apple-silicon).

## Example workspace

[Download the MarkAll examples](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-Examples.zip)
and unzip the folder. Open it as a workspace and choose `00 Start here.ma`.
Try the live decay model, compare citation styles or explore the plot gallery.
Keep the assets, bibliography and citation style alongside the documents.

In the Mac, iPhone and iPad apps, choose **Workspace Files → Copy Examples**
to save an editable copy in a folder you choose.

## Where to start

Try [workspace indexing, Apple Shortcuts and the widget](automation.md) with **18 Workspace index and shortcuts**. In the full Rust editor, choose **Try a live curve** in a blank preview or press Shift-Command-P to find a command.

**Fund Me** opens [GitHub Sponsors](https://github.com/sponsors/rotsl).

Open the [syntax glossary](reference/syntax-glossary.md) to find a block, equation or plot type. Try **15 Typing and media** in the example workspace.

- New to MarkAll? Read the [getting started guide](getting-started.md).
- Want the file format? See the [MarkAll syntax reference](reference/markall-syntax.md).
- Exploring timeline syntax and scheduling? Start with the
  [timeline guide](timelines/timeline-guide.md).
- Using graph analysis? See the
  [knowledge graph guide](graph/knowledge-graph-guide.md).
- Converting academic documents? See [academic writing](publishing/academic-writing.md)
  and [PDF compilation](publishing/pdf-compilation.md) for current limitations.

## Downloads

Choose **Downloads · 0.2.0** at the top of any page. Each package includes the example workspace.

| Platform | Direct downloads |
| --- | --- |
| macOS · Intel and Apple silicon | [Disk image](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-macOS.dmg) · [App ZIP](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-macOS.zip) |
| iPhone and iPad | [IPA](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-iOS.ipa) · [Xcode archive](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-iOS.xcarchive.zip) · [Apple silicon simulator](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-iOS-Simulator-arm64.zip) |
| Rust · Apple silicon | [App ZIP](https://rotsl.automatorpi.uk/MarkAll/downloads/markall-macos-0.2.0-arm64.zip) · [Terminal launcher](https://rotsl.automatorpi.uk/MarkAll/downloads/markall-macos-0.2.0-arm64.tar.gz) · [Cargo source](https://rotsl.automatorpi.uk/MarkAll/downloads/markall-macos-0.2.0.crate) |
| Resources | [Example workspace](https://rotsl.automatorpi.uk/MarkAll/downloads/MarkAll-Examples.zip) · [SHA-256 checksums](https://rotsl.automatorpi.uk/MarkAll/downloads/SHA256SUMS.txt) |

The Swift builds are unsigned. See the [macOS signing guide](installation/macos-signing.md)
and [iOS signing guide](installation/ios-signing.md). The Rust app is ad hoc
signed and has no Apple notarization.

## Privacy and security

MarkAll is local-first. It does not include telemetry, analytics, tracking,
advertising, mandatory accounts, cloud APIs, remote rendering, remote fonts,
CDN dependencies, background network requests, automatic document uploads, or
external crash-reporting services. All runtime resources are bundled locally.
See the [privacy guide](privacy.md) and the [security guide](security.md) for
details.

## Licence

Copyright 2026 Rohan R. Licensed under the Apache License, Version 2.0. See
the [licence page](licence.md) and [third-party acknowledgements](third-party.md).
