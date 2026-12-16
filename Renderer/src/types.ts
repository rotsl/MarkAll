// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

/**
 * MarkAll core types: document model, source ranges, diagnostics.
 *
 * The canonical source document is plain text. The parser produces an
 * abstract document model that carries source ranges so editors can map
 * visual edits back to precise byte offsets without rewriting unrelated
 * content.
 */

/** A half-open byte range into the source text. */
export interface SourceRange {
  /** Inclusive start offset, in UTF-16 code units. */
  start: number;
  /** Exclusive end offset, in UTF-16 code units. */
  end: number;
  /** 1-based line of the start offset. */
  startLine: number;
  /** 1-based line of the end offset. */
  endLine: number;
}

export type BlockKind =
  | 'frontmatter'
  | 'heading'
  | 'paragraph'
  | 'list'
  | 'taskList'
  | 'table'
  | 'blockquote'
  | 'codeFenced'
  | 'codeIndented'
  | 'mathBlock'
  | 'thematicBreak'
  | 'htmlBlock'
  | 'definitionList'
  | 'callout'
  | 'fencedExtension';

export interface InlineNode {
  type:
    | 'text'
    | 'code'
    | 'emphasis'
    | 'strong'
    | 'delete'
    | 'link'
    | 'image'
    | 'wikilink'
    | 'footnoteRef'
    | 'citation'
    | 'mathInline'
    | 'htmlInline'
    | 'lineBreak';
  range: SourceRange;
  text?: string;
  url?: string;
  attributes?: string;
  /** Resolved target path for wikilinks, populated by the graph builder. */
  target?: string;
  children?: InlineNode[];
  /** Raw source text of the inline node, preserved verbatim. */
  raw?: string;
}

export interface BlockBase {
  kind: BlockKind;
  range: SourceRange;
  /** Verbatim source text of the block, including delimiters. */
  raw: string;
}

export interface FrontmatterBlock extends BlockBase {
  kind: 'frontmatter';
  /** Parsed YAML mapping. Values are strings or nested records. */
  data: Record<string, unknown>;
  /** True if the front matter declared a markall version field. */
  declaredVersion: boolean;
}

export interface HeadingBlock extends BlockBase {
  kind: 'heading';
  level: number;
  /** Inline content of the heading. */
  inlines: InlineNode[];
  /** Slug used for internal anchors, derived from the text. */
  slug: string;
}

export interface ParagraphBlock extends BlockBase {
  kind: 'paragraph';
  inlines: InlineNode[];
}

export interface ListBlock extends BlockBase {
  kind: 'list' | 'taskList';
  ordered: boolean;
  /** 0-based indent depth for nested lists. */
  depth: number;
  items: ListItem[];
}

export interface ListItem {
  range: SourceRange;
  /** Task status: 'todo' | 'done' | null for plain list items. */
  task: 'todo' | 'done' | null;
  inlines: InlineNode[];
  /** Nested sub-items, if any. */
  children: ListItem[];
  raw: string;
}

export interface TableBlock extends BlockBase {
  kind: 'table';
  headers: string[];
  align: ('left' | 'center' | 'right' | null)[];
  rows: string[][];
}

export interface BlockquoteBlock extends BlockBase {
  kind: 'blockquote';
  children: Block[];
}

export interface CodeFencedBlock extends BlockBase {
  kind: 'codeFenced';
  /** Lowercased fence info string, e.g. "markwhen" or "python". */
  lang: string;
  /** Raw info string with original casing. */
  info: string;
  /** Code content between the fences, excluding the fences themselves. */
  code: string;
}

export interface MathBlockNode extends BlockBase {
  kind: 'mathBlock';
  /** Math content between the $$ delimiters. */
  code: string;
  /** Optional equation label, e.g. "eq:decay" from \label{...}. */
  label: string | null;
}

export interface FencedExtensionBlock extends BlockBase {
  kind: 'fencedExtension';
  /** Lowercased extension name, e.g. "markwhen", "plot", "vega-lite". */
  name: string;
  /** Raw info string after the extension name. */
  attributes: string;
  /** Body text between the fences. */
  body: string;
  /** True if the extension is recognised by MarkAll. */
  recognized: boolean;
}

export interface HtmlBlock extends BlockBase {
  kind: 'htmlBlock';
  html: string;
}

export interface DefinitionListBlock extends BlockBase {
  kind: 'definitionList';
  items: { term: string; descriptions: string[] }[];
}

export interface CalloutBlock extends BlockBase {
  kind: 'callout';
  /** Callout variant: note, tip, warning, etc. */
  variant: string;
  title: string | null;
  children: Block[];
}

export interface ThematicBreakBlock extends BlockBase {
  kind: 'thematicBreak';
}

export type Block =
  | FrontmatterBlock
  | HeadingBlock
  | ParagraphBlock
  | ListBlock
  | TableBlock
  | BlockquoteBlock
  | CodeFencedBlock
  | MathBlockNode
  | FencedExtensionBlock
  | HtmlBlock
  | DefinitionListBlock
  | CalloutBlock
  | ThematicBreakBlock;

/** Top-level document model. */
export interface Document {
  /** Original source text. */
  source: string;
  /** Parsed blocks in source order. */
  blocks: Block[];
  /** Diagnostics produced during parsing. */
  diagnostics: Diagnostic[];
  /** Detected format version from front matter, or null. */
  formatVersion: string | null;
}

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface Diagnostic {
  severity: DiagnosticSeverity;
  message: string;
  /** Source range the diagnostic applies to, if known. */
  range?: SourceRange;
  /** Machine-readable code for the diagnostic. */
  code: string;
}

/** Recognised fenced extension names that MarkAll renders natively. */
export const RECOGNIZED_EXTENSIONS = new Set<string>([
  'markwhen',
  'gantt',
  'timeline',
  'calendar',
  'mermaid',
  'plot',
  'slider',
  'computed',
  'vega',
  'vega-lite',
  'plotly',
  'graphviz',
  'csv',
  'json',
  'yaml',
  'html',
  'math',
  'typst',
]);

/** Returns true if the given info string names a recognised extension. */
export function isRecognizedExtension(name: string): boolean {
  return RECOGNIZED_EXTENSIONS.has(name.toLowerCase());
}
