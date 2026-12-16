---
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
markall: 1.0
title: Experimental Research
author: Research team
bibliography: references.bib
tags: [physics, decay]
---

# Experimental Research

## Model

The decay follows the exponential law

$$
N(t) = N_0 e^{-\lambda t}
\tag{1}\label{eq:decay}
$$

where $N_0$ is the initial count and $\lambda$ is the decay constant.

## Related research

See [[08 Citations apa]] and [[05 Data tables]].

## Schedule

```markwhen
2026-01-01 / 2026-02-01: Literature review
2026-02-01 / 2026-03-15: Experiments
2026-03-15 / 2026-04-01: Analysis
2026-04-15: Submission #milestone
```

## Mathematical plot

```plot
function: exp(-x)
domain: [0, 10]
xlabel: Time (s)
ylabel: Concentration
title: Exponential decay
```

## Workflow

```mermaid
flowchart LR
    A[Research] --> B[Experiment]
    B --> C[Analysis]
    C --> A
```

## References

For a classification example, see @breiman2001.
