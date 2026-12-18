---
markall: 1.0
title: TR-07. Reducing the cost of a workspace scan
author: Field methods group
date: 2026-12-18
columns: 1
---

# TR-07. Reducing the cost of a workspace scan

Field methods group · 2026-12-18

## Executive summary

A simulated benchmark of 1,000 notes suggests that reusing unchanged entries reduces a typical rescan from 840 ms to 120 ms. Keep a full scan available for recovery. Before deployment, compare every link in both indexes.

## 1. Scope

The fixture contains 900 notes with no links and 100 notes with ten outgoing links each. In each trial an editor changes ten files. The benchmark excludes the first scan and file downloads.

## 2. Design

~~~mermaid
graph LR
  A[Enumerate files] --> B[Identify changes]
  B --> C[Parse changed notes]
  C --> D[Resolve links]
  D --> E[Swap index]
~~~

Build the replacement index in memory. If parsing fails, keep the previous revision visible and report the affected path.

## 3. Performance

| Trial | Full scan (ms) | Incremental scan (ms) |
| --- | --- | --- |
| 1 | 810 | 110 |
| 2 | 840 | 120 |
| 3 | 870 | 140 |

The ratio of median times is 7. Storage latency and filesystem notifications may change the result on a real machine.

## 4. Acceptance criteria

- [ ] Confirm that renaming a note updates incoming links.
- [ ] Compare the sorted edge lists after deletion and restoration.
- [ ] Cancel a scan halfway through and check that the previous index remains usable.

## Appendix A. Reproduction

Create the fixture with a fixed seed of 17. Record hardware, operating system and filesystem. Run one warm-up pass before timing each method.

## Appendix B. Recovery

Disable incremental scanning, discard the derived index and reopen the folder. Compare document and edge counts with the saved baseline.
