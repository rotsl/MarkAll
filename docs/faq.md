<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Frequently asked questions

## Is MarkAll free?

Yes. The Apache License 2.0 lets you use, modify and redistribute MarkAll. See the [installation guide](installation/index.md) for downloads and signing requirements.

## Does MarkAll need an internet connection?

No. Editing, preview and export work offline. Opening a website or running a shortcut that uses an online service may need a connection.

## Does MarkAll sync my documents to the cloud?

No. MarkAll does not implement its own cloud backend. iCloud Drive may be
used only through explicitly selected native filesystem locations; MarkAll
never uploads your documents on its own.

## Can I use MarkAll with Git?

Yes. A `.ma` file is plain UTF-8 text. Diff, merge, and version it like any
other text file. MarkAll preserves source formatting, so small edits
produce small diffs.

## Can I open my existing Markdown files?

Yes. Opening a `.md` file leaves it in Markdown format. Choose **Export → MarkAll (.ma, native)** to save a MarkAll copy.

## Can I open my Markwhen files?

Yes. Open the `.mw` file directly. Export a native copy to embed the timeline in a MarkAll document.

## Does MarkAll execute code blocks?

No. Code blocks never execute automatically. The expression evaluator for
computed documents is constrained: no filesystem, network, or arbitrary
code execution. Optional external code execution (Pandoc, LaTeX) is
explicitly user-initiated and isolated.

## Does MarkAll support LaTeX?

MarkAll supports LaTeX-style math rendering (inline and display). For full
LaTeX documents, export to LaTeX or Typst through the conversion engine,
or invoke optional external Pandoc and LaTeX/Tectonic.

## Is MarkAll accessible?

Accessibility support is limited and has not been validated across all
devices. Equations include MathML, but assistive-technology behavior depends
on the platform. See the [accessibility guide](accessibility.md) for current
limitations.

## How do I report a bug?

Open an issue at <https://github.com/rotsl/MarkAll/issues>. For security
issues, use the GitHub security advisory feature instead of a public issue.
