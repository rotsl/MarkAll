<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Mathematical expressions

The expression evaluator reads formulas in computed blocks and values from
sliders. It has no access to files or the network.

## Variables

Declare variables in a `computed` block:

````
```computed
N0 = 1000
lambda = 0.05
N = N0 * exp(-lambda * t)
```
````

Reference `N` elsewhere in the document. When the user changes `t` with a
slider, every dependent variable recalculates.

## Operators and functions

- Arithmetic: `+ - * / % ^`
- Comparison: `< > <= >= == !=`
- Boolean: `&& || !`
- Conditional: `cond ? then : else`
- Functions: `abs sqrt sin cos tan asin acos atan atan2 sinh cosh tanh exp
  log log10 ln pow floor ceil round min max sign mod`
- Constants: `pi`, `e`, `tau`

## Circular references

When two variables depend on each other, the preview shows both equations.

````
```computed
a = b + 1
b = a + 1
```
````

Neither variable has a numeric result. Give one a value to evaluate the other.

## Sliders

Bind a variable to a slider:

````
```slider
t: 0..10 step 0.1
```
````

The slider sets `t`; every variable that depends on `t` recalculates.
