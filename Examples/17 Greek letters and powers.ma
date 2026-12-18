---
markall: 1.0
title: Greek letters and powers
---

# Greek letters and powers

A water molecule is H_2O. The area of a square is x^2. Exponential growth follows e^x.

Compare lambda_1, \lambda_1 and λ_1. For longer labels try \epsilon_{max}, λ_i^2 and x^{n+1}. Inline code keeps the original spelling, as in `lambda_1`.

## The Greek alphabet

alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega

Alpha Beta Gamma Delta Epsilon Zeta Eta Theta Iota Kappa Lambda Mu Nu Xi Omicron Pi Rho Sigma Tau Upsilon Phi Chi Psi Omega

## Two independent decay models

The first sample decays slowly. Its half-life is about 6.93 days.

```computed
lambda_1 = 0.1
halfLife = log(2) / lambda_1
```

```plot
type: function
function: exp(-lambda_1 * x)
domain: [0, 20]
range: [0, 1]
xlabel: Time (days)
ylabel: Remaining fraction
```

The second sample has a half-life of about 1.39 days. Change its rate and compare the curves.

```computed
\lambda_1 = 0.5
halfLife = log(2) / λ_1
```

```plot
type: function
function: exp(-\lambda_1 * x)
domain: [0, 20]
range: [0, 1]
xlabel: Time (days)
ylabel: Remaining fraction
```

## Symbols without values

This block has no rate of its own. The last line stays symbolic.

```computed
\epsilon
lambda
lambda
N = exp(-lambda_1 * t)
```

```math
\epsilon_i = y_i - \hat{y}_i,\qquad N(t) = N_0 e^{-\lambda_1 t}
```

