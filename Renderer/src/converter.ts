// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { dataset } from './datasets.js';
import { parseMarkwhen } from './timeline.js';
import { parse } from './parser.js';
import { emitDocument } from './serializer.js';
import { renderHtml } from './renderer.js';
import {
  isRecognizedExtension,
  type Block,
  type CodeFencedBlock,
  type Document,
  type FencedExtensionBlock,
  type FrontmatterBlock,
} from './types.js';

export type ConversionMode = 'preserve' | 'compatible' | 'rendered';
export type TargetFormat = 'ma' | 'md' | 'mw' | 'html' | 'typst' | 'latex';

export interface ConversionReportEntry {
  kind: 'preserved' | 'transformed' | 'unsupported' | 'missing' | 'lossy' | 'action';
  message: string;
}

export interface ConversionResult {
  output: string;
  report: ConversionReportEntry[];
}

/** Convert between MarkAll, Markdown and Markwhen formats. */
export function convert(
  source: string,
  from: TargetFormat,
  to: TargetFormat,
  mode: ConversionMode = 'preserve',
): ConversionResult {
  const report: ConversionReportEntry[] = [];
  if (from === to) {
    return { output: source, report };
  }

  if (from === 'mw' && to === 'md') {
    return maToMd(mwToMa(source, mode, report).output, mode, report);
  }
  if (from === 'md' && to === 'mw') {
    return maToMw(source, mode, report);
  }
  if (from === 'ma' && to === 'md') {
    return maToMd(source, mode, report);
  }
  if (from === 'md' && to === 'ma') {
    return mdToMa(source, mode, report);
  }
  if (from === 'ma' && to === 'mw') {
    return maToMw(source, mode, report);
  }
  if (from === 'mw' && to === 'ma') {
    return mwToMa(source, mode, report);
  }
  if (to === 'html') {
    return { output: renderHtml(source), report };
  }
  if (to === 'typst') {
    return { output: toTypst(parse(source), mode, report), report };
  }
  if (to === 'latex') {
    return { output: toLatex(parse(source), mode, report), report };
  }
  report.push({
    kind: 'unsupported',
    message: `Conversion from ${from} to ${to} is not implemented.`,
  });
  return { output: '', report };
}

function maToMd(
  source: string,
  mode: ConversionMode,
  report: ConversionReportEntry[],
): ConversionResult {
  const doc = parse(source);
  let out = '';
  if (mode === 'preserve') {
    report.push({kind:'preserved', message:'Original source and line endings preserved.'});
    return {output:source,report};
  }
  for (const block of doc.blocks) {
    if (block.kind === 'frontmatter') {
      // Markdown supports YAML front matter; keep it but drop the markall key
      // in compatible mode.
      const data = { ...(block as FrontmatterBlock).data };
      if (mode === 'compatible') {
        delete data['markall'];
        delete data['MarkAll'];
      }
      if (Object.keys(data).length > 0) {
        out += '---\n';
        out += serializeFrontmatter(data);
        out += '---\n\n';
      }
      report.push({ kind: 'preserved', message: 'Front matter preserved.' });
      continue;
    }
    if (block.kind === 'fencedExtension') {
      const ext = block as FencedExtensionBlock;
      if (mode==='rendered') {
        if (ext.name==='csv' || ext.name==='json') {
          try {
            const rows=dataset(ext);
            const line=(cells:unknown[])=>'| '+cells.map(c=>String(c).replaceAll('|','\\|').replace(/\r?\n/g,'<br>')).join(' | ')+' |';
            out+=[line(rows[0]!),line(rows[0]!.map(()=> '---')),...rows.slice(1).map(line)].join('\n')+'\n\n';
            report.push({kind:'transformed',message:ext.name+' converted to a Markdown table.'});
            continue;
          } catch { report.push({kind:'lossy',message:'Invalid data kept as source.'}); }
        }
        if (['timeline','calendar','markwhen'].includes(ext.name)) {
          const timeline=parseMarkwhen(ext.body);
          if(timeline.events.length && !timeline.diagnostics.length) {
            out+=timeline.events.map(e=>'- **'+[e.start,e.end].filter(Boolean).join(' – ')+'** '+e.title).join('\n')+'\n\n';
            report.push({kind:'transformed',message:'Schedule converted to a dated list.'});
            continue;
          }
        }
        if(ext.name==='math') {
          out+='$$\n'+ext.body+'\n$$\n\n';
          report.push({kind:'transformed',message:'Math converted to display delimiters.'});
          continue;
        }
      }
      if (ext.name === 'markwhen' || ext.name === 'gantt'  || ext.name === 'timeline' || ext.name === 'calendar') {
        if (mode === 'compatible') {
          report.push({
            kind: 'transformed',
            message: `MarkAll ${ext.name} block converted to a fenced code block (informational only in Markdown).`,
          });
          out += '```' + ext.name + '\n' + ext.body + '\n```\n\n';
          continue;
        }
        report.push({
          kind: 'unsupported',
          message: `${ext.name} block has no Markdown equivalent; kept as a fenced code block.`,
        });
        out += block.raw + '\n\n';
        continue;
      }
      // Plot, vega, etc.: keep as fenced code.
      out += block.raw + '\n\n';
      report.push({ kind: 'preserved', message: `Fenced ${ext.name} block preserved as code.` });
      continue;
    }
    if (block.kind === 'mathBlock') {
      out += block.raw + '\n\n';
      report.push({ kind: 'preserved', message: 'Math block preserved.' });
      continue;
    }
    out += block.raw + '\n\n';
  }
  return { output: out.trimEnd() + '\n', report };
}

