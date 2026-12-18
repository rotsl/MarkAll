---
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
markall: 1.0
title: {{title}}
author: {{author}}
date: {{date}}
columns: 1
---

# {{title}}

{{author}} · {{date}}

## Introduction

Does a 0.50 m pendulum complete ten swings in about 14 seconds? At small angles, its period depends on length and gravitational acceleration. These practice measurements are simulated.

## Methods

1. Measure 0.500 m from the pivot to the centre of the bob.
2. Release the bob from 5° without pushing it.
3. Start the clock at the first centre crossing. Count ten returns in the same direction.
4. Repeat three times with the same observer. Record the elapsed time to 0.01 s.

## Results

| Trial | Ten swings (s) | Period (s) |
| --- | --- | --- |
| 1 | 14.18 | 1.418 |
| 2 | 14.22 | 1.422 |
| 3 | 14.20 | 1.420 |

~~~computed
L = 0.500
period = (14.18 + 14.22 + 14.20) / 30
g = 4 * 3.14159265^2 * L / period^2
~~~

$$
g = \frac{4\pi^2 L}{T^2}
$$

The mean period was 1.420 s. The corresponding acceleration was about 9.79 m/s².

## Discussion

The slowest and fastest trials differed by 0.04 s over ten swings. A consistent error in the pivot measurement would affect all three trials. Measure a second length and plot the squared period against length to test the model.

## Laboratory record

- [x] Record the release angle and length.
- [x] Preserve all three timings.
- [ ] Repeat with a light gate to estimate observer delay.
