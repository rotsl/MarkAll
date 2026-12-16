<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Data ownership and portability

Your documents are ordinary files on disk. MarkAll does not lock them in a
database, a proprietary format, or a cloud account.

## Plain text

A `.ma` file is plain text in UTF-8. You can open it in any text editor,
version it with Git, diff it, grep it, and back it up with any tool. If
MarkAll disappears tomorrow, your documents remain readable.

## No lock-in

- No proprietary database.
- No mandatory cloud account.
- No remote-only features.
- No telemetry or analytics.
- No automatic uploads.

## Portability

- Convert to `.md` or `.mw` with `markall convert`.
- Export to HTML, PDF, Typst, or LaTeX with `markall export`.
- Export the knowledge graph as JSON or GraphML.
- Export timelines as ICS for calendar apps.
- Package a document and its assets as `.mapack`.

## Deleting MarkAll

Drag the application to the Trash. Your documents stay where you put them.
Optional caches live in macOS's app-specific container and in the `.markall/`
directory next to your workspaces. Remove those for a clean uninstall; they
will be rebuilt if you reinstall.
