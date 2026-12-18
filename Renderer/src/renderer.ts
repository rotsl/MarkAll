// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { publication, type Publication } from './publication.js';
import { dataset } from './datasets.js';
import Papa from 'papaparse';
import { mathNames, notation } from './notation.js';
import katex from 'katex';
import { renderMedia } from './media.js';
import { parse, parseInline } from './parser.js';
import { parsePlotBlock, renderPlotSvg } from './plot.js';
import { isSafeUrl, sanitiseHtml, sanitiseSvg, RENDERER_CSP } from './security.js';
import type {
  Block,
  Document,
  FencedExtensionBlock,
  HeadingBlock,
  InlineNode,
  ListItem,
} from './types.js';

export interface RenderOptions {
  /** Whether to inline plot SVGs (true) or emit a placeholder (false). */
  inlinePlots?: boolean;
  /** Whether to sanitise raw HTML blocks. Default true. */
  sanitise?: boolean;
  /** TeX macros available when rendering equations. */
  macros?: Record<string, string>;
  /** Emit TeX delimiters for the interactive WebView typesetter. */
  bibliography?: string;
  citations?: Map<string,{reference:string,inText:string}>;
  publication?: Publication;
  assets?: Record<string,string>;
  mathSource?: boolean;
  /** Document title override. */
  title?: string;
  /** Named datasets found in the document. */
  datasets?: Map<string, string>;
  /** Variables used by interactive plots. */
  variables?: Map<string, number | boolean>;
}

