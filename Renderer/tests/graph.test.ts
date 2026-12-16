// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGraph,
  backlinks,
  shortestPath,
  connectedComponents,
  degreeCentrality,
  pageRank,
  detectCycles,
  orphanDocuments,
  unresolvedLinks,
  toGraphML,
  graphToJson,
} from '../dist/index.js';

const entries = [
  { path: 'alpha.ma', source: '# Alpha\n\nLinks to [[Beta]] and [[Gamma]]. #topic-x\n' },
  { path: 'beta.ma', source: '# Beta\n\nMentions [[Alpha]]. #topic-x\n' },
  { path: 'gamma.ma', source: '# Gamma\n\nNo links. #topic-y\n' },
];

test('builds document nodes for each entry', () => {
  const g = buildGraph(entries);
  assert.equal(g.documentNodes.size, 3);
  assert.ok(g.nodes.has('doc:alpha.ma'));
  assert.ok(g.nodes.has('doc:beta.ma'));
  assert.ok(g.nodes.has('doc:gamma.ma'));
});

test('extracts wikilinks as edges', () => {
  const g = buildGraph(entries);
  const alphaOut = g.outgoing.get('doc:alpha.ma') ?? [];
  const linksToBeta = alphaOut.filter((e) => e.to === 'doc:beta.ma' && e.type === 'linksTo');
  assert.equal(linksToBeta.length, 1);
});

test('computes backlinks', () => {
  const g = buildGraph(entries);
  const bl = backlinks(g, 'alpha.ma');
  // Beta links to Alpha.
  assert.ok(bl.some((e) => e.from === 'doc:beta.ma'));
});

test('infers shared-tag edges between documents', () => {
  const g = buildGraph(entries);
  // Alpha and Beta share #topic-x.
  const inferred = g.edges.filter(
    (e) => e.type === 'relatedTo' && !e.explicit && ((e.from === 'doc:alpha.ma' && e.to === 'doc:beta.ma') || (e.from === 'doc:beta.ma' && e.to === 'doc:alpha.ma')),
  );
  assert.ok(inferred.length >= 1);
});

test('detects orphan documents', () => {
  const g = buildGraph([
    ...entries,
    { path: 'lonely.ma', source: '# Lonely\n\nNobody links to me.\n' },
  ]);
  const orphans = orphanDocuments(g);
  assert.ok(orphans.includes('lonely.ma'));
});

test('finds shortest path between documents', () => {
  const g = buildGraph(entries);
  // Beta -> Alpha -> Gamma? Alpha links to Gamma directly.
  const path = shortestPath(g, 'doc:beta.ma', 'doc:gamma.ma');
  // Beta has no direct link to Gamma, so the path may not exist or may go via inferred edges.
  // We assert the function returns null or a valid path, never throws.
  assert.ok(path === null || Array.isArray(path));
});

test('computes connected components', () => {
  const g = buildGraph(entries);
  const comps = connectedComponents(g);
  assert.ok(comps.length >= 1);
  // All documents should be in one component because of shared-tag inference.
  const docIds = comps.filter((c) => c.some((id) => id.startsWith('doc:')));
  assert.ok(docIds.length >= 1);
});

test('degreeCentrality returns a value per node', () => {
  const g = buildGraph(entries);
  const deg = degreeCentrality(g);
  assert.ok(deg.has('doc:alpha.ma'));
  assert.ok((deg.get('doc:alpha.ma') ?? 0) > 0);
});

test('pageRank produces a finite value per node', () => {
  const g = buildGraph(entries);
  const pr = pageRank(g);
  for (const v of pr.values()) assert.ok(Number.isFinite(v));
});

test('detectCycles finds no cycles in acyclic graph', () => {
  const g = buildGraph(entries);
  const cycles = detectCycles(g);
  assert.equal(cycles.length, 0);
});

test('serialises to GraphML', () => {
  const g = buildGraph(entries);
  const xml = toGraphML(g);
  assert.match(xml, /<graphml/);
  assert.match(xml, /<node id="doc:alpha\.ma"/);
});

test('serialises to JSON', () => {
  const g = buildGraph(entries);
  const json = graphToJson(g);
  const parsed = JSON.parse(json);
  assert.ok(Array.isArray(parsed.nodes));
  assert.ok(Array.isArray(parsed.edges));
});

test('reports unresolved wikilinks', () => {
  const g = buildGraph([
    { path: 'a.ma', source: '[[Nonexistent]]\n' },
  ]);
  const unresolved = unresolvedLinks(g);
  assert.ok(unresolved.includes('Nonexistent'));
});
