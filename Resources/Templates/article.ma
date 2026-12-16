---
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
markall: 1.0
title: {{title}}
author: {{author}}
date: {{date}}
bibliography: references.bib
---

# {{title}}

{{author}}

{{date}}

## Abstract

Write your abstract here. State the problem, the method, the principal
result, and the implication.

## Introduction

Introduce the problem. Cite prior work with @key citations.

## Method

Describe the method. Use numbered equations:

$$
y = mx + b
\tag{1}\label{eq:line}
$$

Reference equations with \ref{eq:line}.

## Results

Present results. Add figures with captions:

![Result figure](assets/figure1.png){#fig:result caption="Figure 1: Result"}

Figure \ref{fig:result} shows the result.

## Discussion

Discuss the result.

## References

The bibliography from `references.bib` is rendered here.
