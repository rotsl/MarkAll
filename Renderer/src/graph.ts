// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { parse } from './parser.js';
import { slugify } from './sourceMap.js';
import type {
  Block,
  Document,
  FencedExtensionBlock,
  HeadingBlock,
  InlineNode,
  ListItem,
  ParagraphBlock,
} from './types.js';

export type NodeType =
  | 'document'
  | 'heading'
  | 'tag'
  | 'concept'
  | 'person'
  | 'project'
  | 'task'
  | 'milestone'
  | 'timelineEvent'
  | 'equation'
  | 'variable'
  | 'dataset'
  | 'figure'
  | 'citation'
  | 'bibEntry'
  | 'image'
  | 'attachment'
  | 'url';

export type EdgeType =
  | 'linksTo'
  | 'referencedBy'
  | 'contains'
  | 'relatedTo'
  | 'dependsOn'
  | 'blocks'
  | 'supports'
  | 'contradicts'
  | 'cites'
  | 'derivedFrom'
  | 'usesDataset'
  | 'usesEquation'
  | 'partOfProject'
  | 'occursBefore'
  | 'occursAfter'
  | 'sameConcept';

export interface GraphNode {
  id: string;
  type: NodeType;
  label: string;
  /** Path or identifier of the source document, if applicable. */
  document?: string;
  /** Source range within the document, if applicable. */
  range?: { startLine: number; endLine: number };
  /** Tags carried by this node. */
  tags: string[];
  /** Whether this node was explicitly authored (true) or inferred (false). */
  explicit: boolean;
}

export interface GraphEdge {
  from: string;
  to: string;
  type: EdgeType;
  explicit: boolean;
  /** Source range where the edge was declared, if known. */
  range?: { startLine: number; endLine: number };
}

export interface KnowledgeGraph {
  nodes: Map<string, GraphNode>;
  edges: GraphEdge[];
  /** Set of "from\x00to\x00type\x00explicit" keys for O(1) edge dedup. */
  edgeKeys: Set<string>;
  /** Map from document path to its node id. */
  documentNodes: Map<string, string>;
  /** Map from heading slug to its node id, scoped per document. */
  headingNodes: Map<string, string>;
  /** Map from tag to its node id. */
  tagNodes: Map<string, string>;
  /** Reverse adjacency: nodeId -> incoming edges. */
  incoming: Map<string, GraphEdge[]>;
  /** Forward adjacency: nodeId -> outgoing edges. */
  outgoing: Map<string, GraphEdge[]>;
}

export interface WorkspaceEntry {
  /** Relative path within the workspace, e.g. "notes/idea.ma". */
  path: string;
  absolutePath?: string;
  source: string;
}

/** Build a knowledge graph from a set of workspace documents. */
export function buildGraph(entries: WorkspaceEntry[]): KnowledgeGraph {
  const g: KnowledgeGraph = {
    nodes: new Map(),
    edges: [],
    edgeKeys: new Set(),
    documentNodes: new Map(),
    headingNodes: new Map(),
    tagNodes: new Map(),
    incoming: new Map(),
    outgoing: new Map(),
  };

  // First pass: create document, heading, tag, citation, equation nodes.
  for (const entry of entries) {
    addDocument(g, entry);
  }

  // Second pass: resolve wikilinks and cross-references into edges.
  for (const entry of entries) {
    resolveLinks(g, entry, entries);
  }

  // Third pass: infer edges from shared tags (BM25-like similarity).
  inferTagEdges(g);

  rebuildAdjacency(g);
  return g;
}

