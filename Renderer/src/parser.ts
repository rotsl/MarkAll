// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import {
  computeLineStarts,
  range,
  slugify,
} from './sourceMap.js';
import {
  isRecognizedExtension,
  type Block,
  type BlockquoteBlock,
  type CalloutBlock,
  type CodeFencedBlock,
  type DefinitionListBlock,
  type Diagnostic,
  type Document,
  type FencedExtensionBlock,
  type FrontmatterBlock,
  type HeadingBlock,
  type HtmlBlock,
  type InlineNode,
  type ListBlock,
  type ListItem,
  type MathBlockNode,
  type ParagraphBlock,
  type TableBlock,
  type ThematicBreakBlock,
} from './types.js';
import { parseYaml } from './yaml.js';

const FENCE_CANDIDATES = /^(\s*)(`{3,}|~{3,})\s*(.*)$/;
const HEADING_RE = /^(\s*)(#{1,6})\s+(.*?)(?:\s+#+\s*)?$/;
const THEMATIC_RE = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;
const TASK_RE = /^\s*[-*+]\s+\[( |x|X)\]\s+(.*)$/;
const UNORDERED_RE = /^(\s*)([-*+])\s+(.*)$/;
const ORDERED_RE = /^(\s*)(\d+)([.)])\s+(.*)$/;
const TABLE_ROW_RE = /^\s*\|(.+)\|\s*$/;
const TABLE_SEP_RE = /^\s*\|?(\s*:?[-]+:?\s*\|)+\s*:?[-]*:?\s*\|?\s*$/;
const BLOCKQUOTE_RE = /^(\s*)(>\s?)(.*)$/;
const DEFINITION_RE = /^(\s*)(.+?)\s*:\s*$/;
const DEFINITION_DESC_RE = /^(\s*):(\s+.*)?$/;
const MATH_BLOCK_OPEN_RE = /^\s*\$\$\s*(.*)$/;
const CALLOUT_RE = /^(\s*>)+\s*\[!(\w+)\](-|\+)?\s*(.*)$/i;
const FRONTMATTER_DELIM = /^---\s*$/;

export interface ParseOptions {
  /** Whether to parse wikilinks and citations inline. Default true. */
  parseInlineExtensions?: boolean;
}

/** Parses MarkAll source text into a document model with source ranges. */
export function parse(source: string, _options: ParseOptions = {}): Document {
  const lineStarts = computeLineStarts(source);
  const diagnostics: Diagnostic[] = [];
  const blocks: Block[] = [];

  // Normalise lone CR to LF for line-based scanning. We keep the original
  // source text so that round-trip preservation works byte-for-byte.
  const lines = splitLines(source);
  let i = 0;

  // Front matter: an opening --- on the first non-empty line, a closing ---.
  if (lines.length > 0 && FRONTMATTER_DELIM.test(lines[0]!.trim())) {
    const closeIdx = findFrontmatterClose(lines);
    if (closeIdx > 0) {
      const startOffset = 0;
      const endOffset = lineEndOffset(source, lineStarts, closeIdx);
      const raw = source.slice(startOffset, endOffset);
      const yamlText = lines.slice(1, closeIdx).join('\n');
      let data: Record<string, unknown> = {};
      let declaredVersion = false;
      try {
        data = parseYaml(yamlText);
        declaredVersion = Object.keys(data).some(
          (k) => k.toLowerCase() === 'markall',
        );
      } catch (err) {
        diagnostics.push({
          severity: 'warning',
          code: 'frontmatter.yaml',
          message: `Front matter YAML could not be parsed: ${(err as Error).message}`,
          range: range(startOffset, endOffset, lineStarts),
        });
      }
      const fm: FrontmatterBlock = {
        kind: 'frontmatter',
        range: range(startOffset, endOffset, lineStarts),
        raw,
        data,
        declaredVersion,
      };
      blocks.push(fm);
      i = closeIdx + 1;
    } else {
      diagnostics.push({
        severity: 'warning',
        code: 'frontmatter.unclosed',
        message: 'Front matter opened with --- but never closed.',
        range: range(0, source.length, lineStarts),
      });
      i = 1;
    }
  }

  while (i < lines.length) {
    const line = lines[i]!;
    if (line.trim() === '') {
      i += 1;
      continue;
    }

    // Fenced code or extension block.
    const fence = FENCE_CANDIDATES.exec(line);
    if (fence) {
      const block = parseFenced(lines, i, lineStarts, source, diagnostics);
      if (block) {
        blocks.push(block);
        i = block.range.endLine;
        continue;
      }
    }

    // Math block ($$...$$).
    if (MATH_BLOCK_OPEN_RE.test(line.trim())) {
      const block = parseMathBlock(lines, i, lineStarts, source);
      if (block) {
        blocks.push(block);
        i = block.range.endLine;
        continue;
      }
    }

    // Heading.
    const heading = HEADING_RE.exec(line);
    if (heading) {
      const startOffset = lineStarts[i]!;
      const endOffset = lineEndOffset(source, lineStarts, i);
      const headingText = heading[3] ?? '';
      const label = /\s+\{#([\w:.-]+)\}\s*$/.exec(headingText);
      const text = label ? headingText.slice(0,label.index) : headingText;
      blocks.push({
        kind: 'heading',
        range: range(startOffset, endOffset, lineStarts),
        raw: source.slice(startOffset, endOffset),
        level: (heading[2] ?? '#').length,
        inlines: parseInline(text),
        slug: label?.[1] ?? slugify(stripInline(text)),
      } satisfies HeadingBlock);
      i += 1;
      continue;
    }

    // Thematic break.
    if (THEMATIC_RE.test(line)) {
      const startOffset = lineStarts[i]!;
      const endOffset = lineEndOffset(source, lineStarts, i);
      blocks.push({
        kind: 'thematicBreak',
        range: range(startOffset, endOffset, lineStarts),
        raw: source.slice(startOffset, endOffset),
      } satisfies ThematicBreakBlock);
      i += 1;
      continue;
    }

    // Blockquote, possibly with a callout.
    if (BLOCKQUOTE_RE.test(line)) {
      const block = parseBlockquote(lines, i, lineStarts, source);
      blocks.push(block);
      i = block.range.endLine;
      continue;
    }

    // Table.
    if (TABLE_ROW_RE.test(line) && i + 1 < lines.length && TABLE_SEP_RE.test(lines[i + 1]!)) {
      const block = parseTable(lines, i, lineStarts, source);
      blocks.push(block);
      i = block.range.endLine;
      continue;
    }

    // Task list or regular list.
    if (TASK_RE.test(line) || UNORDERED_RE.test(line) || ORDERED_RE.test(line)) {
      const block = parseList(lines, i, lineStarts, source);
      blocks.push(block);
      i = block.range.endLine;
      continue;
    }

    // Definition list: a line ending with ":" followed by ": description".
    if (DEFINITION_RE.test(line) && i + 1 < lines.length && DEFINITION_DESC_RE.test(lines[i + 1]!)) {
      const block = parseDefinitionList(lines, i, lineStarts, source);
      blocks.push(block);
      i = block.range.endLine;
      continue;
    }

    // HTML block: a line starting with <.
    if (/^\s*</.test(line) && !isParagraphContinuation(blocks)) {
      const block = parseHtmlBlock(lines, i, lineStarts, source);
      blocks.push(block);
      i = block.range.endLine;
      continue;
    }

    // Paragraph: consume contiguous non-blank, non-block-starting lines.
    const block = parseParagraph(lines, i, lineStarts, source);
    blocks.push(block);
    i = block.range.endLine;
  }

  let formatVersion: string | null = null;
  const fm = blocks.find((b): b is FrontmatterBlock => b.kind === 'frontmatter');
  if (fm) {
    for (const [k, v] of Object.entries(fm.data)) {
      if (k.toLowerCase() === 'markall') {
        if (typeof v === 'string') formatVersion = v;
        else if (typeof v === 'number') formatVersion = String(v);
        break;
      }
    }
  }

  return {
    source,
    blocks,
    diagnostics,
    formatVersion,
  };
}

function splitLines(text: string): string[] {
  // Split on \n, \r\n, or lone \r. Each line excludes its terminator.
  const lines: string[] = [];
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    if (ch === 0x0a) {
      lines.push(text.slice(start, i));
      start = i + 1;
    } else if (ch === 0x0d) {
      lines.push(text.slice(start, i));
      if (text.charCodeAt(i + 1) === 0x0a) {
        i += 1;
      }
      start = i + 1;
    }
  }
  if (start <= text.length) {
    lines.push(text.slice(start));
  }
  return lines;
}

function lineEndOffset(
  source: string,
  lineStarts: number[],
  lineIdx: number,
): number {
  const start = lineStarts[lineIdx] ?? source.length;
  // Walk forward to find the end of this line's content (before any line
  // terminator), then include the terminator so ranges match the raw text.
  let end = start;
  while (end < source.length) {
    const ch = source.charCodeAt(end);
    if (ch === 0x0a) {
      end += 1;
      break;
    }
    if (ch === 0x0d) {
      if (source.charCodeAt(end + 1) === 0x0a) end += 2;
      else end += 1;
      break;
    }
    end += 1;
  }
  return end;
}

function findFrontmatterClose(lines: string[]): number {
  for (let i = 1; i < lines.length; i++) {
    if (FRONTMATTER_DELIM.test(lines[i]!.trim())) {
      return i;
    }
  }
  return -1;
}

function parseFenced(
  lines: string[],
  startIdx: number,
  lineStarts: number[],
  source: string,
  diagnostics: Diagnostic[],
): Block | null {
  const openLine = lines[startIdx]!;
  const m = FENCE_CANDIDATES.exec(openLine);
  if (!m) return null;
  const indent = m[1] ?? '';
  const fence = m[2] ?? '';
  const fenceChar = fence[0]!;
  const fenceLen = fence.length;
  const info = (m[3] ?? '').trim();
  const startOffset = lineStarts[startIdx]!;

  let endIdx = startIdx + 1;
  let closeLineIdx = -1;
  for (; endIdx < lines.length; endIdx++) {
    const line = lines[endIdx]!;
    const cm = /^(\s*)(`{3,}|~{3,})\s*$/.exec(line);
    if (cm && (cm[2] ?? '')[0] === fenceChar && (cm[2] ?? '').length >= fenceLen) {
      closeLineIdx = endIdx;
      break;
    }
  }

  if (closeLineIdx === -1) {
    diagnostics.push({
      severity: 'warning',
      code: 'fence.unclosed',
      message: `Fenced code block opened with ${fence} was never closed.`,
      range: range(startOffset, source.length, lineStarts),
    });
    closeLineIdx = lines.length - 1;
  }

  const endOffset = lineEndOffset(source, lineStarts, closeLineIdx);
  const raw = source.slice(startOffset, endOffset);
  const bodyStart = lineStarts[startIdx + 1] ?? endOffset;
  const bodyEnd = closeLineIdx > startIdx + 1 ? lineStarts[closeLineIdx]! : bodyStart;
  const code = source.slice(bodyStart, bodyEnd).replace(/\s+$/, '');

  const firstWord = info.split(/\s+/)[0] ?? '';
  const lang = firstWord.toLowerCase();

  if (firstWord && isRecognizedExtension(firstWord)) {
    return {
      kind: 'fencedExtension',
      name: lang,
      attributes: info.slice(firstWord.length).trim(),
      body: code,
      recognized: true,
      range: range(startOffset, endOffset, lineStarts),
      raw,
    } satisfies FencedExtensionBlock;
  }

  // Unknown extension: preserve verbatim, recognised=false so converters
  // know to keep the block intact.
  if (firstWord && !isKnownCodeLanguage(firstWord)) {
    return {
      kind: 'fencedExtension',
      name: lang,
      attributes: info.slice(firstWord.length).trim(),
      body: code,
      recognized: false,
      range: range(startOffset, endOffset, lineStarts),
      raw,
    } satisfies FencedExtensionBlock;
  }

  return {
    kind: 'codeFenced',
    lang,
    info,
    code,
    range: range(startOffset, endOffset, lineStarts),
    raw,
  } satisfies CodeFencedBlock;
}

