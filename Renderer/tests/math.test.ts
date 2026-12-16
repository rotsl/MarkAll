// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, detectCircularVars, parsePlotBlock, sampleFunction, parseCsvData, renderPlotSvg, renderHtml } from '../dist/index.js';

test('evaluates arithmetic', () => {
  const r = evaluate('2 + 3 * 4', { variables: new Map() });
  assert.equal(r.value, 14);
  assert.equal(r.errors.length, 0);
});

test('evaluates variables and functions', () => {
  const r = evaluate('sin(0) + x * 2', { variables: new Map([['x', 5]]) });
  assert.ok(Math.abs((r.value as number) - 10) < 1e-10);
});

test('evaluates conditionals', () => {
  const r = evaluate('x > 0 ? 1 : -1', { variables: new Map([['x', 5]]) });
  assert.equal(r.value, 1);
});

test('evaluates comparison and boolean operators', () => {
  const r = evaluate('(x > 1) && (x < 10)', { variables: new Map([['x', 5]]) });
  assert.equal(r.value, true);
});

test('reports undefined variable', () => {
  const r = evaluate('y + 1', { variables: new Map() });
  assert.ok(r.errors.length > 0);
  assert.ok(Number.isNaN(r.value as number));
});

test('rejects unknown functions', () => {
  const r = evaluate('exec("rm -rf /")', { variables: new Map() });
  assert.ok(r.errors.length > 0);
});

test('supports builtin constants', () => {
  const r = evaluate('pi', { variables: new Map() });
  assert.ok(Math.abs((r.value as number) - Math.PI) < 1e-10);
});

test('detects circular variable definitions', () => {
  const defs = new Map([
    ['a', 'b + 1'],
    ['b', 'a + 1'],
  ]);
  const cycles = detectCircularVars(defs);
  assert.ok(cycles.length > 0);
});

test('parses plot block config', () => {
  const cfg = parsePlotBlock('function: exp(-x)\ndomain: [0, 10]\nxlabel: Time\nylabel: Value\n');
  assert.equal(cfg.function, 'exp(-x)');
  assert.deepEqual(cfg.domain, [0, 10]);
  assert.equal(cfg.xlabel, 'Time');
});

test('samples a function into points', () => {
  const pts = sampleFunction({ type: 'function', function: 'x', domain: [0, 4], samples: 4 });
  assert.equal(pts.length, 5);
  assert.deepEqual(pts[0], [0, 0]);
  assert.deepEqual(pts[4], [4, 4]);
});

test('parses CSV data', () => {
  const rows = parseCsvData('1,2\n3,4\n# comment\n');
  assert.deepEqual(rows, [[1, 2], [3, 4]]);
});

test('renders plot as SVG', () => {
  const svg = renderPlotSvg({ type: 'function', function: 'x', domain: [0, 1] });
  assert.match(svg, /<svg/);
  assert.match(svg, /<path/);
});

test('evaluates exponentiation', () => {
  const r = evaluate('2^10', { variables: new Map() });
  assert.equal(r.value, 1024);
});

test('evaluates log and sqrt', () => {
  const r1 = evaluate('log(e)', { variables: new Map() });
  assert.ok(Math.abs((r1.value as number) - 1) < 1e-10);
  const r2 = evaluate('sqrt(16)', { variables: new Map() });
  assert.equal(r2.value, 4);
});

test('renders inline and display equations as MathML', () => {
  const html = renderHtml('Inline $x_1^2$.\n\n$$\n\\frac{1}{2} + \\sqrt{x}\n$$\n');
  assert.match(html, /class="math math-inline"/);
  assert.match(html, /class="math math-display"/);
  assert.match(html, /<msubsup>/);
  assert.match(html, /<mfrac>/);
  assert.match(html, /<msqrt>/);
  assert.match(html, /display="block"/);
  assert.doesNotMatch(html, /\$\\frac/);
});

test('renders fenced math and preserves TeX for the native typesetter', () => {
  const source = '```math\n\\frac{1}{2}\n```';
  assert.match(renderHtml(source), /<mfrac>/);
  assert.match(renderHtml(source, { mathSource: true }), /\$\$\\frac\{1\}\{2\}/);
});

test('applies string macros declared in front matter', () => {
  const source = ['---', 'macros:', '  \\myset: \\mathbb{R}', '---', '', 'A set: $\\myset^n$.'].join('\n');
  const html = renderHtml(source);
  assert.match(html, /<mi mathvariant="double-struck">R<\/mi>/);
});

test('renders invalid TeX as a visible error instead of throwing', () => {
  const html = renderHtml('$$\n\\notacommand{x}\n$$');
  assert.match(html, /<mstyle mathcolor="#cc0000">/);
  assert.match(html, /\\notacommand/);
});
