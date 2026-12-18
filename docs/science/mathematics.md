<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Scientific mathematics

MarkAll renders LaTeX-style mathematics offline. The native preview uses
MathJax SVG; exported HTML and documents with front-matter macros use KaTeX
MathML. No remote fonts, scripts, or services are required.

## Greek letters and scripts in prose

Use the name, a TeX command or the character itself. All 24 Greek letters have lowercase and uppercase forms. Capitalise the first letter to select uppercase. Put literal examples in backticks.

| Source | Preview |
| --- | --- |
| `lambda_1`, `\lambda_1` or `λ_1` | λ₁ |
| `\epsilon` and `Epsilon` | ε and Ε |
| `H_2O` | H₂O |
| `e^x` | eˣ |
| `x^{n+1}` | xⁿ⁺¹ |
| `lambda_i^2` | λᵢ² |

Use braces around a group, such as `\epsilon_{max}`. For stacked fractions, matrices or nested scripts, use [inline or display math](#inline-and-display-math).

Open **17 Greek letters and powers** in the example workspace for both alphabets and two independent decay models.

## Inline and display math

```markdown
The decay follows $N(t) = N_0 e^{-\lambda t}$.

$$
\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$
```

Inline math uses single dollar signs. Display math uses double dollar signs
or a fenced `math` block. The native preview also accepts `\(...\)` and
`\[...\]` delimiters.

## Environments

Common environments include `align`, `cases`, `matrix`, `pmatrix`, and
`bmatrix`. Supported commands can differ between MathJax and KaTeX.

```markdown
$$
\begin{align}
a &= b + c \\
d &= e + f
\end{align}
\tag{1}\label{eq:system}
$$

Cross-equation references are not guaranteed across independent equations.
```

## Macros

String-valued custom macros can be declared in front matter:

```yaml
---
macros:
  \R: \mathbb{R}
  \vec: \mathbf{#1}
---
```

![Vector and real number macros beside the rendered equations in Split view](../assets/screenshots/macros.png)

## Current limitations

The app currently has no equation context menu, copy-as-image action, or
equation export. Assistive technology behavior depends on the platform and
has not been separately validated for every supported device.
