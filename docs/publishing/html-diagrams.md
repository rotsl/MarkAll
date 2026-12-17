<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# HTML and diagrams

MarkAll renders sanitised HTML and several diagram formats. All HTML and
SVG is treated as untrusted input: scripts, event handlers, foreign
objects, and external references are stripped before rendering.

## Raw HTML

A raw HTML block is sanitised through an allowlist:

```markdown
<div class="callout">
  <p>Safe HTML passes through.</p>
</div>
```

Allowed tags include the standard structural and inline elements. Allowed
attributes include `href`, `src`, `alt`, `title`, `class`, `id`, and
semantic attributes. MarkAll keeps `javascript:` URLs and event handlers in
the source. The preview stores the original markup in an inert template so
opening a document cannot run its code.

## Mermaid diagrams

````
```mermaid
flowchart LR
    A[Research] --> B[Experiment]
    B --> C[Analysis]
    C --> A
```
````

Mermaid renders flowcharts, sequence diagrams, class diagrams, state
diagrams, entity-relationship diagrams, and Gantt charts.

## Graphviz

````
```graphviz
digraph G {
    A -> B;
    B -> C;
    A -> C;
}
```
````

## Fonts, colours and numbering

Add these settings to the front matter. Quote hex colours so the parser
reads the hash sign as part of the value.

```yaml
---
figure_font: Georgia
figure_size: 16
figure_color: "#183354"
mermaid_width: 640
graphviz_font: Helvetica
html_size: 18
caption_color: "#205550"
number_size: 14
figure_numbering: true
---
```

Use `_font`, `_color` and `_size` with `mermaid`, `graphviz`, `html`,
`caption` or `number` to override the figure defaults. Text sizes range
from 8 to 96 pixels. Set `figure_numbering: false` to keep just the caption.

![Diagram style settings beside the rendered analysis pipeline and notes](../assets/screenshots/diagrams.png)

## Content Security Policy

The embedded WebKit renderer applies a strict CSP:

```
default-src 'none';
script-src 'self' 'wasm-unsafe-eval';
media-src data: blob:;
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
font-src 'self';
connect-src 'none';
frame-src 'none';
object-src 'none';
base-uri 'none';
form-action 'none';
```

No remote resources are fetched. Missing local assets show a clear
placeholder rather than a broken image.
