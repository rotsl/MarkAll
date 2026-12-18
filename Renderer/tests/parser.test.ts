// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, stringify, renderHtml } from '../dist/index.js';

test('parses front matter and detects format version', () => {
  const src = '---\nmarkall: 1.0\ntitle: Test\n---\n# Hello\n\nBody.';
  const doc = parse(src);
  assert.equal(doc.formatVersion, '1.0');
  assert.equal(doc.blocks.length, 3);
  assert.equal(doc.blocks[0]!.kind, 'frontmatter');
  assert.equal(doc.blocks[1]!.kind, 'heading');
  assert.equal(doc.blocks[2]!.kind, 'paragraph');
});

test('parses a heading with correct level and slug', () => {
  const doc = parse('# Top\n## Sub Section\n');
  assert.equal(doc.blocks[0]!.kind, 'heading');
  if (doc.blocks[0]!.kind === 'heading') {
    assert.equal(doc.blocks[0]!.level, 1);
    assert.equal(doc.blocks[0]!.slug, 'top');
  }
  if (doc.blocks[1]!.kind === 'heading') {
    assert.equal(doc.blocks[1]!.level, 2);
    assert.equal(doc.blocks[1]!.slug, 'sub-section');
  }
});

test('parses fenced code blocks', () => {
  const src = '```python\nprint(1)\n```\n';
  const doc = parse(src);
  assert.equal(doc.blocks[0]!.kind, 'codeFenced');
  if (doc.blocks[0]!.kind === 'codeFenced') {
    assert.equal(doc.blocks[0]!.lang, 'python');
    assert.equal(doc.blocks[0]!.code, 'print(1)');
  }
});

test('recognises fenced extensions', () => {
  const src = '```markwhen\n2026-01-01: A\n```\n';
  const doc = parse(src);
  assert.equal(doc.blocks[0]!.kind, 'fencedExtension');
  if (doc.blocks[0]!.kind === 'fencedExtension') {
    assert.equal(doc.blocks[0]!.name, 'markwhen');
    assert.equal(doc.blocks[0]!.recognized, true);
  }
});

test('preserves unknown extensions verbatim', () => {
  const src = '```customextension\nbody\n```\n';
  const doc = parse(src);
  assert.equal(doc.blocks[0]!.kind, 'fencedExtension');
  if (doc.blocks[0]!.kind === 'fencedExtension') {
    assert.equal(doc.blocks[0]!.recognized, false);
    assert.equal(doc.blocks[0]!.body, 'body');
  }
});

test('parses task lists', () => {
  const src = '- [x] Done\n- [ ] Todo\n';
  const doc = parse(src);
  assert.equal(doc.blocks[0]!.kind, 'taskList');
  if (doc.blocks[0]!.kind === 'taskList') {
    assert.equal(doc.blocks[0]!.items[0]!.task, 'done');
    assert.equal(doc.blocks[0]!.items[1]!.task, 'todo');
  }
});

test('parses tables with alignment', () => {
  const src = '| A | B |\n|:--|:-:|\n| 1 | 2 |\n';
  const doc = parse(src);
  assert.equal(doc.blocks[0]!.kind, 'table');
  if (doc.blocks[0]!.kind === 'table') {
    assert.deepEqual(doc.blocks[0]!.headers, ['A', 'B']);
    assert.deepEqual(doc.blocks[0]!.align, ['left', 'center']);
    assert.deepEqual(doc.blocks[0]!.rows, [['1', '2']]);
  }
});

test('parses math blocks', () => {
  const src = '$$\na = b + c\n$$\n';
  const doc = parse(src);
  assert.equal(doc.blocks[0]!.kind, 'mathBlock');
  if (doc.blocks[0]!.kind === 'mathBlock') {
    assert.equal(doc.blocks[0]!.code, 'a = b + c');
  }
});