function mdToMa(
  source: string,
  mode: ConversionMode,
  report: ConversionReportEntry[],
): ConversionResult {
  const doc = parse(source);
  if (mode === 'preserve') {
    const eol = source.match(/\r\n|\r|\n/)?.[0] ?? '\n';
    const fm = doc.blocks[0];
    if (fm?.kind === 'frontmatter' && Object.hasOwn(fm.data,'markall')) return {output:source,report};
    const prefix = '---'+eol+'markall: 1.0'+eol;
    const output = fm?.kind === 'frontmatter' ? prefix+source.slice(source.indexOf(eol)+eol.length) :
      prefix+'---'+eol+source;
    report.push({kind:'transformed',message:'Added markall: 1.0 front matter.'});
    return {output,report};
  }
  let body = '';
  let frontmatter: Record<string, unknown> | null = null;
  for (const block of doc.blocks) {
    if (block.kind === 'frontmatter') {
      frontmatter = { ...(block as FrontmatterBlock).data };
      continue;
    }
    body += block.raw + '\n\n';
  }
  {
    frontmatter = frontmatter ?? {};
    frontmatter['markall'] = '1.0';
    report.push({ kind: 'transformed', message: 'Added markall: 1.0 front matter.' });
  }
  return { output: emitDocument(frontmatter, body.trimEnd() + '\n'), report };
}

function maToMw(
  source: string,
  _mode: ConversionMode,
  report: ConversionReportEntry[],
): ConversionResult {
  const doc = parse(source);
  let out = '';
  let found = false;
  for (const block of doc.blocks) {
    if (block.kind === 'fencedExtension') {
      const ext = block as FencedExtensionBlock;
      if (ext.name === 'markwhen' || ext.name === 'timeline' || ext.name === 'gantt' || ext.name === 'calendar') {
        out += ext.body + '\n\n';
        found = true;
        report.push({ kind: 'preserved', message: `${ext.name} block extracted.` });
        continue;
      }
    }
    report.push({
      kind: 'unsupported',
      message: `Block of kind ${block.kind} has no Markwhen equivalent; omitted.`,
    });
  }
  if (!found) {
    report.push({
      kind: 'action',
      message: 'No temporal content found. The Markwhen output is empty.',
    });
  }
  return { output: out.trimEnd() + '\n', report };
}

function mwToMa(
  source: string,
  _mode: ConversionMode,
  report: ConversionReportEntry[],
): ConversionResult {
  // Wrap the Markwhen source in a single markwhen fenced block.
  const body = '```markwhen\n' + source.trimEnd() + '\n```\n';
  report.push({ kind: 'transformed', message: 'Markwhen source wrapped in a markwhen block.' });
  return { output: emitDocument({ markall: '1.0', title: 'Imported from Markwhen' }, body), report };
}

function serializeFrontmatter(data: Record<string, unknown>): string {
  let out = '';
  for (const [k, v] of Object.entries(data)) {
    if (v === null) out += `${k}: null\n`;
    else if (typeof v === 'string') out += `${k}: ${v}\n`;
    else if (typeof v === 'boolean') out += `${k}: ${String(v)}\n`;
    else if (typeof v === 'number') out += `${k}: ${String(v)}\n`;
    else out += `${k}: ${JSON.stringify(v)}\n`;
  }
  return out;
}

