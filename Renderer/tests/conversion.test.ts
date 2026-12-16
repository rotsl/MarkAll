// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert, parse, formatReport } from '../dist/index.js';

// ---------- Unicode ----------

test('unicode survives ma -> md -> ma round-trip', () => {
  const src = '# Café 日本語 🎉\n\nText with émojis and 日本語.\n';
  const toMd = convert(src, 'ma', 'md', 'preserve');
  assert.ok(toMd.output.includes('Café 日本語 🎉'));
  const back = convert(toMd.output, 'md', 'ma', 'preserve');
  assert.ok(back.output.includes('Text with émojis and 日本語.'));
});

test('unicode survives ma -> mw -> ma round-trip', () => {
  const src = '```markwhen\n2026-01-01: Café kickoff 日本語\n```\n';
  const toMw = convert(src, 'ma', 'mw', 'preserve');
  assert.ok(toMw.output.includes('Café kickoff 日本語'));
  const back = convert(toMw.output, 'mw', 'ma', 'preserve');
  assert.ok(back.output.includes('Café kickoff 日本語'));
});

// ---------- Unknown block preservation ----------

test('unknown fenced extension is preserved verbatim through ma -> md', () => {
  const src = '# H\n\n```unknownext\nbody line 1\nbody line 2\n```\n\nPara.\n';
  const r = convert(src, 'ma', 'md', 'preserve');
  assert.ok(r.output.includes('unknownext'));
  assert.ok(r.output.includes('body line 1'));
  assert.ok(r.output.includes('body line 2'));
  assert.ok(r.report.some((e) => e.kind === 'preserved'));
});

test('recognised extension (markwhen) is reported, not silently dropped', () => {
  const src = '```markwhen\n2026-01-01: A\n```\n';
  const r = convert(src, 'ma', 'md', 'preserve');
  assert.ok(r.report.some((e) => e.kind === 'unsupported' || e.kind === 'transformed' || e.kind === 'preserved'));
});

// ---------- Line endings ----------

test('CRLF source is preserved byte-for-byte on parse', () => {
  const crlf = '# Title\r\n\r\nParagraph.\r\n';
  const doc = parse(crlf);
  assert.equal(doc.source, crlf);
  assert.equal(doc.blocks.length, 2);
});

test('LF source is preserved byte-for-byte on parse', () => {
  const lf = '# Title\n\nParagraph.\n';
  const doc = parse(lf);
  assert.equal(doc.source, lf);
});

// ---------- Multiple timeline extraction ----------

test('ma -> mw extracts multiple temporal blocks', () => {
  const src = '```markwhen\n2026-01-01: A\n```\n\nText.\n\n```timeline\n2026-02-01: B\n```\n';
  const r = convert(src, 'ma', 'mw', 'preserve');
  assert.ok(r.output.includes('2026-01-01: A'));
  assert.ok(r.output.includes('2026-02-01: B'));
  // Non-temporal content is omitted and reported as unsupported.
  assert.ok(!r.output.includes('Text.'));
  assert.ok(r.report.some((e) => e.kind === 'unsupported'));
});

// ---------- Compatible mode drops markall metadata ----------

test('compatible mode drops the markall front-matter key', () => {
  const src = '---\nmarkall: 1.0\ntitle: T\n---\n# H\n';
  const r = convert(src, 'ma', 'md', 'compatible');
  assert.doesNotMatch(r.output, /markall:/);
  assert.match(r.output, /title: T/);
});

test('preserve mode keeps the markall front-matter key', () => {
  const src = '---\nmarkall: 1.0\ntitle: T\n---\n# H\n';
  const r = convert(src, 'ma', 'md', 'preserve');
  assert.match(r.output, /markall:/);
});

// ---------- md -> ma adds markall front matter ----------

test('md -> ma adds markall front matter in preserve mode', () => {
  const src = '# Hello\n\nText.\n';
  const r = convert(src, 'md', 'ma', 'preserve');
  assert.match(r.output, /^---\n/);
  assert.match(r.output, /markall:/);
  assert.match(r.output, /# Hello/);
});

// ---------- mw -> ma wraps in markwhen block ----------

test('mw -> ma wraps source in a markwhen block', () => {
  const src = '2026-01-01: A\n2026-02-01 / 2026-03-01: B\n';
  const r = convert(src, 'mw', 'ma', 'preserve');
  assert.match(r.output, /```markwhen/);
  assert.match(r.output, /2026-01-01: A/);
});

// ---------- Conversion report structure ----------

test('formatReport groups entries by kind', () => {
  const r = convert('# H\n\nText.\n', 'ma', 'mw');
  const text = formatReport(r.report);
  assert.match(text, /Unsupported:/);
});

// ---------- Identity ----------

test('identity conversion (same format) returns the source unchanged', () => {
  const src = '# H\n\nText.\n';
  const r = convert(src, 'ma', 'ma');
  assert.equal(r.output, src);
});
