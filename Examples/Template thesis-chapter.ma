---
markall: 1.0
title: Chapter 3. Reconstructing gaps in sensor records
author: Field methods group
date: 2026-12-18
columns: 1
---

# Chapter 3. Reconstructing gaps in sensor records

Field methods group · 2026-12-18

## 3.1 Research question

Can a straight line fill a missing hourly reading during a rapid change in temperature? This chapter compares two estimates on a short synthetic record. Section 3.4 explains why we keep a flag on every replacement.

## 3.2 Experimental design

We hid the 10:00 observation while retaining its neighbours. The baseline repeats the last observation. Linear interpolation uses the proportion of elapsed time between observations.

$$
\widehat{y}(t)=y_a+(y_b-y_a)\frac{t-a}{b-a}
\tag{3.1}
$$

The experiment uses the original 10:00 value only for scoring.

## 3.3 Results

**Table 3.1.** Held-out reading and surrounding observations.

| Time | Temperature (°C) | Role |
| --- | --- | --- |
| 09:00 | 12 | Left endpoint |
| 10:00 | 17 | Held out |
| 11:00 | 18 | Right endpoint |

Equation (3.1) gives 15 °C. Table 3.1 shows that the absolute error falls from 5 °C for the baseline to 2 °C for interpolation.

## 3.4 Limits of the reconstruction

The endpoints in [Section 3.3](#33-results) conceal the steep rise in the first hour. A line smooths out that event. For each imputed record we store the method, both endpoints and the original missing-value flag.

## 3.5 Chapter summary

The comparison in [Section 3.2](#32-experimental-design) favours interpolation for this one gap. Chapter 4 repeats the test on gaps of one, three and six hours across different seasons.
