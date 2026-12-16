<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Frequently asked questions

## Is MarkAll free?

Yes. MarkAll is open-source under the Apache License 2.0. You can use,
modify, and redistribute it freely. Pre-built binaries are unsigned and
served directly from this site; sign them with your own Apple Developer
credentials before installing.

## Does MarkAll need an internet connection?

No. MarkAll runs entirely offline. All runtime resources are bundled
locally. The only network activity is during development (downloading build
dependencies) and during optional external tool integration you explicitly
invoke.

## Does MarkAll sync my documents to the cloud?

No. MarkAll does not implement its own cloud backend. iCloud Drive may be
used only through explicitly selected native filesystem locations; MarkAll
never uploads your documents on its own.

## Can I use MarkAll with Git?

Yes. A `.ma` file is plain UTF-8 text. Diff, merge, and version it like any
other text file. MarkAll preserves source formatting, so small edits
produce small diffs.

## Can I open my existing Markdown files?

Yes. Every CommonMark Markdown document is valid MarkAll input. Opening a
`.md` file does not change its extension or format. Use `markall convert
doc.md --to ma` to add MarkAll front matter.

## Can I open my Markwhen files?

Yes. MarkAll implements a Markwhen-compatible parser. Opening a `.mw` file
does not change its extension or format. Use `markall convert schedule.mw
--to ma` to embed the source in a `.ma` document.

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