test('parses blockquotes', () => {
  const src = '> Hello\n> World\n';
  const doc = parse(src);
  assert.equal(doc.blocks[0]!.kind, 'blockquote');
  if (doc.blocks[0]!.kind === 'blockquote') {
    assert.equal(doc.blocks[0]!.children.length, 1);
  }
});

test('parses callouts', () => {
  const src = '> [!warning] Watch out\n> Body text.\n';
  const doc = parse(src);
  assert.equal(doc.blocks[0]!.kind, 'callout');
  if (doc.blocks[0]!.kind === 'callout') {
    assert.equal(doc.blocks[0]!.variant, 'warning');
    assert.equal(doc.blocks[0]!.title, 'Watch out');
  }
});

test('parses wikilinks inline', () => {
  const src = 'See [[Note]] and [[Other|display]].\n';
  const doc = parse(src);
  if (doc.blocks[0]!.kind === 'paragraph') {
    const wikilinks = doc.blocks[0]!.inlines.filter((i) => i.type === 'wikilink');
    assert.equal(wikilinks.length, 2);
    assert.equal(wikilinks[0]!.target, 'Note');
    assert.equal(wikilinks[1]!.target, 'Other');
    assert.equal(wikilinks[1]!.text, 'display');
  }
});

test('parses citations inline', () => {
  const src = 'As shown by @smith2020.\n';
  const doc = parse(src);
  if (doc.blocks[0]!.kind === 'paragraph') {
    const cites = doc.blocks[0]!.inlines.filter((i) => i.type === 'citation');
    assert.equal(cites.length, 1);
    assert.equal(cites[0]!.text, 'smith2020');
  }
});

test('preserves source byte-for-byte on identity re-serialisation', () => {
  const src = '---\nmarkall: 1.0\n---\n\n# Hello\n\nText with [[link]].\n\n- a\n- b\n';
  const doc = parse(src);
  assert.equal(doc.source, src);
  // stringify() must return the original source verbatim, not an empty
  // string or a re-serialised approximation.
  assert.equal(stringify(doc), src);
});

test('stringify preserves source across document kinds', () => {
  const cases = [
    '# Heading\n\nParagraph.\n',
    '- [x] Done\n- [ ] Todo\n',
    '| A | B |\n|:--|:--|\n| 1 | 2 |\n',
    '> quote\n> more\n',
    '```python\nprint(1)\n```\n',
    '$$\nE = mc^2\n$$\n',
    '# Unicode café 日本語\n\nBody.\n',
  ];
  for (const src of cases) {
    assert.equal(stringify(parse(src)), src, `stringify mismatch for: ${src}`);
  }
});

test('handles CRLF line endings', () => {
  const src = '# Title\r\n\r\nParagraph.\r\n';
  const doc = parse(src);
  assert.equal(doc.blocks.length, 2);
  if (doc.blocks[0]!.kind === 'heading') {
    assert.equal(doc.blocks[0]!.slug, 'title');
  }
});

test('diagnostic on unclosed fence', () => {
  const src = '```\nbody\n';
  const doc = parse(src);
  assert.ok(doc.diagnostics.some((d) => d.code === 'fence.unclosed'));
});

test('diagnostic on unclosed front matter', () => {
  const src = '---\ntitle: Lost\n';
  const doc = parse(src);
  assert.ok(doc.diagnostics.some((d) => d.code === 'frontmatter.unclosed'));
});

test('source ranges cover the full block', () => {
  const src = '# Heading\n\nPara.\n';
  const doc = parse(src);
  const h = doc.blocks[0]!;
  assert.equal(h.range.startLine, 1);
  assert.equal(h.range.endLine, 1);
  const p = doc.blocks[1]!;
  assert.equal(p.range.startLine, 3);
});

test('numbered methods and references retain their text and formatting', () => {
  const html = renderHtml('1. Measure the **period**\n2) Newton (1701)');
  assert.match(html, /<li>Measure the <strong>period<\/strong><\/li>/);
  assert.match(html, /<li>Newton \(1701\)<\/li>/);
});
