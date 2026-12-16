<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Scientific datasets

MarkAll accepts tabular data in `csv` and `json` fenced blocks. Datasets
are first-class nodes in the knowledge graph: a plot that uses a dataset
creates a `usesDataset` edge.

## CSV blocks

````
```csv
time,concentration
0,1.000
1,0.905
2,0.819
3,0.741
```
````

## JSON blocks

````
```json
{
  "columns": ["time", "concentration"],
  "rows": [[0, 1.000], [1, 0.905], [2, 0.819], [3, 0.741]]
}
```
````

## Referencing a dataset in a plot

Give the dataset a name in its info string and reference it from a plot:

````
```csv {name: decay}
time,concentration
0,1.000
1,0.905
```

```plot
type: scatter
dataset: decay
xlabel: time
ylabel: concentration
```
````

The plot's `usesDataset` edge appears in the knowledge graph.

## Validation

Malformed CSV (uneven columns, non-numeric values where numbers are
expected) produces a diagnostic with line and column. MarkAll never silently
drops rows.
