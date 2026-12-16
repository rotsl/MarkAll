<!--
SPDX-FileCopyrightText: 2026 Rohan R
SPDX-License-Identifier: Apache-2.0
-->

# Command-line reference

The `markall` CLI uses the same document semantics as the application. It
runs on macOS with Node.js 20 or later.

## Commands

### `markall render <input> [--out <file>] [--title <title>]`

Render a MarkAll document to a self-contained HTML page. Reads from stdin
when `<input>` is `-` or omitted.

### `markall validate <input>`

Validate a document and print diagnostics. Exits non-zero if any error is
reported.

### `markall convert <input> --to <md|mw|html|typst|latex> [--mode preserve|compatible|rendered] [--out <file>] [--report]`

Convert between formats. `--report` prints a structured conversion report
to stderr.

### `markall export <input> --format <html|md|mw|typst|latex> [--out <file>]`

Export a document to a target format. Alias for `convert` with simpler
flags.

### `markall graph <workspace> --format <json|graphml> [--out <file>]`

Build a knowledge graph from a workspace and emit it as JSON or GraphML.

### `markall evaluate "<expression>" [--var k=v,k=v]`

Evaluate a constrained mathematical expression. Variables are passed as a
comma-separated `key=value` list.

### `markall schedule <input>`

Read a `gantt` block from a document, run the scheduling engine, and print
a CSV of task, start, finish, duration, followed by the critical path and
total project duration.

### `markall doctor`

Print the MarkAll version, the Node version, the platform, and a smoke
test of the parser, graph builder, scheduler, math evaluator, and HTML
renderer.

### `markall --version`

Print the MarkAll version.

### `markall --help`

Print the help text.

## Exit codes

- `0` — success.
- `1` — validation or evaluation error.
- `2` — invalid arguments or unsupported format.

## Local files

For a document in a subfolder, give the renderer the workspace root to
resolve absolute links or references to sibling folders.

```sh
markall render reports/study.ma --workspace .
```
