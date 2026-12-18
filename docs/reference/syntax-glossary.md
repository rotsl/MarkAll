<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Syntax glossary

In Source or Split view, type the start of a command. Select a suggestion below the editor to insert it, then edit the text. Scroll sideways for more choices. Dismiss the row with **×** to keep what you typed.

Open **Help → Syntax glossary** to search by name or snippet. Select an entry to change its text or turn off **Show when typing**. Choose **Save**. Use **Restore default** and save to undo a change. You can also turn off suggestions for the whole editor. These preferences stay on this device.

## Blocks and metadata

Start a line with three backticks or three tildes. Type a few more letters to narrow the list. Selecting **graphviz** inserts a complete diagram, including its closing fence.

- For diagrams and page content, try `graphviz`, `mermaid`, `html` or `typst`.
- For schedules, choose `markwhen`, `timeline`, `calendar` or `gantt`.
- For data, choose `csv`, `json` or `yaml`.
- For science and charts, choose `math`, `slider`, `computed`, `plot`, `vega`, `vega-lite` or `plotly`.
- For a code listing, select a language such as Python, Swift or Rust.

In a new document choose **csl:** to add a bibliography and citation style at the top. In existing front matter, type `csl: n` for `nature`. Other choices include `apa`, `ieee`, `mla`, `chicago` and `custom.csl`. Replace the sample filename with your local style file.

## Mathematics

Type `\lam` for `\lambda` or `\pmat` for a matrix. Replace the sample entries with your own values. Commands declared under `macros:` in the current document also appear. For example, `\vec` below takes one argument.

```yaml
---
macros:
  \R: \mathbb{R}
  \vec: \mathbf{#1}
---
```

For Greek letters, type `epsilon` or `\epsilon`. Choose `Lambda` for Λ or `lambda` for λ. Add `_1` for a subscript or `^2` for a power. The **subscript** and **superscript** suggestions insert editable braces. See [Greek letters and scripts](../science/mathematics.md#greek-letters-and-scripts-in-prose).

## Plot types

Inside a `plot` block, type `type: r` to choose `roc`, `regression` or `residual`. Match the data to the plot. A ROC curve needs a binary class and a score for each observation.

The other choices are `function`, `scatter`, `line`, `bar`, `histogram`, `box`, `heatmap`, `contour`, `polar`, `parametric`, `precision-recall`, `confusion-matrix`, `density`, `ecdf`, `correlation` and `learning-curve`.

Open **15 Typing and media** in the example workspace to try these steps.
