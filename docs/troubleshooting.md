<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Troubleshooting

## The application will not open on macOS

Release binaries are unsigned. Either sign the bundle with your own Apple
Developer identity (see the
[macOS signing guide](installation/macos-signing.md)) or remove the
quarantine attribute:

```sh
xattr -dr com.apple.quarantine /Applications/MarkAll.app
```

## Gatekeeper says "cannot be opened because it is from an unidentified
developer"

The bundle is unsigned and not notarised. Sign it with a Developer ID
Application certificate and submit it for notarisation, or remove its
quarantine attribute with the xattr command above.

## The iOS app will not install

Unsigned IPAs cannot be installed directly. Sign the IPA with your Apple
Developer credentials and a provisioning profile that includes your device,
then install through Xcode. See the
[iOS signing guide](installation/ios-signing.md).

## A wikilink does not resolve

Wikilinks resolve case-insensitively against the documents in the current
workspace. If the target document is outside the workspace, the link is
reported as unresolved in the graph view. Move the target into the
workspace, or open the workspace that contains it.

## The knowledge graph is empty

Open a workspace (File → Open Workspace), not a single file. Single-file
mode does not build a cross-document graph.

## A timeline event has the wrong date

Check the date format. MarkAll accepts ISO dates (`2026-01-15`), short
dates (`2026-01`), years (`2026`), ISO timestamps, and relative dates.
Other formats produce a diagnostic in the validate panel.

## PDF export fails

The quick PDF pipeline uses native WebKit printing; if it fails, check
that the document has no unclosed fenced blocks (run `markall validate`).
The Typst pipeline requires the document to compile cleanly; check the
compile panel for diagnostics.

## The CLI says "command not found"

Install the CLI, or run it directly from the repository:

```sh
node /path/to/MarkAll/Renderer/dist/cli.js doctor
```

## Performance is slow on a large workspace

The first open of a large workspace builds the search index and graph. This
is a one-time cost; subsequent opens are incremental. If the workspace is
very large (>10 000 documents), consider splitting it into smaller
workspaces.
