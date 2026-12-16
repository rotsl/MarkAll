// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

/**
 * MarkAll shared rendering, parsing, graph, timeline, scheduling and
 * science engine. This package is consumed by the native Apple-platform
 * shell through a WebKit bridge and by the standalone `markall` CLI.
 */

export * from './types.js';
export { parse, parseInline } from './parser.js';
export { parseYaml } from './yaml.js';
export {
  computeLineStarts,
  lineFor,
  range,
  slugify,
} from './sourceMap.js';
export {
  stringify,
  stringifyBlocks,
  emitDocument,
} from './serializer.js';
export {
  convert,
  formatReport,
  looksLikeMarkwhen,
} from './converter.js';
export type {
  ConversionMode,
  ConversionReportEntry,
  ConversionResult,
  TargetFormat,
} from './converter.js';
export {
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
  headingSlug,
} from './graph.js';
export type {
  EdgeType,
  GraphEdge,
  GraphNode,
  KnowledgeGraph,
  NodeType,
  WorkspaceEntry,
} from './graph.js';
export {
  parseMarkwhen,
  isValidDate,
  toDateMs,
} from './timeline.js';
export type {
  TimelineDocument,
  TimelineEvent,
  TimelineSection,
} from './timeline.js';
export {
  schedule,
  DEFAULT_CALENDAR,
} from './schedule.js';
export type {
  DependencyType,
  ScheduleResult,
  Task,
  TaskDependency,
  WorkingCalendar,
} from './schedule.js';
export {
  evaluate,
  detectCircularVars,
} from './math.js';
export type { ExprContext, EvalResult, ExprValue } from './math.js';
export {
  parsePlotBlock,
  sampleFunction,
  parseCsvData,
  renderPlotSvg,
} from './plot.js';
export type { PlotConfig, PlotType } from './plot.js';
export {
  extractMapack,
  normaliseEntryPath,
  isInside,
  sha256Hex,
  buildManifest,
  MAX_UNCOMPRESSED_BYTES,
  MAX_ENTRIES,
} from './mapack.js';
export type {
  MapackManifest,
  MapackManifestEntry,
  ExtractOptions,
  ExtractResult,
} from './mapack.js';
export {
  sanitiseHtml,
  sanitiseSvg,
  RENDERER_CSP,
} from './security.js';
export { renderHtml } from './renderer.js';
export type { RenderOptions } from './renderer.js';
export { validate } from './validator.js';
export type { ValidationResult } from './validator.js';
export { RECOGNIZED_EXTENSIONS, isRecognizedExtension } from './types.js';

export const VERSION = '0.1.0';