function isKnownCodeLanguage(lang: string): boolean {
  // A short allowlist of common programming languages whose fenced blocks
  // should be treated as ordinary code (syntax highlighting only), not as
  // MarkAll extensions. Anything else is preserved as an unrecognised
  // fencedExtension so converters do not silently drop it.
  const known = new Set([
    'bash', 'sh', 'shell', 'zsh',
    'c', 'cpp', 'c++', 'objc', 'objective-c', 'swift', 'rust',
    'python', 'py', 'ruby', 'rb', 'perl', 'php',
    'java', 'kotlin', 'scala', 'groovy',
    'javascript', 'js', 'typescript', 'ts', 'jsx', 'tsx',
    'jsonc', 'json5', 'yaml', 'toml', 'ini', 'xml', 'sql',
    'html', 'css', 'scss', 'less',
    'go', 'dart', 'elixir', 'erlang', 'haskell', 'lua', 'r', 'julia',
    'plaintext', 'text', 'txt',
  ]);
  return known.has(lang.toLowerCase());
}

function parseMathBlock(
  lines: string[],
  startIdx: number,
  lineStarts: number[],
  source: string,
): MathBlockNode | null {
  const openLine = lines[startIdx]!;
  const startOffset = lineStarts[startIdx]!;
  const openRest = openLine.replace(/^\s*\$\$\s*/, '');
  let endIdx = -1;
  let body: string;
  let label: string | null = null;
  if (openRest.includes('$$')) {
    // Single-line math block: $$ ... $$.
    const inner = openRest.slice(0, openRest.indexOf('$$'));
    body = inner;
    endIdx = startIdx;
  } else {
    for (let j = startIdx + 1; j < lines.length; j++) {
      if (MATH_BLOCK_OPEN_RE.test(lines[j]!.trim()) || /^\s*\$\$\s*$/.test(lines[j]!)) {
        endIdx = j;
        break;
      }
    }
    if (endIdx === -1) endIdx = lines.length - 1;
    const bodyStart = lineStarts[startIdx + 1] ?? source.length;
    const bodyEnd = endIdx > startIdx + 1 ? lineStarts[endIdx]! : bodyStart;
    body = source.slice(bodyStart, bodyEnd).replace(/\s+$/, '');
  }
  const endOffset = lineEndOffset(source, lineStarts, endIdx);
  const labelMatch = /\\label\{([^}]*)\}/.exec(body);
  if (labelMatch) label = labelMatch[1] ?? null;

  return {
    kind: 'mathBlock',
    code: body,
    label,
    range: range(startOffset, endOffset, lineStarts),
    raw: source.slice(startOffset, endOffset),
  };
}