function toTypst(doc: Document, _mode: ConversionMode, report: ConversionReportEntry[]): string {
  let out = `#set document(title: "${escapeTypst(getTitle(doc))}")\n\n`;
  for (const block of doc.blocks) {
    switch (block.kind) {
      case 'frontmatter':
        continue;
      case 'heading':
        out += `= ${escapeTypst(stripInlines(block.inlines))}\n\n`;
        break;
      case 'paragraph':
        out += `${escapeTypst(stripInlines(block.inlines))}\n\n`;
        break;
      case 'codeFenced':
        out += '```\n' + block.code + '\n```\n\n';
        break;
      case 'mathBlock':
        out += `$ ${block.code} $\n\n`;
        break;
      case 'fencedExtension': {
        const ext = block as FencedExtensionBlock;
        report.push({ kind: 'unsupported', message: `${ext.name} block omitted from Typst output.` });
        break;
      }
      default:
        out += block.raw + '\n\n';
    }
  }
  return out;
}

function toLatex(doc: Document, _mode: ConversionMode, report: ConversionReportEntry[]): string {
  let out = '\\documentclass{article}\n\\usepackage{amsmath}\n\\usepackage{hyperref}\n';
  out += `\\title{${escapeLatex(getTitle(doc))}}\n\\begin{document}\n\\maketitle\n\n`;
  for (const block of doc.blocks) {
    switch (block.kind) {
      case 'frontmatter':
        continue;
      case 'heading':
        out += `\\section{${escapeLatex(stripInlines(block.inlines))}}\n\n`;
        break;
      case 'paragraph':
        out += `${escapeLatex(stripInlines(block.inlines))}\n\n`;
        break;
      case 'mathBlock':
        out += `\\begin{equation}\n${block.code}\n\\end{equation}\n\n`;
        break;
      case 'codeFenced':
        out += '\\begin{verbatim}\n' + block.code + '\n\\end{verbatim}\n\n';
        break;
      case 'fencedExtension': {
        const ext = block as FencedExtensionBlock;
        report.push({ kind: 'unsupported', message: `${ext.name} block omitted from LaTeX output.` });
        break;
      }
      default:
        out += block.raw + '\n\n';
    }
  }
  out += '\\end{document}\n';
  return out;
}

function getTitle(doc: Document): string {
  const fm = doc.blocks.find((b): b is FrontmatterBlock => b.kind === 'frontmatter');
  if (fm && typeof fm.data['title'] === 'string') return fm.data['title'];
  const h = doc.blocks.find((b) => b.kind === 'heading');
  if (h && h.kind === 'heading') return stripInlines(h.inlines);
  return 'Untitled';
}

function stripInlines(inlines: { text?: string }[]): string {
  return inlines.map((i) => i.text ?? '').join('');
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escapeTypst(s: string): string {
  return s.replace(/([\\#$/<>])/g, '\\$1');
}
function escapeLatex(s: string): string {
  return s.replace(/([\\{}&%$#_])/g, '\\$1');
}

/** Format a conversion report as human-readable text. */
export function formatReport(report: ConversionReportEntry[]): string {
  const lines: string[] = [];
  const buckets: Record<ConversionReportEntry['kind'], string[]> = {
    preserved: [],
    transformed: [],
    unsupported: [],
    missing: [],
    lossy: [],
    action: [],
  };
  for (const e of report) buckets[e.kind].push(e.message);
  const order: ConversionReportEntry['kind'][] = ['preserved', 'transformed', 'unsupported', 'missing', 'lossy', 'action'];
  for (const k of order) {
    if (buckets[k].length === 0) continue;
    lines.push(`${k[0]!.toUpperCase() + k.slice(1)}:`);
    for (const m of buckets[k]) lines.push(`  - ${m}`);
  }
  return lines.join('\n');
}

/** True if the file looks like a Markwhen document (no front matter that says markall). */
export function looksLikeMarkwhen(source: string): boolean {
  return /^\s*\d{4}-\d{2}-\d{2}/m.test(source) && !/^---\s*$/m.test(source);
}

export { isRecognizedExtension };
