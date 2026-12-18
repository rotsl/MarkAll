---
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
markall: 1.0
title: {{title}}
author: {{author}}
date: {{date}}
columns: 3
---

# {{title}}

{{author}} · {{date}}

## Question

How much cooler is grass than paving under the same midday conditions?

**Main finding.** Grass averaged 8 °C cooler than paving in this simulated three-day comparison.

## Field design

Measure three adjacent surfaces at noon. Use the same infrared thermometer and viewing angle. Record the surface condition and shading before each reading.

## Observations

| Day | Grass | Soil | Paving |
| --- | --- | --- | --- |
| 1 | 24 | 28 | 32 |
| 2 | 25 | 30 | 34 |
| 3 | 26 | 29 | 33 |

All temperatures are in °C.

## Mean surface temperature

~~~plot
type: bar
title: Noon temperatures
xlabel: Surface code
ylabel: Degrees C
data: |
  1,25
  2,29
  3,33
~~~

**Figure 1.** Codes 1, 2 and 3 represent grass, soil and paving.

## Interpretation

Moisture may explain part of the difference. A follow-up experiment should compare wet and dry plots on each surface.

## Data and credits

The table contains the complete teaching dataset. Open Publication Preview and select landscape paper for a three-column print.