function parseHeading(): void {
  // placeholder for symmetry with other parsers
}

function parseBlockquote(
  lines: string[],
  startIdx: number,
  lineStarts: number[],
  source: string,
): BlockquoteBlock | CalloutBlock {
  const startOffset = lineStarts[startIdx]!;
  let endIdx = startIdx;
  const innerLines: string[] = [];
  for (; endIdx < lines.length; endIdx++) {
    const line = lines[endIdx]!;
    const m = /^(\s*)(>\s?)(.*)$/.exec(line);
    if (!m) break;
    innerLines.push((m[3] ?? ''));
  }
  const endOffset = lineEndOffset(source, lineStarts, endIdx - 1 < startIdx ? startIdx : endIdx - 1);

  // Callout? First inner line is [!variant].
  const calloutMatch = /^\s*\[!(\w+)\](-|\+)?\s*(.*)$/i.exec(innerLines[0] ?? '');
  if (calloutMatch) {
    const innerDoc = parse(innerLines.slice(1).join('\n'));
    return {
      kind: 'callout',
      variant: (calloutMatch[1] ?? 'note').toLowerCase(),
      title: (calloutMatch[3] ?? '').trim() || null,
      children: innerDoc.blocks,
      range: range(startOffset, endOffset, lineStarts),
      raw: source.slice(startOffset, endOffset),
    } satisfies CalloutBlock;
  }

  const innerDoc = parse(innerLines.join('\n'));
  return {
    kind: 'blockquote',
    children: innerDoc.blocks,
    range: range(startOffset, endOffset, lineStarts),
    raw: source.slice(startOffset, endOffset),
  } satisfies BlockquoteBlock;
}

