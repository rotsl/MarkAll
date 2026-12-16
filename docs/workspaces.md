<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Local workspaces

A workspace is a folder of MarkAll documents and their assets. Open a
folder with File → Open Workspace to enable cross-document features:
the knowledge graph, backlinks, global search, and incremental indexing.

## Browse files

Choose **Workspace Files** and expand a folder to select a document.
MarkAll opens Markdown, Markwhen and native documents in Split view in
the current window. Use the Back button to return to the original document,
including an untitled draft. Edits to a workspace file save to that file.
If another app changes the file on disk, export a copy before closing to
keep your edits. Choose **Reload from disk** to discard local edits and read
the latest saved version.

Other files use a text viewer or Quick Look, depending on the format. The list skips hidden items,
symbolic links and Word documents.

Use `[Notes](../Notes.ma)` or `[Data](/Users/lee/Research/data/results.csv)`.
Both paths must resolve inside the selected folder. Encode spaces as `%20`.
A Mac absolute path will need updating if you move the folder.

## What lives in a workspace

```
Research/
├── Research.ma
├── Schedule.mw
├── Notes.md
├── references.bib
├── assets/
├── data/
├── exports/
└── .markall/
```

The `.markall/` directory holds the optional SQLite search index and graph
cache. It is never the canonical store for document content: delete it and
MarkAll rebuilds it from your documents. Index corruption cannot cause
document loss.

## Workspaces vs single files

You can open a single `.ma` file without a workspace. In that mode you get
the full editor and rendering, but no cross-document features. Opening a
folder enables everything.

## Filesystem change detection

MarkAll watches the workspace for external changes. If another editor
modifies a document, MarkAll reloads it (prompting if you have unsaved
changes). Deleted documents disappear from the graph; new documents appear.

## Security-scoped bookmarks

On macOS, opening a workspace grants MarkAll security-scoped access to
that folder. The bookmark persists across launches; you do not need to
re-grant access every time.

## iCloud Drive

An optional system-managed file provider such as iCloud Drive may be used
only through explicitly selected native filesystem locations. MarkAll does
not implement its own cloud backend.
