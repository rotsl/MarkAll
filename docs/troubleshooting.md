<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Troubleshooting

## The application will not open on macOS

Check the [Mac installation guide](installation/macos.md) and [opening a Mac download](installation/macos-signing.md). Use the universal Mac app on Intel. The Rust app requires Apple silicon.

## The iOS app will not install

The IPA requires signing for your device. The simulator ZIP runs on a Mac. See [iPhone and iPad installation](installation/ios.md).

## A wikilink does not resolve

Wikilinks resolve case-insensitively against the documents in the current
workspace. If the target document is outside the workspace, the link is
reported as unresolved in the graph view. Move the target into the
workspace, or open the workspace that contains it.

## The knowledge graph is empty

Open a workspace (File → Open Workspace), not a single file. Single-file
mode does not build a cross-document graph. Open the example workspace,
choose **Graph** and search for **Field network**. Select a node to see its
incoming and outgoing links. Select **Details** for backlinks or **Open** to edit the note. **Expand Labels** opens a scrollable view with document titles.
Use **Fit Graph** to return to the overview.

## A timeline event has the wrong date

Check the date format. MarkAll accepts ISO dates (`2026-01-15`), short
dates (`2026-01`), years (`2026`), ISO timestamps, and relative dates.
Other formats produce a diagnostic in the validate panel.

## PDF export fails

Check the live preview for unclosed blocks. If a figure is missing, check that its file is accessible before exporting. For long documents, try exporting a shorter section to isolate the problem.

## A large workspace opens slowly

MarkAll reads the documents in a folder to draw the graph. Try opening a smaller folder containing just the notes you need.

## An image outside the workspace is missing

Check the filename and extension. For an absolute path, select **Choose file to preview** in the preview and grant access to that file. If the image is on another device, copy it to Files first. A relative link such as `![Pipeline](assets/pipeline.svg)` travels with the workspace.

## An assistant cannot find a document

Open the correct workspace on your Mac and choose **Appearance → Workspace index → Refresh**. Copy the path again and check which folder the assistant can access. The [workspace index](automation.md) skips hidden files and symbolic links.

## Shortcuts cannot receive a document

Check the shortcut name and make sure it accepts text. For long source files, save the document and use **Share saved file**. The command symbol opens the command palette in the Rust editor. Use the Apple app for Shortcuts.