function parseTable(
  lines: string[],
  startIdx: number,
  lineStarts: number[],
  source: string,
): TableBlock {
  const startOffset = lineStarts[startIdx]!;
  let endIdx = startIdx;
  const rows: string[][] = [];
  let headers: string[] = [];
  let align: ('left' | 'center' | 'right' | null)[] = [];
  let first = true;
  for (; endIdx < lines.length; endIdx++) {
    const line = lines[endIdx]!;
    if (!TABLE_ROW_RE.test(line) && !TABLE_SEP_RE.test(line)) break;
    if (TABLE_SEP_RE.test(line)) {
      const cells = line.split('|').filter((c) => c.trim() !== '');
      align = cells.map((c) => {
        const t = c.trim();
        if (t.startsWith(':') && t.endsWith(':')) return 'center';
        if (t.endsWith(':')) return 'right';
        if (t.startsWith(':')) return 'left';
        return null;
      });
      continue;
    }
    const inner = line.replace(/^\s*\|/, '').replace(/\|\s*$/, '');
    const cells = inner.split('|').map((c) => c.trim());
    if (first) {
      headers = cells;
      first = false;
    } else {
      rows.push(cells);
    }
  }
  const endOffset = lineEndOffset(source, lineStarts, endIdx - 1 < startIdx ? startIdx : endIdx - 1);
  return {
    kind: 'table',
    headers,
    align,
    rows,
    range: range(startOffset, endOffset, lineStarts),
    raw: source.slice(startOffset, endOffset),
  } satisfies TableBlock;
}

