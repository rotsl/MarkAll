// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import type { Block, Document } from './types.js';

/** Serialise a Document back to MarkAll source. By default preserves raw text. */
export function stringify(doc: Document): string {
  // Identity: emit the original source. Round-trip preservation is the
  // contract; visual edits go through targeted patches, not full re-serialise.
  return doc.source;
}

/** Re-serialise a block list from scratch (used by converters and tests). */
export function stringifyBlocks(blocks: Block[]): string {
  let out = '';
  for (const b of blocks) {
    out += b.raw;
    if (!out.endsWith('\n')) out += '\n';
    out += '\n';
  }
  return out;
}

/** Emit a minimal MarkAll document from front matter and a body string. */
export function emitDocument(frontmatter: Record<string, unknown> | null, body: string): string {
  let out = '';
  if (frontmatter && Object.keys(frontmatter).length > 0) {
    out += '---\n';
    out += serializeYaml(frontmatter, 0);
    out += '---\n\n';
  }
  out += body;
  if (!out.endsWith('\n')) out += '\n';
  return out;
}

function serializeYaml(value: unknown, indent: number): string {
  const pad = '  '.repeat(indent);
  if (value === null || typeof value !== 'object') {
    return `${pad}${String(value)}\n`;
  }
  if (Array.isArray(value)) {
    let out = '';
    for (const item of value) {
      out += `${pad}- ${serializeInline(item)}\n`;
    }
    return out;
  }
  let out = '';
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (v !== null && typeof v === 'object') {
      out += `${pad}${k}:\n`;
      out += serializeYaml(v, indent + 1);
    } else {
      out += `${pad}${k}: ${serializeInline(v)}\n`;
    }
  }
  return out;
}

function serializeInline(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string') {
    if (/[:\[\]{}#&*!|>'"%@`]/.test(value) || value.includes('\n')) {
      return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
    }
    return value;
  }
  return String(value);
}
