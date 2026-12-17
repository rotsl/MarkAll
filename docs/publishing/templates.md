<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Publication templates

Open a blank document and choose Insert → New from Template. Pick a
template and enter the title and author. MarkAll fills in the date.

## Bundled templates

- **Article** — a single-column academic article with abstract, sections,
  figures, equations, and references.
- **Lab report** — introduction, methods, results, discussion.
- **Thesis chapter** — a chapter with numbered sections and cross-references.
- **Technical report** — executive summary, body, appendices.
- **Project proposal** — problem, approach, timeline (with a `gantt`
  block), budget.
- **Scientific poster** — multi-column layout for a printed poster.
- **Book chapter** — numbered sections, part and chapter headings.

![Project proposal template with a Gantt chart and budget table](../assets/screenshots/proposal.png)

## Custom templates

Drop a `.ma` file into `~/Library/Application Support/MarkAll/Templates/`
to make it appear in the New from Template picker. The file's front matter
`title` field is used as the template name.

## Template variables

A template may include `{{title}}`, `{{author}}`, and `{{date}}`
placeholders. MarkAll fills them in when you create a document from the
template.
