// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import type { SourceRange } from './types.js';

/** Computes 1-based line number for a code-unit offset. */
export function lineFor(offset: number, lineStarts: number[]): number {
  // Binary search for the largest lineStart <= offset.
  let lo = 0;
  let hi = lineStarts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (lineStarts[mid]! <= offset) lo = mid;
    else hi = mid - 1;
  }
  return lo + 1;
}

/** Precomputes the offset of the start of every line. */
export function computeLineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 0x0a) {
      starts.push(i + 1);
    } else if (ch === 0x0d) {
      // CRLF: line starts after the LF that follows.
      if (text.charCodeAt(i + 1) === 0x0a) {
        starts.push(i + 2);
        i += 1;
      } else {
        starts.push(i + 1);
      }
    }
  }
  return starts;
}

/** Builds a SourceRange from raw offsets and a precomputed line table. */
export function range(
  start: number,
  end: number,
  lineStarts: number[],
): SourceRange {
  return {
    start,
    end,
    startLine: lineFor(start, lineStarts),
    endLine: lineFor(Math.max(start, end - 1), lineStarts),
  };
}

/** Normalises a string by collapsing runs of whitespace. */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
