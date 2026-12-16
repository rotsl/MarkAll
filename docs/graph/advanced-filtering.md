<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Advanced graph filtering

The knowledge graph filter bar composes several filters. Each filter
narrows the visible subgraph; combining filters lets you answer specific
questions such as "which documents cite @smith2020 and were written after
June 2026?"

## Filter types

- **Node type**: document, heading, tag, citation, equation, dataset.
- **Edge type**: linksTo, referencedBy, contains, cites, relatedTo,
  dependsOn, etc.
- **Tag**: show only nodes carrying a given tag.
- **Date range**: show only documents whose front-matter date falls in the
  range.
- **Project**: show only documents whose `project:` front-matter field
  matches.
- **Directory**: show only documents in a subdirectory of the workspace.
- **Citation relationship**: show only documents that cite or are cited by
  a given key.

## Combining filters

Filters combine with AND. To find documents that cite @smith2020 and are
tagged `physics`, apply a citation filter for `smith2020` and a tag filter
for `physics`. To find orphans, apply a "no incoming linksTo" filter.

## Saving configurations

Save the current filter and layout as a named configuration. Saved
configurations appear in the sidebar and can be recalled with a click.

## Programmatic access

The `markall graph` command emits the full graph as JSON or GraphML. Pipe
it through `jq` or another tool to apply your own filters:

```sh
markall graph ./workspace --format json \
  | jq '.nodes[] | select(.type == "document") | .label'
```
