---
markall: 1.0
title: Decay over time
---

# Decay over time

```slider
t: 0..10 step 0.1
```

```computed
N0 = 1000
lambda = 0.05
N = N0 * exp(-lambda * t)
```

```slider
x: 0..10 step 0.1
```

```plot
function: N * exp(-lambda * x)
domain: [0,100]
range: [0,1000]
title: Remaining sample
xlabel: Time
ylabel: Count
```




# Complex Mapping: f(z) = z² + c

```slider
y: -2..2 step 0.1
```

```slider
c_re: -1..1 step 0.05
```

```slider
c_im: -1..1 step 0.05
```

```computed
z_sample_re = 1.0
out_re = (z_sample_re^2 - y^2) + c_re
out_im = (2 * z_sample_re * y) + c_im
magnitude = sqrt(out_re^2 + out_im^2)
```

```plot
function: (x^2 - y^2) + c_re
domain: [-2,2]
title: Real Part u(x,y) = Re(z² + c)
xlabel: Re(z) [x]
ylabel: Re(f(z))
```

```plot
function: (2 * x * y) + c_im
domain: [-2,2]
title: Imaginary Part v(x,y) = Im(z² + c)
xlabel: Re(z) [x]
ylabel: Im(f(z))
```
