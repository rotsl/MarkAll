<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Knowledge graph guide

Open a workspace and choose Graph. Drag document names to rearrange
the graph. Select a document to inspect its backlinks and outgoing links.

Choose Explore Relationships to search by name, path or tag. Use the
two menus to narrow the results by node type and relationship. Expand a
result to see both ends of each connection.

## Export

```sh
markall graph ./workspace --format graphml --out graph.graphml
markall graph ./workspace --format json --out graph.json
```

In the app, choose Export → GraphML or Graph.JSON to save the full
workspace graph. JSON on its own exports a table or dataset.
