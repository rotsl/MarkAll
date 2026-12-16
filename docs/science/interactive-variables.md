<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Interactive variables

Start with a `computed` block in Split view.

````
```computed
N0 = 1000
lambda = 0.05
N = N0 * exp(-lambda * t)
```
````

The preview shows the first two values and typesets the equation for `N`.
Add a slider for `t` on the same page to see the result change.

````
```slider
t: 0..100 step 1
```
````

Move the slider to 20. The population falls to about 368. Moving the
slider changes the preview and leaves the formula in your source intact.

## Connect a slider to a plot

Add this plot below the slider. The curve uses the population calculated
above as its starting value. Move `t` to change the curve.

````
```plot
type: function
function: N * exp(-lambda * x)
domain: [0, 100]
range: [0, 1000]
```
````

A slider updates plots that use its value directly or through a computed
variable. In function plots, `x` is the horizontal coordinate. Parametric
and polar plots also reserve `t` for the curve parameter.

## Run two experiments independently

Put `<!-- pagebreak -->` on a line by itself with a blank line above and
below it. Copy the example to the next page. Each copy has its own `t`,
so moving one slider leaves the other graph unchanged. Without a marker,
the whole document shares one set of variables. Screen size and print
pagination do not change these boundaries.
