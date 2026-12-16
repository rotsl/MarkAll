---
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
markall: 1.0
title: Decay over time
---

# Decay over time

```slider
t: 0..10 step 0.1
```

```computed
N0 = 1000
lambda = 0.05
N = N0 * exp(-lambda * t)
```

```plot
function: N * exp(-lambda * x)
domain: [0,100]
range: [0,1000]
title: Remaining sample
xlabel: Time
ylabel: Count
```
