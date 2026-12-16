// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convert, formatReport } from '../dist/index.js';

test('converts .ma to .md preserving front matter', () => {
  const src = '---\nmarkall: 1.0\ntitle: T\n---\n# H\n\nBody.\n';
  const r = convert(src, 'ma', 'md', 'preserve');
  assert.match(r.output, /title: T/);
  assert.match(r.output, /# H/);
});

test('converts .ma to .md dropping markall key in compatible mode', () => {
  const src = '---\nmarkall: 1.0\ntitle: T\n---\n# H\n';
  const r = convert(src, 'ma', 'md', 'compatible');
  assert.doesNotMatch(r.output, /markall:/);
});

test('converts .md to .ma adding markall front matter', () => {
  const src = '# Hello\n\nText.\n';
  const r = convert(src, 'md', 'ma', 'preserve');
  assert.match(r.output, /^---\n/);
  assert.match(r.output, /markall: 1\.0/);
  assert.match(r.output, /# Hello/);
});

test('converts .mw to .ma wrapping in markwhen block', () => {
  const src = '2026-01-01: A\n2026-02-01 / 2026-03-01: B\n';
  const r = convert(src, 'mw', 'ma', 'preserve');
  assert.match(r.output, /```markwhen/);
  assert.match(r.output, /2026-01-01: A/);
});

test('converts .ma to .mw extracting temporal content', () => {
  const src = '---\nmarkall: 1.0\n---\n\nText.\n\n```markwhen\n2026-01-01: A\n```\n';
  const r = convert(src, 'ma', 'mw', 'preserve');
  assert.match(r.output, /2026-01-01: A/);
  assert.doesNotMatch(r.output, /```markwhen/);
});

test('reports unsupported content in .ma to .mw conversion', () => {
  const src = '---\nmarkall: 1.0\n---\n# H\n\nParagraph.\n';
  const r = convert(src, 'ma', 'mw', 'preserve');
  assert.ok(r.report.some((e) => e.kind === 'unsupported'));
});

test('formatReport groups entries by kind', () => {
  const r = convert('# H\n\nText.\n', 'ma', 'mw');
  const text = formatReport(r.report);
  assert.match(text, /Unsupported:/);
});

test('converts to HTML with CSP header', () => {
  const src = '# Hello\n\nText.\n';
  const r = convert(src, 'ma', 'html');
  assert.match(r.output, /<h1 id="hello">Hello<\/h1>/);
  assert.match(r.output, /Content-Security-Policy/);
});

test('round-trip .ma to .md to .ma preserves body content', () => {
  const src = '---\nmarkall: 1.0\ntitle: T\n---\n# H\n\nBody text.\n';
  const toMd = convert(src, 'ma', 'md', 'compatible');
  const backToMa = convert(toMd.output, 'md', 'ma', 'preserve');
  assert.match(backToMa.output, /# H/);
  assert.match(backToMa.output, /Body text\./);
});
