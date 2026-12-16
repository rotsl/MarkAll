---
# SPDX-FileCopyrightText: 2026 Rohan R
# SPDX-License-Identifier: Apache-2.0
markall: 1.0
title: Study calendar
---

# Study calendar

```markwhen
# Phase 1
2026-12-16: Recruit #sample
2026-12-17 / 2026-12-21: Collect data
```

```timeline
2026-12-22: Review data
2026-12-23: Publish results
```

```calendar
2026-12-18T10:00:00Z: Meeting
2026-12-21: Lock dataset
```

```gantt {calendar: Mon-Fri, holidays: [2026-12-25]}
A: Design (2d) start 2026-12-16
B: Measure (4d) after A
C: Analyse (2d) after B:SS+1d
D: Report (1d) after C,B
```