/** Render a MarkAll document to a self-contained HTML page. */
export function renderHtml(source: string, opts: RenderOptions = {}): string {
  const doc = parse(source);
  const title = opts.title ?? docTitle(doc);
  const datasets = new Map<string, string>();
  for (const block of doc.blocks) {
    if (block.kind !== 'fencedExtension' || (block.name !== 'csv' && block.name !== 'json')) continue;
    const name = /\bname\s*:\s*["']?([\w.-]+)/.exec(block.attributes)?.[1];
    if (!name) continue;
    try {
      datasets.set(name,Papa.unparse(dataset(block),{newline:'\n'}));
    } catch {
      // Leave the source visible and let the plot report a missing dataset.
    }
  }
  const renderOptions = { ...opts, publication:publication(doc, opts.bibliography), datasets, macros: opts.macros ?? frontmatterMacros(doc) };
  if(opts.citations) {
    renderOptions.publication.numbers=new Map([...opts.citations.keys()].map((key,i)=>[key,i+1]));
    renderOptions.publication.references=[...opts.citations.values()].map(v=>v.reference);
  }
  const body = renderBody(doc, renderOptions);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta http-equiv="Content-Security-Policy" content="${RENDERER_CSP}">
<style>
:root { color-scheme: light dark; }
body { font-family: -apple-system, system-ui, sans-serif; max-width: 760px; margin: 2rem auto; padding: 0 1rem; line-height: 1.6; }
h1, h2, h3 { line-height: 1.25; }
pre { background: rgba(0,0,0,0.04); padding: 0.75rem 1rem; border-radius: 4px; overflow-x: auto; }
code { font-family: ui-monospace, monospace; }
table { border-collapse: collapse; }
th, td { border: 1px solid #ccc; padding: 0.3rem 0.6rem; }
.callout { border-left: 3px solid #1f6feb; padding: 0.5rem 1rem; background: rgba(31,111,235,0.05); margin: 1rem 0; }
.math-display { margin: 1rem 0; overflow-x: auto; text-align: center; }
.math-display .katex { display: block; }
.math-inline { display: inline-block; max-width: 100%; vertical-align: middle; }
img, audio, video, svg { max-width: 100%; height: auto; }
</style>
</head>
<body>
${body}
</body>
</html>
`;
}

function renderBody(doc: Document, opts: RenderOptions): string {
  let out = '';
  for (const block of doc.blocks) {
    out += renderBlock(block, opts) + '\n';
  }
  const refs = opts.publication?.references;
  if (refs?.length) {
    const list = '<ol class="references"'+(opts.citations?' style="list-style:none"':'')+'>'+refs.map((ref,i)=>'<li id="bib-'+(i+1)+'">'+esc(ref)+'</li>').join('')+'</ol>';
    const heading = /<h[1-6] id="references">References<\/h[1-6]>/i;
    out = heading.test(out) ? out.replace(heading,match=>match+list) : out+'<h2>References</h2>'+list;
  }
  return out;
}

function rawHtml(html:string,opts:RenderOptions):string {
  // Retain exact source for interchange without installing event handlers in the live DOM.
  if (opts.sanitise===false) return html;
  const original = /(?:javascript\s*:|\bon[\w-]+\s*=)/i.test(html)
    ? '<template class="html-source">'+esc(html)+'</template>' : '';
  return '<div class="raw-html">'+sanitiseHtml(html)+'</div>'+original;
}

function renderBlock(block: Block, opts: RenderOptions): string {
  switch (block.kind) {
    case 'frontmatter':
      return '';
    case 'heading': {
      const tag = `h${Math.min(6, Math.max(1, block.level))}`;
      return `<${tag} id="${esc(block.slug)}">${renderInlines(block.inlines, opts)}</${tag}>`;
    }
    case 'paragraph':
      return `<p>${renderInlines(block.inlines, opts)}</p>`;
    case 'thematicBreak':
      return '<hr>';
    case 'codeFenced':
      return `<pre><code class="language-${esc(block.lang)}">${esc(block.code)}</code></pre>`;
    case 'mathBlock':
      return (block.label ? '<span id="'+esc(block.label)+'"></span>' : '') + `<div class="math math-display">${opts.mathSource ? `$$${esc(mathNames(block.code, opts.macros))}$$` : renderMath(block.code, true, opts.macros)}</div>`;
    case 'fencedExtension':
      return renderExtension(block, opts);
    case 'blockquote':
      return `<blockquote>${block.children.map((b) => renderBlock(b, opts)).join('\n')}</blockquote>`;
    case 'callout':
      return `<aside class="callout callout-${esc(block.variant)}">${block.children.map((b) => renderBlock(b, opts)).join('\n')}</aside>`;
    case 'table': {
      let t = '<table data-line="'+block.range.startLine+'"><thead><tr>';
      for (let i = 0; i < block.headers.length; i++) {
        const a = block.align[i] ?? null;
        const style = a ? ` style="text-align:${a}"` : '';
        t += `<th${style}>${renderInlines(parseInline(block.headers[i]!), opts)}</th>`;
      }
      t += '</tr></thead><tbody>';
      for (const row of block.rows) {
        t += '<tr>';
        for (let i = 0; i < row.length; i++) {
          const a = block.align[i] ?? null;
          const style = a ? ` style="text-align:${a}"` : '';
          t += `<td${style}>${renderInlines(parseInline(row[i]!), opts)}</td>`;
        }
        t += '</tr>';
      }
      t += '</tbody></table>';
      return t;
    }
    case 'list':
    case 'taskList': {
      const tag = block.ordered ? 'ol' : 'ul';
      const items = block.items.map((it) => renderItem(it, opts)).join('');
      return `<${tag}>${items}</${tag}>`;
    }
    case 'htmlBlock':
      return rawHtml(block.html,opts);
    case 'definitionList': {
      let t = '<dl>';
      for (const it of block.items) {
        t += `<dt>${esc(it.term)}</dt>`;
        for (const d of it.descriptions) t += `<dd>${esc(d)}</dd>`;
      }
      t += '</dl>';
      return t;
    }
  }
}

function renderItem(item: ListItem, opts: RenderOptions): string {
  const checkbox = item.task ? `<input type="checkbox" data-line="${item.range.startLine}" disabled${item.task === 'done' ? ' checked' : ''}> ` : '';
  return `<li>${checkbox}${renderInlines(item.inlines, opts)}${item.children.length > 0 ? `<ul>${item.children.map((child) => renderItem(child, opts)).join('')}</ul>` : ''}</li>`;
}

function renderInlines(inlines: InlineNode[], opts: RenderOptions): string {
  return inlines.map((node) => renderInline(node, opts)).join('');
}

function renderInline(node: InlineNode, opts: RenderOptions): string {
  switch (node.type) {
    case 'text':
      return notation(esc(node.text ?? '')).replace(/\\ref\{([\w:.-]+)\}/g,(original,key)=>{
        const label = opts.publication?.labels.get(key);
        return label ? '<a href="#'+key+'">'+esc(label)+'</a>' : original;
      });
    case 'code':
      return `<code>${esc(node.text ?? '')}</code>`;
    case 'emphasis':
      return `<em>${notation(esc(node.text ?? ''))}</em>`;
    case 'strong':
      return `<strong>${notation(esc(node.text ?? ''))}</strong>`;
    case 'delete':
      return `<del>${notation(esc(node.text ?? ''))}</del>`;
    case 'link':
      if (!node.url?.startsWith('file:///') && !isSafeUrl(node.url ?? '')) {
        return esc(node.text ?? '')+'<template class="link-source">'+esc(node.raw ?? '')+'</template>';
      }
      return `<a href="${esc(node.url ?? '')}">${esc(node.text ?? '')}</a>`;
    case 'image':
      return renderMedia(node, opts.assets, esc);
    case 'wikilink':
      return `<a class="wikilink" href="#${esc(node.target ?? '')}">${esc(node.text ?? node.target ?? '')}</a>`;
    case 'footnoteRef':
      return `<sup><a href="#fn-${esc(node.text ?? '')}">${esc(node.text ?? '')}</a></sup>`;
    case 'citation': {
      const n = opts.publication?.numbers.get(node.text ?? '');
      if (n) return '<cite><a href="#bib-'+n+'">'+esc(opts.citations?.get(node.text!)?.inText ?? '['+n+']')+'</a></cite>';
      return `<cite>${esc(node.text ?? '')}</cite>`;
    }
    case 'mathInline':
      return `<span class="math math-inline">${opts.mathSource ? `$${esc(mathNames(node.text ?? '', opts.macros))}$` : renderMath(node.text ?? '', false, opts.macros)}</span>`;
    case 'htmlInline':
      return sanitiseHtml(node.raw ?? '');
    case 'lineBreak':
      return '<br>';
  }
}

function renderMath(expression: string, displayMode: boolean, macros?: Record<string, string>): string {
  return katex.renderToString(mathNames(expression, macros), {
    displayMode,
    output: 'mathml',
    throwOnError: false,
    trust: false,
    macros,
  });
}

function renderExtension(block: FencedExtensionBlock, opts: RenderOptions): string {
  switch (block.name) {
    case 'plot': {
      if (opts.inlinePlots === false) {
        return `<div class="plot-placeholder" data-plot="${esc(block.body)}">[plot]</div>`;
      }
      const cfg = parsePlotBlock(block.body);
      if (cfg.dataset) {
        const data = opts.datasets?.get(cfg.dataset);
        if (data === undefined) return `<p class="render-warning">Dataset not found: ${esc(cfg.dataset)}</p>`;
        cfg.data = data;
      }
      return `<section class="plot" data-line="${block.range.startLine}">${sanitiseSvg(renderPlotSvg(cfg, opts.variables))}</section>`;
    }
    case 'graphviz':
      return '<pre class="graphviz">'+esc(block.body)+'</pre>';
    case 'mermaid':
      return `<pre class="mermaid">${esc(block.body)}</pre>`;
    case 'math':
      return `<div class="math math-display">${opts.mathSource ? `$$${esc(mathNames(block.body, opts.macros))}$$` : renderMath(block.body, true, opts.macros)}</div>`;
    case 'csv':
      return `<pre class="csv">${esc(block.body)}</pre>`;
    case 'json':
      return '<pre class="dataset-json">'+esc(block.body)+'</pre>';
    case 'yaml':
      return `<pre><code class="language-${esc(block.name)}">${esc(block.body)}</code></pre>`;
    case 'html':
      return rawHtml(block.body,opts);
    case 'markwhen':
    case 'timeline':
    case 'gantt':
    case 'calendar':
      return `<section class="${esc(block.name)}" data-line="${block.range.startLine}" data-attrs="${esc(block.attributes)}"><pre>${esc(block.body)}</pre></section>`;
    case 'computed':
      return `<section class="computed"><pre>${notation(esc(block.body))}</pre></section>`;
    case 'slider':
      return `<section class="${esc(block.name)}"><pre>${esc(block.body)}</pre></section>`;
    default:
      return `<pre><code>${esc(block.body)}</code></pre>`;
  }
}

function docTitle(doc: Document): string {
  const fm = doc.blocks.find((b) => b.kind === 'frontmatter');
  if (fm && fm.kind === 'frontmatter') {
    const t = fm.data['title'];
    if (typeof t === 'string') return t;
  }
  const h = doc.blocks.find((b): b is HeadingBlock => b.kind === 'heading');
  if (h) return stripInlines(h.inlines);
  return 'Untitled';
}

function frontmatterMacros(doc: Document): Record<string, string> | undefined {
  const frontmatter = doc.blocks.find((block) => block.kind === 'frontmatter');
  if (!frontmatter || frontmatter.kind !== 'frontmatter') return undefined;
  const value = frontmatter.data['macros'];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const entries = Object.entries(value).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  );
  return Object.fromEntries(entries);
}

function stripInlines(inlines: InlineNode[]): string {
  return inlines.map((i) => i.text ?? '').join('');
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