function addDocument(g: KnowledgeGraph, entry: WorkspaceEntry): void {
  const docId = `doc:${entry.path}`;
  const doc = parse(entry.source);
  const title = extractTitle(doc, entry.path);
  const docNode: GraphNode = {
    id: docId,
    type: 'document',
    label: title,
    document: entry.path,
    tags: extractDocTags(doc),
    explicit: true,
  };
  g.nodes.set(docId, docNode);
  g.documentNodes.set(entry.path, docId);
  for (const tag of docNode.tags) {
    ensureTagNode(g, tag);
    addEdge(g, docId, `tag:${tag}`, 'relatedTo', true);
  }

  for (const block of doc.blocks) {
    if (block.kind === 'heading') {
      const hid = `${docId}#h:${block.slug}`;
      g.nodes.set(hid, {
        id: hid,
        type: 'heading',
        label: stripInlines(block.inlines),
        document: entry.path,
        range: { startLine: block.range.startLine, endLine: block.range.endLine },
        tags: [],
        explicit: true,
      });
      g.headingNodes.set(`${entry.path}#${block.slug}`, hid);
      addEdge(g, docId, hid, 'contains', true);
    } else if (block.kind === 'mathBlock' && block.label) {
      const eqId = `eq:${entry.path}#${block.label}`;
      g.nodes.set(eqId, {
        id: eqId,
        type: 'equation',
        label: block.label,
        document: entry.path,
        range: { startLine: block.range.startLine, endLine: block.range.endLine },
        tags: [],
        explicit: true,
      });
      addEdge(g, docId, eqId, 'contains', true);
    } else if (block.kind === 'fencedExtension') {
      const ext = block as FencedExtensionBlock;
      if (ext.name === 'csv' || ext.name === 'json') {
        const dsId = `ds:${entry.path}#${ext.range.startLine}`;
        g.nodes.set(dsId, {
          id: dsId,
          type: 'dataset',
          label: `${entry.path} dataset L${ext.range.startLine}`,
          document: entry.path,
          range: { startLine: ext.range.startLine, endLine: ext.range.endLine },
          tags: [],
          explicit: true,
        });
        addEdge(g, docId, dsId, 'contains', true);
      }
    }
  }
  const datasets = new Map<string,string>();
  for (const block of doc.blocks) {
    if (block.kind !== 'fencedExtension' || !['csv','json'].includes(block.name)) continue;
    const name = /\bname\s*:\s*["']?([\w.-]+)/.exec(block.attributes)?.[1];
    if (name) datasets.set(name,'ds:'+entry.path+'#'+block.range.startLine);
  }
  for (const block of doc.blocks) {
    if (block.kind !== 'fencedExtension' || block.name !== 'plot') continue;
    const name = /^\s*dataset:\s*([\w.-]+)/m.exec(block.body)?.[1];
    const dataset = name && datasets.get(name);
    if (!dataset) continue;
    const id = 'plot:'+entry.path+'#'+block.range.startLine;
    g.nodes.set(id,{id,type:'figure',label:'Plot of '+name,document:entry.path,tags:[],explicit:true});
    addEdge(g,docId,id,'contains',true);
    addEdge(g,id,dataset,'usesDataset',true);
  }
}

function ensureTagNode(g: KnowledgeGraph, tag: string): void {
  const id = `tag:${tag}`;
  if (!g.nodes.has(id)) {
    g.nodes.set(id, {
      id,
      type: 'tag',
      label: `#${tag}`,
      tags: [],
      explicit: true,
    });
    g.tagNodes.set(tag, id);
  }
}

function resolveLinks(
  g: KnowledgeGraph,
  entry: WorkspaceEntry,
  all: WorkspaceEntry[],
): void {
  const doc = parse(entry.source);
  const docId = `doc:${entry.path}`;
  for (const block of doc.blocks) {
    const inlines = blockInlines(block);
    for (const inline of inlines) {
      const reference = inline.type==='wikilink'?inline.target:inline.type==='link' && /\.(ma|md|mw)(?:#.*)?$/i.test(inline.url??'')?inline.url:undefined;
      if (reference) {
        const target = resolveWikilink(reference, entry.path, all);
        if (target) {
          const targetId = `doc:${target}`;
          if (g.nodes.has(targetId)) {
            addEdge(g, docId, targetId, 'linksTo', true, lineRange(inline));
            addEdge(g, targetId, docId, 'referencedBy', false, lineRange(inline));
            const anchor = reference.split('#')[1];
            if (anchor) {
              const id = g.headingNodes.get(target+'#'+anchor) ?? g.headingNodes.get(target+'#'+slugify(anchor));
              if (id) addEdge(g,docId,id,'linksTo',true,lineRange(inline));
            }
          }
        } else {
          // Unresolved link: record an orphan edge target so it can be
          // reported by graph diagnostics.
          const orphanId = `unresolved:${reference}`;
          if (!g.nodes.has(orphanId)) {
            g.nodes.set(orphanId, {
              id: orphanId,
              type: 'concept',
              label: reference,
              tags: [],
              explicit: false,
            });
          }
          addEdge(g, docId, orphanId, 'linksTo', true, lineRange(inline));
        }
      } else if (inline.type === 'citation' && inline.text) {
        const citeId = `cite:${inline.text}`;
        if (!g.nodes.has(citeId)) {
          g.nodes.set(citeId, {
            id: citeId,
            type: 'citation',
            label: `@${inline.text}`,
            tags: [],
            explicit: true,
          });
        }
        addEdge(g, docId, citeId, 'cites', true, lineRange(inline));
      }
    }
  }
}

function lineRange(inline: InlineNode): { startLine: number; endLine: number } | undefined {
  if (inline.range) return { startLine: inline.range.startLine, endLine: inline.range.endLine };
  return undefined;
}

function resolveWikilink(
  target: string,
  fromPath: string,
  all: WorkspaceEntry[],
): string | null {
  try {target=decodeURIComponent(target.replace(/^file:\/\//,''));} catch {return null;}
  if(target.startsWith('/')) return all.find(e=>e.absolutePath===target.split('#')[0])?.path ?? null;
  const name = target.split('#')[0]!.toLowerCase().replace(/\.(ma|md|mw)$/,'');
  if (!name) return fromPath;
  const folder = fromPath.slice(0,fromPath.lastIndexOf('/')+1).toLowerCase();
  const matches = all.filter(e => {
    const path = e.path.toLowerCase().replace(/\.(ma|md|mw)$/,'');
    return path===name || path===folder+name || path.split('/').pop()===name;
  });
  return matches.find(e=>e.path.toLowerCase().replace(/\.(ma|md|mw)$/,'')===folder+name)?.path ??
    (matches.length===1 ? matches[0]!.path : null);
}


function inferTagEdges(g: KnowledgeGraph): void {
  // For every pair of documents that share at least one tag, add an inferred
  // relatedTo edge. This is the local, deterministic analogue of a
  // similarity suggestion, without any remote embedding API.
  //
  // Bucket documents by tag so the cost is O(total tag occurrences) plus
  // O(sum of bucket sizes squared). To keep large workspaces tractable, each
  // bucket contributes at most MAX_INFERRED_EDGES_PER_TAG inferred edges;
  // beyond that the relationship is available on demand through the tag
  // node rather than materialised as a pairwise edge. This is a deliberate
  // engineering tradeoff: materialising tens of millions of inferred edges
  // does not help the user and exhausts memory.
  const MAX_INFERRED_EDGES_PER_TAG = 5000;
  const docs = [...g.documentNodes.values()];
  const byTag = new Map<string, string[]>();
  for (const id of docs) {
    const node = g.nodes.get(id);
    if (!node) continue;
    for (const tag of node.tags) {
      let bucket = byTag.get(tag);
      if (!bucket) {
        bucket = [];
        byTag.set(tag, bucket);
      }
      bucket.push(id);
    }
  }
  for (const bucket of byTag.values()) {
    let added = 0;
    for (let i = 0; i < bucket.length && added < MAX_INFERRED_EDGES_PER_TAG; i++) {
      for (let j = i + 1; j < bucket.length && added < MAX_INFERRED_EDGES_PER_TAG; j++) {
        addEdge(g, bucket[i]!, bucket[j]!, 'relatedTo', false);
        added += 1;
      }
    }
  }
}

function addEdge(
  g: KnowledgeGraph,
  from: string,
  to: string,
  type: EdgeType,
  explicit: boolean,
  range?: { startLine: number; endLine: number },
): void {
  // Deduplicate with an O(1) set lookup keyed by from/to/type/explicit.
  const key = `${from}\u0000${to}\u0000${type}\u0000${explicit ? 1 : 0}`;
  if (g.edgeKeys.has(key)) return;
  g.edgeKeys.add(key);
  g.edges.push({ from, to, type, explicit, range });
}

function rebuildAdjacency(g: KnowledgeGraph): void {
  g.incoming.clear();
  g.outgoing.clear();
  for (const e of g.edges) {
    if (!g.outgoing.has(e.from)) g.outgoing.set(e.from, []);
    g.outgoing.get(e.from)!.push(e);
    if (!g.incoming.has(e.to)) g.incoming.set(e.to, []);
    g.incoming.get(e.to)!.push(e);
  }
}

function extractTitle(doc: Document, fallback: string): string {
  const fm = doc.blocks.find((b) => b.kind === 'frontmatter');
  if (fm && fm.kind === 'frontmatter') {
    const t = fm.data['title'];
    if (typeof t === 'string') return t;
  }
  const h = doc.blocks.find((b): b is HeadingBlock => b.kind === 'heading');
  if (h) return stripInlines(h.inlines);
  return fallback.split('/').pop()!.replace(/\.(ma|md|mw)$/i, '');
}

function extractDocTags(doc: Document): string[] {
  const tags = new Set<string>();
  const fm = doc.blocks.find((b) => b.kind === 'frontmatter');
  if (fm && fm.kind === 'frontmatter') {
    const t = fm.data['tags'];
    if (Array.isArray(t)) {
      for (const tag of t) if (typeof tag === 'string') tags.add(tag.toLowerCase());
    }
  }
  for (const block of doc.blocks) {
    for (const inline of blockInlines(block)) {
      if (inline.type === 'text' && inline.text) {
        const matches = inline.text.match(/(?:^|\s)#([a-z][\w-]*)/gi);
        if (matches) {
          for (const m of matches) tags.add(m.trim().toLowerCase().slice(1));
        }
      }
    }
  }
  return [...tags];
}

function blockInlines(block: Block): InlineNode[] {
  switch (block.kind) {
    case 'heading':
    case 'paragraph':
      return block.inlines;
    case 'list':
    case 'taskList':
      return block.items.flatMap((i: ListItem) => i.inlines);
    case 'blockquote':
    case 'callout':
      return block.children.flatMap(blockInlines);
    default:
      return [];
  }
}

function stripInlines(inlines: InlineNode[]): string {
  return inlines.map((i) => i.text ?? '').join('');
}

/** Backlinks for a document: edges of type referencedBy pointing to it. */
export function backlinks(g: KnowledgeGraph, docPath: string): GraphEdge[] {
  const id = g.documentNodes.get(docPath);
  if (!id) return [];
  return (g.incoming.get(id) ?? []).filter((e) => e.type === 'linksTo');
}

/** Shortest path between two nodes using BFS. Returns null if unreachable. */
export function shortestPath(
  g: KnowledgeGraph,
  from: string,
  to: string,
): string[] | null {
  if (from === to) return [from];
  const visited = new Set<string>([from]);
  const queue: { id: string; path: string[] }[] = [{ id: from, path: [from] }];
  while (queue.length > 0) {
    const { id, path } = queue.shift()!;
    for (const e of g.outgoing.get(id) ?? []) {
      if (visited.has(e.to)) continue;
      const newPath = [...path, e.to];
      if (e.to === to) return newPath;
      visited.add(e.to);
      queue.push({ id: e.to, path: newPath });
    }
  }
  return null;
}

/** Connected components via union-find. */
export function connectedComponents(g: KnowledgeGraph): string[][] {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    if (!parent.has(x)) parent.set(x, x);
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let cur = x;
    while (parent.get(cur) !== root) {
      const next = parent.get(cur)!;
      parent.set(cur, root);
      cur = next;
    }
    return root;
  };
  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(ra, rb);
  };
  for (const id of g.nodes.keys()) find(id);
  for (const e of g.edges) union(e.from, e.to);
  const groups = new Map<string, string[]>();
  for (const id of g.nodes.keys()) {
    const root = find(id);
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root)!.push(id);
  }
  return [...groups.values()];
}

/** Degree centrality: number of incident edges per node. */
export function degreeCentrality(g: KnowledgeGraph): Map<string, number> {
  const deg = new Map<string, number>();
  for (const id of g.nodes.keys()) deg.set(id, 0);
  for (const e of g.edges) {
    deg.set(e.from, (deg.get(e.from) ?? 0) + 1);
    deg.set(e.to, (deg.get(e.to) ?? 0) + 1);
  }
  return deg;
}

/** PageRank over the graph. Deterministic, no remote calls. */
export function pageRank(
  g: KnowledgeGraph,
  opts: { damping?: number; iterations?: number; tolerance?: number } = {},
): Map<string, number> {
  const damping = opts.damping ?? 0.85;
  const iterations = opts.iterations ?? 100;
  const tolerance = opts.tolerance ?? 1e-6;
  const ids = [...g.nodes.keys()];
  const n = ids.length;
  if (n === 0) return new Map();
  const idx = new Map<string, number>();
  ids.forEach((id, i) => idx.set(id, i));
  const outCount = new Array(n).fill(0);
  for (const e of g.edges) outCount[idx.get(e.from)!] += 1;
  let rank = new Array(n).fill(1 / n);
  for (let it = 0; it < iterations; it++) {
    const next = new Array(n).fill((1 - damping) / n);
    for (const e of g.edges) {
      const fromIdx = idx.get(e.from)!;
      if (outCount[fromIdx] === 0) continue;
      next[idx.get(e.to)!] += (damping * rank[fromIdx]!) / outCount[fromIdx]!;
    }
    // Distribute dangling mass.
    let dangling = 0;
    for (let i = 0; i < n; i++) if (outCount[i] === 0) dangling += damping * rank[i]! / n;
    for (let i = 0; i < n; i++) next[i]! += dangling;
    let diff = 0;
    for (let i = 0; i < n; i++) diff += Math.abs(next[i]! - rank[i]!);
    rank = next;
    if (diff < tolerance) break;
  }
  const result = new Map<string, number>();
  ids.forEach((id, i) => result.set(id, rank[i]!));
  return result;
}

/** Detect cycles in the dependency subgraph (dependsOn, blocks, etc.). */
export function detectCycles(g: KnowledgeGraph, edgeTypes: EdgeType[] = ['dependsOn', 'blocks']): string[][] {
  const allowed = new Set(edgeTypes);
  const edges = g.edges.filter((e) => allowed.has(e.type));
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    if (!adj.has(e.from)) adj.set(e.from, []);
    adj.get(e.from)!.push(e.to);
  }
  const cycles: string[][] = [];
  const state = new Map<string, 'white' | 'gray' | 'black'>();

  const dfs = (node: string, stack: string[]): boolean => {
    state.set(node, 'gray');
    stack.push(node);
    for (const next of adj.get(node) ?? []) {
      const s = state.get(next);
      if (s === 'gray') {
        const startIdx = stack.indexOf(next);
        if (startIdx >= 0) cycles.push([...stack.slice(startIdx), next]);
      } else if (s !== 'black') {
        dfs(next, stack);
      }
    }
    stack.pop();
    state.set(node, 'black');
    return false;
  };

  for (const id of g.nodes.keys()) {
    if (!state.has(id)) dfs(id, []);
  }
  return cycles;
}

/** Documents with no incoming links. */
export function orphanDocuments(g: KnowledgeGraph): string[] {
  const orphans: string[] = [];
  for (const [path, id] of g.documentNodes) {
    const incoming = g.incoming.get(id) ?? [];
    if (!incoming.some((e) => e.type === 'linksTo')) orphans.push(path);
  }
  return orphans;
}

/** Unresolved wikilink targets. */
export function unresolvedLinks(g: KnowledgeGraph): string[] {
  const out: string[] = [];
  for (const node of g.nodes.values()) {
    if (node.id.startsWith('unresolved:')) out.push(node.label);
  }
  return out;
}

/** Serialize the graph to GraphML XML. */
export function toGraphML(g: KnowledgeGraph): string {
  let out = '<?xml version="1.0" encoding="UTF-8"?>\n';
  out += '<graphml xmlns="http://graphml.graphdrawing.org/xmlns">\n';
  out += '  <key id="label" for="node" attr.name="label" attr.type="string"/>\n';
  out += '  <key id="type" for="node" attr.name="type" attr.type="string"/>\n';
  out += '  <key id="etype" for="edge" attr.name="type" attr.type="string"/>\n';
  out += '  <graph id="G" edgedefault="directed">\n';
  for (const node of g.nodes.values()) {
    out += `    <node id="${esc(node.id)}">\n`;
    out += `      <data key="label">${esc(node.label)}</data>\n`;
    out += `      <data key="type">${esc(node.type)}</data>\n`;
    out += '    </node>\n';
  }
  for (let i = 0; i < g.edges.length; i++) {
    const e = g.edges[i]!;
    out += `    <edge id="e${i}" source="${esc(e.from)}" target="${esc(e.to)}">\n`;
    out += `      <data key="etype">${esc(e.type)}</data>\n`;
    out += '    </edge>\n';
  }
  out += '  </graph>\n</graphml>\n';
  return out;
}

/** Serialize the graph to JSON. */
export function graphToJson(g: KnowledgeGraph): string {
  return JSON.stringify(
    {
      nodes: [...g.nodes.values()],
      edges: g.edges,
    },
    null,
    2,
  );
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** Re-slug a heading anchor; exported for tests. */
export function headingSlug(text: string): string {
  return slugify(text);
}
