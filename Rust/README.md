<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# MarkAll for Apple silicon

This preview runs on M-series Macs with macOS 14 or later. Rust evaluates
the model and samples the curves. AppKit provides the editor, native scrolling
and a preview with plots drawn into CPU bitmaps.

Open a document or folder with `markall-macos`.

```sh
markall-macos ~/Research
markall-macos ~/Research/decay.ma
```

Choose **File → Copy Examples** to save the example workspace, or run
`markall-macos --examples "MarkAll Examples"` from Terminal. Choose a new
folder name to keep existing edits safe. Start with `00 Start here.ma`.

Use **Example** to try the decay model. Move the slider and watch the
half-life and curve change. The preview updates on the same page.
A line containing `<!-- pagebreak -->` starts a new scope. Sliders leave
the source unchanged.

Choose **Workspace** to browse text documents. Switching files keeps the
same window. Save with Cmd-S. If another app edits your file, use Save As
to keep both versions. Print Preview opens the macOS print panel for PDF.

The preview supports headings, inline emphasis, code, computed expressions,
sliders and function plots. More advanced blocks, including timelines and
diagrams, appear as source. Use the Swift app for the full publishing,
citation, media and export tools.

MarkAll works locally. It sends no analytics or document data and makes
no update checks. **Fund Me** opens [rotsl on GitHub Sponsors](https://github.com/sponsors/rotsl)
in your browser when you choose it.

## Install from a checkout

Install the Xcode Command Line Tools and Rust 1.85 or newer. Run this in
the directory containing this package’s Cargo.toml.

```sh
cargo install --locked --path .
```

Cargo downloads dependencies on first install. Run
`markall-macos --inspect FILE` to print the preview model locally as JSON.
