<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Backlinks and relationships

A backlink is a reverse wikilink: if document A links to document B, then
A is a backlink of B. MarkAll computes backlinks automatically and shows
them in the backlinks inspector.

## Wikilinks

```markdown
See [[Literature Review]] for background.
```

MarkAll resolves wikilinks case-insensitively against the documents in the
current workspace. An alias is supported with a pipe:

```markdown
[[Experimental Results|the results]] show ...
```

## Backlinks inspector

Open the inspector sidebar and choose the Backlinks tab. Every document
that links to the current document is listed, with the surrounding sentence
for context. Click a backlink to open that document.

## Typed relationships

Beyond implicit wikilinks, you can declare typed relationships in a
`relationships` front-matter field:

```yaml
---
relationships:
  - target: "[[Methodology]]"
    type: dependsOn
  - target: "[[Dataset A]]"
    type: usesDataset
---
```

Supported types include `linksTo`, `referencedBy`, `contains`, `relatedTo`,
`dependsOn`, `blocks`, `supports`, `contradicts`, `cites`, `derivedFrom`,
`usesDataset`, `usesEquation`, `partOfProject`, `occursBefore`,
`occursAfter`, `sameConcept`. Custom types are accepted and preserved.

## Inferred vs explicit

Inferred relationships (shared tags, similarity) are visually distinct from
explicit ones. Inferred edges never become permanent document links: they
are recomputed from the source on every build.
