<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Citations and bibliographies

MarkAll uses BibTeX for bibliographies and the Pandoc `@key` syntax for
citations.

## Setting a bibliography

In front matter:

```yaml
---
bibliography: references.bib
---
```

Save `references.bib` beside your document.

## Citing

```markdown
The method follows @smith2020.
A parenthetical citation [-@smith2020, p. 12].
Two at once [@smith2020; @jones2021].
```

## Citation styles

Set a citation style in front matter:

```yaml
---
bibliography: references.bib
csl: apa
---
```

Change `apa` to `ieee` (also `eee`), `mla`, `chicago` or `nature` to
reformat citations and references together. Chicago uses author–date.
For a journal style, save the CSL file in your workspace and use
`csl: styles/journal.csl`. MarkAll reads the file locally.

## The citation network

Every `@key` becomes a citation node in the knowledge graph. A `cites` edge
links the citing document to the cited entry. The graph view filters by
citation relationship, so you can find every document that cites a given
entry, or every entry cited by a given document.

## Bibliography rendering

At the end of the document, a `## References` heading is replaced with the
rendered bibliography when the document is published. In Publication
preview the bibliography appears in the chosen citation style.
