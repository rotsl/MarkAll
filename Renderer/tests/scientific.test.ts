// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluate,
  parseCsvData,
  sampleFunction,
  renderPlotSvg,
  parsePlotBlock,
  renderHtml,
  detectCircularVars,
} from '../dist/index.js';

const EPS = 1e-9;

// ---------- Reference calculations against trusted math ----------

test('exp(-1) matches Math.exp(-1)', () => {
  const r = evaluate('exp(0-1)', { variables: new Map() });
  assert.ok(Math.abs((r.value as number) - Math.exp(-1)) < EPS);
});

test('sin(pi/2) = 1', () => {
  const r = evaluate('sin(pi/2)', { variables: new Map() });
  assert.ok(Math.abs((r.value as number) - 1) < EPS);
});

test('log(e) = 1', () => {
  const r = evaluate('log(e)', { variables: new Map() });
  assert.ok(Math.abs((r.value as number) - 1) < EPS);
});

test('pow(2,10) = 1024', () => {
  const r = evaluate('pow(2, 10)', { variables: new Map() });
  assert.equal(r.value, 1024);
});

test('atan2(1,1) = pi/4', () => {
  const r = evaluate('atan2(1, 1)', { variables: new Map() });
  assert.ok(Math.abs((r.value as number) - Math.PI / 4) < EPS);
});

test('cosh(0) = 1', () => {
  const r = evaluate('cosh(0)', { variables: new Map() });
  assert.ok(Math.abs((r.value as number) - 1) < EPS);
});

test('conditional evaluates the right branch', () => {
  assert.equal(evaluate('x > 0 ? 1 : -1', { variables: new Map([['x', 5]]) }).value, 1);
  assert.equal(evaluate('x > 0 ? 1 : -1', { variables: new Map([['x', -5]]) }).value, -1);
});

// ---------- IEEE-754 edge cases (no silent zeroing) ----------

test('1/0 = Infinity, not 0', () => {
  assert.equal(evaluate('1/0', { variables: new Map() }).value, Infinity);
});

test('log(-1) = NaN, not 0', () => {
  assert.ok(Number.isNaN(evaluate('log(0-1)', { variables: new Map() }).value as number));
});

test('sqrt(-1) = NaN, not 0', () => {
  assert.ok(Number.isNaN(evaluate('sqrt(0-1)', { variables: new Map() }).value as number));
});

test('0^0 = 1 (JS convention)', () => {
  assert.equal(evaluate('0^0', { variables: new Map() }).value, 1);
});

test('overflow produces Infinity', () => {
  assert.equal(evaluate('1e308 * 1e308', { variables: new Map() }).value, Infinity);
});

// ---------- CSV parsing preserves missing values ----------

test('CSV keeps NaN for non-numeric cells', () => {
  const rows = parseCsvData('1,2\nNA,4\n3,4');
  assert.equal(rows.length, 3);
  assert.ok(Number.isNaN(rows[1]![0]));
  assert.equal(rows[1]![1], 4);
});

test('CSV skips comment and blank lines', () => {
  const rows = parseCsvData('# header\n1,2\n\n3,4\n');
  assert.deepEqual(rows, [[1, 2], [3, 4]]);
});

// ---------- Plot sampling ----------

test('sampleFunction covers the domain inclusively', () => {
  const pts = sampleFunction({ type: 'function', function: 'x', domain: [0, 4], samples: 4 });
  assert.equal(pts.length, 5);
  assert.equal(pts[0]![0], 0);
  assert.equal(pts[4]![0], 4);
});

test('sampleFunction produces NaN for undefined results', () => {
  const pts = sampleFunction({ type: 'function', function: 'sqrt(0-x)', domain: [-1, 1], samples: 2 });
  assert.ok(Number.isNaN(pts[2]![1]));
});

// ---------- Log-scale and SVG correctness ----------

test('SVG render drops non-positive points on log axis', () => {
  const svg = renderPlotSvg({ type: 'function', function: 'log(x)', domain: [0, 2], logX: true });
  assert.doesNotMatch(svg, /NaN/);
  assert.match(svg, /<path/);
});

test('SVG render drops NaN points', () => {
  const svg = renderPlotSvg({ type: 'function', function: 'sqrt(0-x)', domain: [-1, 1] });
  assert.doesNotMatch(svg, /NaN/);
  assert.doesNotMatch(svg, /Infinity/);
});

test('SVG render shows a clear message when no points are plottable', () => {
  const svg = renderPlotSvg({ type: 'function', function: 'x', domain: [-2, -1], logX: true });
  assert.match(svg, /No plottable data/);
});

test('SVG render includes error bars when data and errorBars supplied', () => {
  const svg = renderPlotSvg({
    type: 'scatter',
    function: 'x',
    domain: [0, 4],
    data: '0,1,0.5\n2,3,0.5\n4,5,0.5',
    errorBars: '2',
  });
  // Error-bar vertical lines are emitted as <line> elements.
  const lineCount = (svg.match(/<line /g) ?? []).length;
  assert.ok(lineCount >= 6, `expected at least 6 error-bar lines, got ${lineCount}`);
});

test('SVG render skips error bars for non-finite values', () => {
  const svg = renderPlotSvg({
    type: 'scatter',
    function: 'x',
    domain: [0, 2],
    data: '0,1,0.5\nNA,3,0.5\n2,5,0.5',
    errorBars: '2',
  });
  // Only the two finite rows contribute error bars (6 lines each row).
  const lineCount = (svg.match(/<line /g) ?? []).length;
  assert.ok(lineCount >= 6 && lineCount < 12, `expected 6 error-bar lines, got ${lineCount}`);
});

// ---------- Plot config parsing ----------

test('parsePlotBlock reads log and marker settings', () => {
  const cfg = parsePlotBlock('function: x\nlog_x: true\nlog_y: false\nmarker: square\n');
  assert.equal(cfg.logX, true);
  assert.equal(cfg.logY, false);
  assert.equal(cfg.marker, 'square');
});

test('inline CSV and named datasets produce scatter points', () => {
  const inline = parsePlotBlock('type: scatter\ndata: |\n  1,2\n  2,3.5\nxlabel: x');
  assert.equal(inline.data, '1,2\n2,3.5');
  assert.equal((renderPlotSvg(inline).match(/<circle /g) ?? []).length, 2);
  const html = renderHtml('```csv {name: decay}\ntime,concentration\n0,1.0\n1,0.905\n```\n\n```plot\ntype: scatter\ndataset: decay\n```');
  assert.equal((html.match(/<circle /g) ?? []).length, 2);
  assert.match(renderHtml('```plot\ntype: scatter\ndataset: missing\n```'), /Dataset not found: missing/);
});

test('circular dependencies are detected through unary expressions', () => {
  assert.deepEqual(detectCircularVars(new Map([['a', '-b'], ['b', 'a + 1']])), [['a', 'b', 'a']]);
});

test('invalid data and unsafe plot settings show diagnostics', () => {
  assert.match(renderPlotSvg({ type: 'scatter', data: '1,2\n3,4oops' }), /Invalid CSV/);
  assert.match(renderPlotSvg({ type: 'function', function: 'x', samples: 1000000000 }), /Invalid sample count/);
  assert.match(renderPlotSvg({ type: 'function', function: 'x', color: '#000" onload="bad' }), /Invalid plot color/);
});
