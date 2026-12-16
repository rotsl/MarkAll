// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { dataset } from './datasets.js';
import { parseGantt } from './gantt.js';
import { schedule } from './schedule.js';
import { parse } from './parser.js';
import { parseMarkwhen } from './timeline.js';
import type { Diagnostic, FencedExtensionBlock } from './types.js';

export interface ValidationResult {
  ok: boolean;
  diagnostics: Diagnostic[];
}

/** Validate a MarkAll document. */
export function validate(source: string): ValidationResult {
  const doc = parse(source);
  const diagnostics: Diagnostic[] = [...doc.diagnostics];

  // Check fenced extension blocks for known sub-syntax errors.
  for (const block of doc.blocks) {
    if (block.kind === 'fencedExtension') {
      const ext = block as FencedExtensionBlock;
      if (ext.name === 'markwhen' || ext.name === 'timeline' || ext.name === 'calendar') {
        const mw = parseMarkwhen(ext.body);
        diagnostics.push(...mw.diagnostics);
      }
      if (ext.name==='csv' || ext.name==='json') {
        try {
          // JSON fences may also contain ordinary, non-tabular JSON.
          const value=ext.name==='json' ? JSON.parse(ext.body) : null;
          if (ext.name==='csv' || Array.isArray(value?.rows) || Array.isArray(value?.[0])) dataset(ext);
        } catch(error) {
          diagnostics.push({severity:'error',code:'dataset.invalid',message:String(error),range:ext.range});
        }
      }
      if (ext.name === 'gantt') {
        try {
          const {tasks,calendar} = parseGantt(ext.body,ext.attributes);
          const result = schedule(tasks,calendar);
          if (result.cycles.length) throw new Error('Circular task dependency');
          if (result.diagnostics.length) throw new Error(result.diagnostics.map(d=>d.message).join(', '));
        } catch(error) {
          diagnostics.push({severity:'error', code:'gantt.invalid', message:String(error),range:block.range});
        }
      }
      if (ext.name === 'plot') {
        const body = ext.body;
        if (!/function\s*:|parametric_x\s*:|dataset\s*:|data\s*:/.test(body)) {
          diagnostics.push({
            severity: 'warning',
            code: 'plot.config',
            message: 'Plot block has no function, parametric_x, or data field.',
            range: block.range,
          });
        }
      }
    }
  }

  // Warn on duplicate heading slugs within a document.
  const seen = new Map<string, number>();
  for (const block of doc.blocks) {
    if (block.kind === 'heading') {
      const count = (seen.get(block.slug) ?? 0) + 1;
      seen.set(block.slug, count);
      if (count === 2) {
        diagnostics.push({
          severity: 'warning',
          code: 'heading.duplicateSlug',
          message: `Duplicate heading anchor "#${block.slug}" makes internal links ambiguous.`,
          range: block.range,
        });
      }
    }
  }

  return {
    ok: diagnostics.every((d) => d.severity !== 'error'),
    diagnostics,
  };
}
