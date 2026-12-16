---
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
markall: 1.0
title: Measurements and fitted data
---

# Measurements and fitted data

```csv {name: series}
time,value,error
1,4,0.2
2,6,0.5
3,9,0.4
```

```plot
type: scatter
dataset: series
error_bars: error
marker: square
```

```json {name: fitted}
{"columns":["time","value"],"rows":[[1,3.9],[2,6.4],[3,8.9]]}
```

```plot
type: line
dataset: fitted
```

| Sample | Condition |
| --- | --- |
| A | Control |
| B | Intervention |