function parseList(
  lines: string[],
  startIdx: number,
  lineStarts: number[],
  source: string,
): ListBlock {
  const startOffset = lineStarts[startIdx]!;
  let endIdx = startIdx;
  const items: ListItem[] = [];
  let ordered = false;
  let isTask = false;
  // Stack of (indent, item) pairs. The top of stack is the parent for the
  // next item whose indent is greater than the previous one.
  const stack: { indent: number; item: ListItem }[] = [];

  for (; endIdx < lines.length; endIdx++) {
    const line = lines[endIdx]!;
    if (line.trim() === '') {
      // Blank line ends the list only if the next non-blank line is not a
      // continuation of the list at the same or deeper indent.
      let k = endIdx + 1;
      while (k < lines.length && lines[k]!.trim() === '') k += 1;
      if (k >= lines.length) break;
      const next = lines[k]!;
      if (!UNORDERED_RE.test(next) && !ORDERED_RE.test(next) && !TASK_RE.test(next)) {
        break;
      }
      endIdx = k - 1;
      continue;
    }
    const task = TASK_RE.exec(line);
    const unordered = UNORDERED_RE.exec(line);
    const orderedMatch = ORDERED_RE.exec(line);
    if (task) {
      isTask = true;
      ordered = false;
    } else if (orderedMatch) {
      ordered = true;
    } else if (!unordered) {
      break;
    }
    const match = task ?? unordered ?? orderedMatch!;
    const indent = /^\s*/.exec(line)![0].length;
    const text = task ? (task[2] ?? '') : (match[3] ?? match[4] ?? '');
    const start = lineStarts[endIdx]!;
    const end = lineEndOffset(source, lineStarts, endIdx);
    const item: ListItem = {
      range: range(start, end, lineStarts),
      task: task ? ((task[1] ?? ' ').toLowerCase() === 'x' ? 'done' : 'todo') : null,
      inlines: parseInline(text),
      children: [],
      raw: source.slice(start, end),
    };
    // Pop stack until the top is shallower than the current indent.
    while (stack.length && stack[stack.length - 1]!.indent >= indent) {
      stack.pop();
    }
    if (stack.length === 0) {
      items.push(item);
    } else {
      stack[stack.length - 1]!.item.children.push(item);
    }
    stack.push({ indent, item });
  }
  const endOffset = lineEndOffset(source, lineStarts, endIdx - 1 < startIdx ? startIdx : endIdx - 1);
  return {
    kind: isTask ? 'taskList' : 'list',
    ordered,
    depth: 0,
    items,
    range: range(startOffset, endOffset, lineStarts),
    raw: source.slice(startOffset, endOffset),
  } satisfies ListBlock;
}

