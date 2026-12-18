<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# PDF compilation

Choose Export → PDF Settings to select A4, Letter, Legal or Tabloid paper.
You can change the margins, switch to landscape and add page numbers.
Choose Export → PDF to save the rendered view. Check page breaks in the
saved file, especially around long tables and figures. PDF export uses a
light background regardless of the editor theme. It keeps a figure together
when it fits on a page.

For a single illustration, choose **Export → SVG** or **Export → PNG**.
MarkAll exports the first visible plot, diagram, timeline or image in reading
order. If the document contains only equations, it exports the first
rendered SVG equation. A photograph embedded in an SVG keeps its original
pixel resolution.

On macOS, the printer button opens the system print dialog in Live Preview
and Split.

For a separate typesetting workflow, export Typst or LaTeX source. Check
the converted file before compiling it with a separately installed tool.


    markall export paper.ma --format typst --out paper.typ
    markall export paper.ma --format latex --out paper.tex
