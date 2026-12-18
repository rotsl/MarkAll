---
markall: 1.0
title: Typing and media
bibliography: references.bib
csl: apa
macros:
  \R: \mathbb{R}
  \vec: \mathbf{#1}
---

# Typing and media

Choose **Help → Syntax glossary** to search snippets. Select an entry and edit its text or hide it. The settings apply to this device.

## Try the editor

1. On an empty line type three backticks. Select **graphviz** or **mermaid** and edit the inserted diagram.
2. Replace the citation style above with the letter n. Choose **nature** and check the citation below.
3. Inside the equation, type `\lam` or `\pmat`. Choose a suggestion, then edit the inserted expression.
4. Replace the plot type below with r and choose **roc**. The first column is a binary class and the second is a prediction score.

Fisher used measurements to distinguish groups @fisher1936.

$$
\vec{v} = \begin{pmatrix}1\\2\\3\end{pmatrix} \in \R^3,\qquad \lambda = 0.05
$$

```plot
type: precision-recall
title: Classifier on six observations
data: |
  0,0.1
  1,0.8
  0,0.3
  1,0.7
  1,0.4
  0,0.6
```

## Local images

![Three stages](assets/pipeline.svg){#fig:stages width=85% caption="Measurement, fitting and validation"}

Replace the image path with the full path of a PNG on this device. If the file is outside the workspace, choose it in the preview when prompted. Use relative paths when sharing a document.

Open [[06 Diagrams]] to compare diagram types or [[14 Signal atlas]] to explore links.
