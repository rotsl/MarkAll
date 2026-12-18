<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Scientific plotting

A `plot` block renders a scientific figure from a small configuration
language. The renderer is vector-only: SVG and PDF exports stay vector.

## A function plot

````
```plot
function: exp(-x) * sin(x)
domain: [0, 10]
xlabel: Time (s)
ylabel: Amplitude
title: Damped oscillation
```
````

## Interactive curves

Open **13 Interactive curves** from the examples. Move **t** from 0 to 10.
The starting population falls from 1,000 to about 607. The axes keep their
scale unless the data exceed the current limits. Set `range: [0, 1000]`
to keep the vertical limits fixed.

A slider called **x** places a marker on each function whose domain includes
the selected value. At x = 1, change **y** to rotate the imaginary line.
Move **c_re** to shift the parabola and **c_im** to shift the line.

A plot uses the nearest preceding `computed` block in its slider group. Put each model and its plot together. **17 Greek letters and powers** compares two decay rates named `lambda_1` on one page.

## Plot types

- `function` — a single mathematical function over a domain.
- `parametric` — `parametric_x` and `parametric_y` over a parameter `t`.
- `scatter`, `line`, `bar`, `histogram`, `box` — from inline CSV data or a
  referenced dataset.
- `heatmap`, `contour` — from gridded data.
- `polar` — polar coordinates.

## Comparing models

Use `roc` or `precision-recall` with the observed class (0 or 1) in the
first column and the model score in the second.

````
```plot
type: roc
data: |
  0,0.1
  1,0.8
  0,0.6
  1,0.4
```
````

For `confusion-matrix`, supply a square table of counts. For `correlation`,
put each numeric variable in its own column. Use `learning-curve` for
measurements over successive training steps.

Choose `regression` to fit a line to paired observations or `residual` to
inspect the errors. Use `density` and `ecdf` to explore a distribution.

## Configuration fields

| Field | Purpose |
| --- | --- |
| `function` | Expression in `x` for function plots. |
| `parametric_x`, `parametric_y` | Expressions in `t` for parametric plots. |
| `domain` | `[lo, hi]` for the x axis. |
| `range` | `[lo, hi]` for the y axis. |
| `xlabel`, `ylabel` | Axis labels. |
| `title` | Plot title. |
| `samples` | Number of sample points (default 200). |
| `log_x`, `log_y` | `true` for logarithmic axes. |
| `data` | Inline CSV data. |
| `error_bars` | Column name for error bars. |
| `color` | Hex colour, e.g. `#1f77b4`. |
| `marker` | `circle`, `square`, `triangle`, `cross`, `none`. |

## Inline data

```
```plot
type: scatter
data: |
  1,2
  2,3.5
  3,4.1
  4,5.0
xlabel: x
ylabel: y
```
```

## Export

Plots export as SVG (vector), PDF (vector), or PNG at 300, 600, or 1200
DPI. The SVG and PDF exports preserve vector paths; they are not rasterised.
