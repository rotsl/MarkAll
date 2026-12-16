// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

/**
 * Knowledge-graph stress test. Generates synthetic workspaces of 100,
 * 1 000 and 10 000 interconnected documents and measures indexing time,
 * graph construction time, query performance, and memory usage.
 *
 * Run with: node scripts/graph-stress.mjs
 *
 * Results are printed to stdout. They are not committed to the repository;
 * this is a private benchmark used to verify the engine scales.
 */

import { buildGraph, shortestPath, pageRank, orphanDocuments, unresolvedLinks, connectedComponents } from '../Renderer/dist/index.js';

function generateWorkspace(n) {
  const entries = [];
  for (let i = 0; i < n; i++) {
    // Each document links to a few neighbours to create a connected graph.
    const targets = [];
    const linkCount = Math.min(5, Math.max(1, Math.floor(Math.random() * 5)));
    for (let j = 0; j < linkCount; j++) {
      const t = Math.floor(Math.random() * n);
      if (t !== i) targets.push(t);
    }
    const wikilinks = targets.map((t) => `[[Doc${t}]]`).join(' and ');
    const tags = i % 3 === 0 ? '#topic-a' : i % 3 === 1 ? '#topic-b' : '#topic-c';
    const source = `---\nmarkall: 1.0\ntitle: Doc${i}\ntags: [topic]\n---\n# Doc${i}\n\nLinks to ${wikilinks}. ${tags}\n\n@cite${i % 50}.\n`;
    entries.push({ path: `doc${i}.ma`, source });
  }
  return entries;
}

function fmtMs(ms) {
  if (ms < 1000) return `${ms.toFixed(0)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

function fmtBytes(b) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KiB`;
  return `${(b / 1024 / 1024).toFixed(1)} MiB`;
}

function bench(label, n, fn) {
  const memBefore = process.memoryUsage().heapUsed;
  const t0 = performance.now();
  const result = fn();
  const t1 = performance.now();
  const memAfter = process.memoryUsage().heapUsed;
  console.log(`[${n} docs] ${label}: ${fmtMs(t1 - t0)} (heap delta ${fmtBytes(memAfter - memBefore)})`);
  return result;
}

for (const n of [100, 1000, 10000]) {
  console.log(`\n=== ${n} documents ===`);
  const entries = bench('generate workspace', n, () => generateWorkspace(n));
  const g = bench('build graph', n, () => buildGraph(entries));
  console.log(`  nodes: ${g.nodes.size}, edges: ${g.edges.length}`);
  bench('orphan detection', n, () => orphanDocuments(g).length);
  bench('unresolved links', n, () => unresolvedLinks(g).length);
  bench('connected components', n, () => connectedComponents(g).length);
  if (n <= 1000) {
    bench('PageRank (100 iters)', n, () => pageRank(g, { iterations: 100 }));
  }
  if (n <= 1000) {
    // Shortest path between two arbitrary documents.
    const from = `doc:doc0.ma`;
    const to = `doc:doc${Math.floor(n / 2)}.ma`;
    bench('shortest path', n, () => shortestPath(g, from, to)?.length ?? -1);
  }
}
