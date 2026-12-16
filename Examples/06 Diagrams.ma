---
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
markall: 1.0
title: Analysis pipeline
mermaid_font: Georgia
mermaid_size: 18
mermaid_color: "#005577"
graphviz_font: Helvetica
graphviz_color: "#883300"
graphviz_size: 15
html_color: "#225588"
html_size: 18
caption_font: Georgia
caption_size: 16
caption_color: "#663399"
number_color: "#008866"
number_size: 17
figure_numbering: true
---

# Analysis pipeline

```mermaid
flowchart LR
 A[Measure] --> B[Clean] --> C[Fit]
```

```graphviz
digraph Study { rankdir=LR; Cohort -> Training; Cohort -> Validation; Training -> Model; Model -> Validation; }
```

```html
<section><h2>Notes</h2><p>Use the validation split only once.</p></section>
```

![Pipeline](assets/pipeline.svg){#fig:workflow width=75% caption="Study workflow"}

See Figure \ref{fig:workflow}.
