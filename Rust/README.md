<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# MarkAll for Apple silicon

MarkAll runs on M-series Macs with macOS 14 or later. The Rust launcher
uses the same SwiftUI editor and offline WebKit renderer as the Apple apps.
It opens in Split view.

```sh
markall-macos
markall-macos "MarkAll Examples"
markall-macos --examples "MarkAll Examples"
```

Choose **Workspace** to open a folder. Type part of a name in **Filter files** and select a file to open it in the same window. Use **Open** for a single document.

Choose **Example** for a live model. The slider strip below the editor controls the plots. For the full collection, choose **Copy Examples** and select a parent folder. MarkAll opens the new workspace at **00 Start here.ma**. If the folder already exists, MarkAll creates a numbered copy.

In **13 Interactive curves**,
move t to change the decay curve. Move x to read a point on each curve.
A line containing `<!-- pagebreak -->` starts a new slider scope.

Choose **Graph** and search for **Signal atlas**. Select a note to open it in the same window. Choose **Inspect links on tap** to explore incoming and outgoing links.
The export menu includes PDF, SVG, PNG and portable packages.

The [README animation](https://github.com/rotsl/MarkAll#readme) shows the original AppKit interface. Run `markall-macos --lightweight` from the Rust folder to open that version. It supports the smaller Rust plot engine used by `--inspect`. For the graph, full renderer and export tools, run `markall-macos` without a flag.

MarkAll works locally. It sends no analytics or document data and makes
no update checks. **Fund Me** opens [rotsl on GitHub Sponsors](https://github.com/sponsors/rotsl)
in your browser when you choose it.

## Install 0.2.0

Choose `brew install --cask rotsl/tap/markall-rust` for the Mac app or `brew install rotsl/tap/markall-macos` for the command line.

For Cargo, install Xcode, Rust 1.85 or later and Node.js 20 or later with npm. Run `cargo install --locked markall-macos --version 0.2.0`.

## Editor suggestions and linked notes

Type three backticks to choose a block, `\lam` for lambda or `type: r` for ROC, regression and residual plots. Open **Help → Syntax glossary** to edit or hide suggestions. Try **15 Typing and media** in the example workspace.

Select a graph node to open the note in the same window. **Inspect links on tap** lets you explore connections without opening files. For images outside the workspace, select the matching file in the preview to grant access.

## Greek letters and powers

Write `lambda_1` or `\lambda_1` for λ₁ and `e^x` for eˣ. Use braces for longer scripts, as in `x^{n+1}`. Each `computed` block has its own definitions. Put a plot after the block that supplies its values. Open **17 Greek letters and powers** to compare two decay curves that use the same variable names.

## Finding files and commands

Use **Notes** to show just the documents you can edit. **All** brings the other files back. Right-click a file to reveal it in Finder. Press Shift-Command-P for commands. In a blank document, **Try a live curve** inserts a sine plot with a frequency slider. The header and file list respect Reduce Motion.

## Optional workspace index

In the full editor, open a workspace and choose **Appearance → Workspace index**. Turn it on to create `.markall/assistant-index.json`. Use **Copy index path** to tell Codex or Claude where to start. The assistant needs access to the folder.

Put Markdown instructions in **Open skills folder**. Choose **Refresh** after adding, renaming or removing files. Turning off the index removes the JSON and leaves your skills intact. MarkAll runs no assistant. See **18 Workspace index and shortcuts** for a practice task.
