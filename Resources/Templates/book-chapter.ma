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

## Chapter 5. What a moving average hides

A weather station records one value per minute. A gust passes between two calm intervals. How much of the gust survives when the display averages three readings?

### 5.1 Start with the observations

| Minute | Speed (m/s) | Centred mean (m/s) |
| --- | --- | --- |
| 1 | 2 | — |
| 2 | 2 | 4 |
| 3 | 8 | 4 |
| 4 | 2 | 4 |
| 5 | 2 | — |

The original series has one sharp peak. The smoothed series has three equal values.

### 5.2 Build a window

Place the observation of interest in the middle of a three-value window. Add its neighbours and divide by three.

$$
m_i = \frac{x_{i-1}+x_i+x_{i+1}}{3}
$$

At minute three the sum is twelve. The mean is four. At minute two the same three numbers appear in a different order.

### 5.3 Treat the boundaries

The first and last readings lack one neighbour. We leave the means blank there so readers know which windows contain three observations.

### 5.4 Exercise

Change the peak to 14 m/s. Calculate the three complete windows and explain what the display loses.

**Worked answer.** Each window contains 18 m/s in total, so each mean is 6 m/s. The means reveal a stronger gust but conceal its exact minute.

### 5.5 Looking ahead

Chapter 6 compares a moving median with this average. Keep the five raw readings for that comparison.
