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
  // Each of the two finite rows contributes one stem and two caps.
  const lineCount = (svg.match(/<line class="error-bar"/g) ?? []).length;
  assert.ok(lineCount === 6, `expected 6 error-bar lines, got ${lineCount}`);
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

test('publication graphics include calibrated axes and visible observations', () => {
  const line = renderPlotSvg({type:'line',data:'0,5\n1,10',xlabel:'Time (s)',ylabel:'Mass (g)'});
  assert.match(line,/Time \(s\)/);
  assert.match(line,/Mass \(g\)/);
  assert.match(line,/>10<\/text>/);
  const fit = renderPlotSvg({type:'regression', data:'1,2\n2,4\n3,6'});
  assert.equal((fit.match(/<circle /g)??[]).length,3);
  assert.match(fit,/R² = 1/);
  assert.match(renderPlotSvg({type:'correlation',data:'1,2\n1,3'}),/constant variable/);
  assert.match(renderPlotSvg({type:'confusion-matrix',data:'1.5,2\n0,3'}),/counts/);
});

test('functions break at undefined samples and log errors cannot emit NaN coordinates',()=>{
  const reciprocal = renderPlotSvg({type:'function',function:'1/x',domain:[-1,1],samples:10});
  assert.match(reciprocal,/<path d="M[^"]+M/);
  const invalid=renderPlotSvg({type:'scatter',data:'1,2,3\n2,3,1',errorBars:'2',logY:true});
  assert.match(invalid,/Invalid error bar/);
});

test('Greek alphabets, plain scripts and literal code', () => {
  const names='alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega'.split(' ');
  const upper=names.map(name=>name[0].toUpperCase()+name.slice(1));
  const html=renderHtml([...names,...upper.map(name=>'\\'+name)].join(' '));
  for (const glyph of 'αβγδεζηθικλμνξοπρστυφχψωΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ') assert.ok(html.includes(glyph),glyph);
  const prose=renderHtml('lambda_1 Iambda_1 \\epsilon_{12} e^x λ_i^2 x^{n+1} `lambda_1`');
  for (const text of ['λ<sub>1</sub>','ε<sub>12</sub>','e<sup>x</sup>','λ<sub>i</sub><sup>2</sup>','x<sup>n+1</sup>','<code>lambda_1</code>']) assert.ok(prose.includes(text),text);
  assert.equal(parsePlotBlock('function: \\lambda_1 * ε').function,'lambda_1 * epsilon');
});
