<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Gantt chart guide

Drag a bar to set its start date. Shift-drag to change its duration.

A Gantt chart shows tasks, durations, dependencies, and the critical path.
In MarkAll, Gantt data lives in a `gantt` fenced block.

## A simple Gantt

````
```gantt
A: Requirements (5d)
B: Design (10d) after A
C: Build (20d) after B
D: Release (0d) after C
```
````

Each line defines a task: `id: title (duration)` followed by an optional
`after predecessor` clause. A zero-duration task is a milestone.

## Dependencies

Write the dependency after the duration. For example,
B: Review (3d) after A:SS+2d starts the review two working days after A
starts. Separate multiple dependencies with commas.

- **Finish-to-start (FS)**: B starts after A finishes. Default.
- **Start-to-start (SS)**: B starts when A starts.
- **Finish-to-finish (FF)**: B finishes when A finishes.
- **Start-to-finish (SF)**: B finishes when A starts (rare).

Use a positive number for lag and a negative number for lead. MarkAll
counts working days.

## Working calendars

The default calendar treats Monday–Friday as working days and skips
weekends and listed holidays. Override the calendar in the block header:

````
```gantt {calendar: Mon-Fri, holidays: [2026-01-01, 2026-12-25]}
A: Long task (10d)
```
````

## Critical path

The scheduler computes the critical path and reports circular dependencies.
The preview highlights critical tasks.

## CLI

```sh
markall schedule plan.ma
```

The output is a CSV of task, start, finish, and duration, followed by the
critical path and total project duration in working days.
