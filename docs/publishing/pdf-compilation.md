<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# PDF compilation

Choose Export → PDF Settings to select A4, Letter, Legal or Tabloid paper.
You can change the margins, switch to landscape and add page numbers.
Choose Export → PDF to save the rendered view. Check page breaks in the
saved file, especially around long tables and figures.

On macOS, the printer button opens the system print dialog in Live Preview
and Split.

For a separate typesetting workflow, export Typst or LaTeX source. Check
the converted file before compiling it with a separately installed tool.
The command line exports source files only.

    markall export paper.ma --format typst --out paper.typ
    markall export paper.ma --format latex --out paper.tex
