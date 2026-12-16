// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

/**
 * Minimal YAML subset parser for MarkAll front matter.
 *
 * Supports flat mappings, nested mappings via indentation, scalars
 * (string, number, boolean, null), and flow sequences [a, b, c]. This is
 * not a general YAML implementation; it covers the constructs that appear
 * in MarkAll front matter. Anything it cannot parse throws.
 */

type YamlValue = string | number | boolean | null | YamlValue[] | { [k: string]: YamlValue };

export function parseYaml(text: string): Record<string, unknown> {
  const lines = text.split(/\r?\n/);
  const root: Record<string, unknown> = {};
  parseBlock(lines, 0, 0, root);
  return root;
}

function parseBlock(
  lines: string[],
  startIdx: number,
  indent: number,
  out: Record<string, unknown>,
): number {
  let i = startIdx;
  while (i < lines.length) {
    const raw = lines[i]!;
    if (raw.trim() === '' || raw.trimStart().startsWith('#')) {
      i += 1;
      continue;
    }
    const curIndent = raw.length - raw.trimStart().length;
    if (curIndent < indent) break;
    if (curIndent > indent) {
      // Should have been consumed by a nested call.
      throw new Error(`Unexpected indentation at line ${i + 1}`);
    }
    const trimmed = raw.trim();
    const colon = trimmed.indexOf(':');
    if (colon === -1) {
      throw new Error(`Expected "key: value" at line ${i + 1}`);
    }
    const key = trimmed.slice(0, colon).trim();
    const rest = trimmed.slice(colon + 1).trim();
    if (rest === '') {
      // Nested block or sequence.
      const child: Record<string, unknown> = {};
      let childLine = i + 1;
      while (childLine < lines.length && (lines[childLine]!.trim() === '' || lines[childLine]!.trimStart().startsWith('#'))) {
        childLine += 1;
      }
      const childIndent = childLine < lines.length
        ? lines[childLine]!.length - lines[childLine]!.trimStart().length
        : indent;
      const next = childIndent > indent && !lines[childLine]!.trimStart().startsWith('-')
        ? parseBlock(lines, childLine, childIndent, child)
        : i + 1;
      if (Object.keys(child).length > 0) {
        out[key] = child;
      } else {
        // Look ahead for a sequence.
        let j = i + 1;
        const seq: YamlValue[] = [];
        while (j < lines.length) {
          const seqRaw = lines[j]!;
          if (seqRaw.trim() === '') {
            j += 1;
            continue;
          }
          const seqIndent = seqRaw.length - seqRaw.trimStart().length;
          if (seqIndent < indent) break;
          if (seqIndent !== indent) break;
          if (!seqRaw.trimStart().startsWith('-')) break;
          const item = seqRaw.trimStart().slice(1).trim();
          seq.push(coerce(item));
          j += 1;
        }
        if (seq.length > 0) {
          out[key] = seq;
          i = j;
          continue;
        }
        out[key] = null;
      }
      i = next;
      continue;
    }
    out[key] = coerce(rest);
    i += 1;
  }
  return i;
}

function coerce(raw: string): YamlValue {
  if (raw === 'null' || raw === '~') return null;
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (raw.startsWith('[') && raw.endsWith(']')) {
    const inner = raw.slice(1, -1).trim();
    if (inner === '') return [];
    return inner.split(',').map((s) => coerce(s.trim()) as YamlValue);
  }
  if (raw.startsWith('"') && raw.endsWith('"')) {
    return raw.slice(1, -1).replace(/\\"/g, '"');
  }
  if (raw.startsWith("'") && raw.endsWith("'")) {
    return raw.slice(1, -1).replace(/''/g, "'");
  }
  // Preserve dotted version-like values (e.g. "1.0", "2.5.3") as strings so
  // format-version fields survive a round trip.
  if (/^\d+\.\d+(\.\d+)*$/.test(raw)) return raw;
  if (/^-?\d+$/.test(raw)) return Number.parseInt(raw, 10);
  if (/^-?\d+\.\d+$/.test(raw)) return Number.parseFloat(raw);
  return raw;
}