function parseDefinitionList(
  lines: string[],
  startIdx: number,
  lineStarts: number[],
  source: string,
): DefinitionListBlock {
  const startOffset = lineStarts[startIdx]!;
  let endIdx = startIdx;
  const items: { term: string; descriptions: string[] }[] = [];
  let current: { term: string; descriptions: string[] } | null = null;
  for (; endIdx < lines.length; endIdx++) {
    const line = lines[endIdx]!;
    const def = DEFINITION_RE.exec(line);
    const desc = DEFINITION_DESC_RE.exec(line);
    if (def && endIdx + 1 < lines.length && DEFINITION_DESC_RE.test(lines[endIdx + 1]!)) {
      if (current) items.push(current);
      current = { term: (def[2] ?? '').trim(), descriptions: [] };
      continue;
    }
    if (desc && current) {
      current.descriptions.push((desc[2] ?? '').trim());
      continue;
    }
    break;
  }
  if (current) items.push(current);
  const endOffset = lineEndOffset(source, lineStarts, endIdx - 1 < startIdx ? startIdx : endIdx - 1);
  return {
    kind: 'definitionList',
    items,
    range: range(startOffset, endOffset, lineStarts),
    raw: source.slice(startOffset, endOffset),
  } satisfies DefinitionListBlock;
}

function parseHtmlBlock(
  lines: string[],
  startIdx: number,
  lineStarts: number[],
  source: string,
): HtmlBlock {
  const startOffset = lineStarts[startIdx]!;
  let endIdx = startIdx;
  for (; endIdx < lines.length; endIdx++) {
    if (lines[endIdx]!.trim() === '') break;
  }
  endIdx = Math.max(endIdx - 1, startIdx);
  const endOffset = lineEndOffset(source, lineStarts, endIdx);
  return {
    kind: 'htmlBlock',
    html: source.slice(startOffset, endOffset),
    range: range(startOffset, endOffset, lineStarts),
    raw: source.slice(startOffset, endOffset),
  } satisfies HtmlBlock;
}

