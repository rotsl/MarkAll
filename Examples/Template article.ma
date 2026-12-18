---
markall: 1.0
title: How long does a shaded sensor take to cool?
author: Field methods group
date: 2026-12-18
columns: 1
---

# How long does a shaded sensor take to cool?

Field methods group · 2026-12-18

## Abstract

A warm sensor can bias the first readings after deployment. In a simulated transfer from 40 °C to a 20 °C room, the error fell below 1 °C after 30 minutes. A 20-minute wait left a 2.7 °C error.

## Introduction

We asked when a technician could start logging room temperature after carrying equipment in a warm vehicle. We used Newton’s cooling model [1] and a tolerance of 1 °C.

## Methods

We held the room temperature constant and assumed a time constant of ten minutes. Here t is elapsed time in minutes.

$$
T(t)=20+20e^{-t/10}
\tag{1}
$$

For the threshold, solve the following equation.

$$
t=10\ln(20)=29.96\ \mathrm{min}
$$

## Results

~~~plot
function: 20 + 20 * exp(-x/10)
domain: [0,60]
range: [19,41]
title: Sensor temperature after transfer
xlabel: Minutes
ylabel: Temperature (C)
~~~

**Figure 1.** The curve approaches room temperature most rapidly in the first ten minutes. At 30 minutes the simulated sensor reads 20.996 °C.

| Elapsed time (min) | Reading (°C) | Error (°C) |
| --- | --- | --- |
| 0 | 40.00 | 20.00 |
| 10 | 27.36 | 7.36 |
| 20 | 22.71 | 2.71 |
| 30 | 21.00 | 1.00 |
| 40 | 20.37 | 0.37 |

## Discussion

Rounding hides the threshold crossing in the table. A technician using a display with two decimal places should wait for the next sample. Moving air could change the time constant. A field trial should measure it for each housing.

## References

1. Newton, I. (1701). Scala graduum caloris. *Philosophical Transactions*, 22, 824–829.
2. Field methods group. Simulated transfer series. Equation (1) and Table 1 in this article.