function parseParagraph(
  lines: string[],
  startIdx: number,
  lineStarts: number[],
  source: string,
): ParagraphBlock {
  const startOffset = lineStarts[startIdx]!;
  let endIdx = startIdx;
  const textParts: string[] = [];
  for (; endIdx < lines.length; endIdx++) {
    const line = lines[endIdx]!;
    if (line.trim() === '') break;
    if (endIdx > startIdx) {
      if (
        HEADING_RE.test(line) ||
        THEMATIC_RE.test(line) ||
        FENCE_CANDIDATES.test(line) ||
        BLOCKQUOTE_RE.test(line) ||
        UNORDERED_RE.test(line) ||
        ORDERED_RE.test(line) ||
        TASK_RE.test(line)
      ) {
        break;
      }
    }
    textParts.push(line);
  }
  endIdx = Math.max(endIdx - 1, startIdx);
  const endOffset = lineEndOffset(source, lineStarts, endIdx);
  const text = textParts.join('\n');
  return {
    kind: 'paragraph',
    inlines: parseInline(text),
    range: range(startOffset, endOffset, lineStarts),
    raw: source.slice(startOffset, endOffset),
  } satisfies ParagraphBlock;
}

function isParagraphContinuation(_blocks: Block[]): boolean {
  return false;
}

/** Parses a small set of inline constructs: emphasis, code, links, wikilinks. */
export function parseInline(text: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  let pos = 0;
  const push = (type: InlineNode['type'], raw: string, extra: Partial<InlineNode> = {}) => {
    nodes.push({
      type,
      range: { start: pos, end: pos + raw.length, startLine: 1, endLine: 1 },
      raw,
      ...extra,
    });
  };

  const patterns: { re: RegExp; type: InlineNode['type']; build: (m: RegExpExecArray) => Partial<InlineNode> }[] = [
    { re: /`([^`]+)`/y, type: 'code', build: (m) => ({ text: m[1] }) },
    { re: /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/y, type: 'wikilink', build: (m) => ({ target: m[1], text: m[2] ?? m[1] }) },
    { re: /!\[([^\]]*)\]\(([^)]+)\)(?:\{([^}\n]*)\})?/y, type: 'image', build: (m) => ({ text: m[1], url: m[2], attributes: m[3] }) },
    { re: /\[([^\]]+)\]\(([^)]+)\)/y, type: 'link', build: (m) => ({ text: m[1], url: m[2] }) },
    { re: /\*\*([^*]+)\*\*/y, type: 'strong', build: (m) => ({ text: m[1] }) },
    { re: /\*([^*]+)\*/y, type: 'emphasis', build: (m) => ({ text: m[1] }) },
    { re: /<(https?:\/\/[^\s<>]+)>/y, type: 'link', build: m => ({text:m[1],url:m[1]}) },
    { re: /~~([^~]+)~~/y, type: 'delete', build: m => ({text:m[1]}) },
    { re: /~([^~]+)~/y, type: 'delete', build: (m) => ({ text: m[1] }) },
    { re: /\$\$([^$]+)\$\$/y, type: 'mathInline', build: (m) => ({ text: m[1] }) },
    { re: /\$([^$]+)\$/y, type: 'mathInline', build: (m) => ({ text: m[1] }) },
    { re: /\[\^([^\]]+)\]/y, type: 'footnoteRef', build: (m) => ({ text: m[1] }) },
    { re: /@([A-Za-z][\w-]+)/y, type: 'citation', build: (m) => ({ text: m[1] }) },
  ];

  while (pos < text.length) {
    let matched = false;
    for (const p of patterns) {
      p.re.lastIndex = pos;
      const m = p.re.exec(text);
      if (m) {
        push(p.type, m[0], p.build(m));
        pos += m[0].length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      // Accumulate text until the next potential match start character.
      let next = pos + 1;
      while (next < text.length) {
        const ch = text[next]!;
        if ('`*~$[@!<'.includes(ch)) break;
        next += 1;
      }
      const chunk = text.slice(pos, next);
      if (chunk) push('text', chunk, { text: chunk });
      pos = next;
    }
  }
  return nodes;
}

function stripInline(text: string): string {
  return text.replace(/[*`~_~$@\[\]()]/g, '');
}

// Exported for tests that want to inspect line splitting behaviour.
export const _internal = { splitLines, lineEndOffset };
