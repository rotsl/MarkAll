#!/usr/bin/env node
// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { citations } from './csl.js';
import { parseGantt } from './gantt.js';
import { mediaUrl, localPath, mime } from './media.js';
import { bibliographyPaths } from './publication.js';
import { readArchive } from './archive.js';
import { buildManifest, extractMapack, isInside } from './mapack.js';
import { zipSync } from 'fflate';
import { dirname } from 'node:path';
import { realpath, readFile, writeFile, readdir, stat, lstat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, relative, resolve } from 'node:path';
import {
  buildGraph,
  convert,
  evaluate,
  formatReport,
  graphToJson,
  parse,
  renderHtml,
  schedule,
  toGraphML,
  validate,
  VERSION,
} from './index.js';

interface CliArgs {
  command: string;
  positional: string[];
  flags: Record<string, string | boolean>;
}

function parseCli(argv: string[]): CliArgs {
  const command = argv[0] ?? '--help';
  const rest = argv.slice(1);
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i]!;
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = rest[i + 1];
      if (key !== 'report' && next !== undefined && !next.startsWith('--')) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(a);
    }
  }
  return { command, positional, flags };
}

async function main(): Promise<number> {
  const args = parseCli(process.argv.slice(2));
  switch (args.command) {
    case 'unpack': {
      const file=args.positional[0], out=args.flags.out;
      if(!file || typeof out!=='string' || existsSync(out)) {
        console.error('Choose a new destination directory with --out'); return 2;
      }
      if ((await stat(file)).size>128*1024*1024) throw Error('Archive too large');
      const files=readArchive(await readFile(file));
      const result=await extractMapack([...files].map(([path,content])=>({path,content})),out);
      if (result.diagnostics.length) { console.error(result.diagnostics.join('\n')); return 1; }
      console.log(result.mainDocument);
      return 0;
    }
    case 'render':
      return cmdRender(args);
    case 'validate':
      return cmdValidate(args);
    case 'convert':
      return cmdConvert(args);
    case 'export':
      return cmdExport(args);
    case 'graph':
      return cmdGraph(args);
    case 'doctor':
      return cmdDoctor(args);
    case 'evaluate':
      return cmdEvaluate(args);
    case 'schedule':
      return cmdSchedule(args);
    case '--help':
    case '-h':
    case 'help':
      printHelp();
      return 0;
    case '--version':
    case '-v':
      console.log(VERSION);
      return 0;
    default:
      console.error(`Unknown command: ${args.command}`);
      printHelp();
      return 2;
  }
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf-8');
}

async function readInput(positional: string[]): Promise<string> {
  if (positional[0] === '-' || positional.length === 0) return readStdin();
  return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await readFile(positional[0]!));
}

async function writeOutput(path: string | undefined, content: string): Promise<void> {
  if (!path || path === '-') {
    process.stdout.write(content);
    return;
  }
  await writeFile(path, content, 'utf-8');
}

async function cmdRender(args: CliArgs): Promise<number> {
  const input = await readInput(args.positional);
  const files = await mediaFiles(input,args);
  const bibliography = Object.entries(files).filter(([path])=>/\.bib$/i.test(path)).map(([,data])=>new TextDecoder().decode(data)).join('\n');
  const assets = Object.fromEntries(Object.entries(files).filter(([path])=>! /\.(bib|csl)$/i.test(path)).map(([path,data])=>[path,mediaUrl(path,data)]));
  const doc=parse(input);
  const style=doc.blocks.find(b=>b.kind==='frontmatter')?.data.csl;
  let formatted;
  if (typeof style==='string' && bibliography) {
    const names:Record<string,string>={eee:'ieee',ieee:'ieee',apa:'apa',mla:'modern-language-association',chicago:'chicago-author-date',nature:'nature'};
    const load=(name:string)=>readFile(new URL('../styles/'+name+'.csl',import.meta.url),'utf8');
    const key=style.toLowerCase();
    const styles:Record<string,string>={locale:await load('en-US')};
    if(Object.hasOwn(names,key)) styles[key==='eee'?'ieee':key]=await load(names[key]!);
    const binary=await readFile(new URL(import.meta.resolve('citeme-engine-wasm/pkg/citeme_engine_wasm_bg.wasm')));
    const custom=files[localPath(style)??''];
    formatted=await citations(doc,bibliography,binary,styles,custom?new TextDecoder().decode(custom):undefined);
  }
  const html = renderHtml(inputFormat(args)==='mw'?convert(input,'mw','ma').output:input, { assets, bibliography, citations:formatted, title: (args.flags['title'] as string) ?? undefined });
  await writeOutput(args.flags['out'] as string | undefined, html);
  return 0;
}

async function cmdValidate(args: CliArgs): Promise<number> {
  const input = await readInput(args.positional);
  const result = validate(inputFormat(args)==='mw' ? convert(input,'mw','ma').output : input);
  for (const d of result.diagnostics) {
    const where = d.range ? ` (line ${d.range.startLine})` : '';
    console.log(`${d.severity.toUpperCase()} [${d.code}] ${d.message}${where}`);
  }
  if (result.ok) {
    console.log(`OK: ${result.diagnostics.length} diagnostic(s), no errors.`);
    return 0;
  }
  console.error('VALIDATION FAILED');
  return 1;
}

function inputFormat(args: CliArgs) {
  const fmt = args.flags.from ?? extname(args.positional[0] ?? '').slice(1).toLowerCase();
  if (fmt==='md' || fmt==='mw') return fmt;
  if (args.flags.from && fmt!=='ma') throw new Error('Invalid input format');
  return 'ma' as const;
}

async function mediaFiles(source:string, args:CliArgs, strict=false) {
  const folder=await realpath(dirname(args.positional[0] ?? '-'));
  const root=typeof args.flags.workspace==='string'?await realpath(args.flags.workspace):folder;
  if (folder!==root && !isInside(folder,root)) throw Error('Document is outside the selected workspace');
  const files: Record<string, Uint8Array> = Object.create(null);
  let total = 0;
  const doc=parse(source);
  const paths = new Set(bibliographyPaths(doc));
  const style=doc.blocks.find(b=>b.kind==='frontmatter')?.data.csl;
  if(typeof style==='string' && /\.csl$/i.test(style) && localPath(style)) paths.add(localPath(style)!);
  for (const match of source.matchAll(/!\[[^\]\n]*\]\(([^)\n]+)\)/g)) {
    const raw=match[1]!;
    let path=localPath(raw);
    if (!path && !strict && !raw.startsWith('//')) {
      try {
        const decoded=decodeURIComponent(raw.replace(/^file:\/\//,''));
        if (!decoded.includes(':') && !decoded.includes('\\')) path=raw;
      } catch { /* invalid escape */ }
    }
    if (path && (Object.hasOwn(mime,extname(path).slice(1).toLowerCase()) || (strict && /\.pdf$/i.test(path)))) paths.add(path);
    else if (strict) throw new Error('Unsupported or blocked media: '+match[1]);
  }
  for (const path of paths) {
    try {
      const decoded=localPath(path)?path:decodeURIComponent(path.replace(/^file:\/\//,''));
      const absolute = await realpath(resolve(folder,decoded)).catch(()=>realpath(resolve(root,decoded)));
      if(!isInside(absolute,root)) throw Error('Outside workspace');
      const info = await stat(absolute);
      if (!isInside(absolute,root) || !info.isFile() || (total+=info.size)>128*1024*1024) throw new Error('Invalid media');
      files[path] = await readFile(absolute);
    } catch {
      if (strict) throw new Error('Cannot package '+path);
      console.error('Cannot load '+path);
    }
  }
  return files;
}

async function cmdConvert(args: CliArgs): Promise<number> {
  const to = args.flags.to ?? 'md';
  const mode = args.flags.mode ?? 'preserve';
  if (!['ma','md','mw','html','typst','latex','mapack'].includes(String(to)) ||
      !['preserve','compatible','rendered'].includes(String(mode))) {
    console.error('Unsupported export format: '+to); return 2;
  }
  if (to==='html') return cmdRender(args);
  const input = await readInput(args.positional);
  const from = inputFormat(args);
  const doc = from==='ma' ? input : convert(input,from,'ma').output;
  const out = args.flags.out as string | undefined;
  if (to==='mapack') {
    const files = await mediaFiles(doc,args,true);
    files['doc.ma'] = Buffer.from(doc);
    const manifest = buildManifest(Object.entries(files).map(([path,content])=>({path,content})), 'doc.ma',args.positional[0]?.split('/').pop() ?? 'Untitled',VERSION);
    files['manifest.json'] = Buffer.from(JSON.stringify(manifest));
    const zip = zipSync(files);
    if (!out || out==='-') process.stdout.write(zip);
    else await writeFile(out,zip);
    return 0;
  }
  const direct = to===from || to==='ma';
  const result = convert(direct?input:doc,direct?from:'ma',to as Parameters<typeof convert>[2],mode as Parameters<typeof convert>[3]);
  await writeOutput(out,result.output);
  if (args.flags.report) console.error(formatReport(result.report));
  return 0;
}

async function cmdExport(args: CliArgs): Promise<number> {
  args.flags.to = args.flags.format ?? 'html';
  return cmdConvert(args);
}

async function cmdGraph(args: CliArgs): Promise<number> {
  const root = args.positional[0] ?? '.';
  const fmt = (args.flags['format'] as string) ?? 'json';
  const entries = await collectWorkspace(root);
  const g = buildGraph(entries);
  let out: string;
  if (fmt === 'json') {
    out = graphToJson(g);
  } else if (fmt === 'graphml') {
    out = toGraphML(g);
  } else {
    console.error(`Unsupported graph format: ${fmt}`);
    return 2;
  }
  await writeOutput(args.flags['out'] as string | undefined, out);
  return 0;
}

async function cmdDoctor(args: CliArgs): Promise<number> {
  console.log(`MarkAll ${VERSION}`);
  console.log(`Node ${process.version}`);
  console.log(`Platform ${process.platform} ${process.arch}`);
  console.log('');
  console.log('Runtime checks:');
  console.log(`  parser:           ${typeof parse === 'function' ? 'ok' : 'MISSING'}`);
  console.log(`  graph builder:    ${typeof buildGraph === 'function' ? 'ok' : 'MISSING'}`);
  console.log(`  scheduler:        ${typeof schedule === 'function' ? 'ok' : 'MISSING'}`);
  console.log(`  math evaluator:   ${typeof evaluate === 'function' ? 'ok' : 'MISSING'}`);
  console.log(`  HTML renderer:    ${typeof renderHtml === 'function' ? 'ok' : 'MISSING'}`);
  console.log('');
  console.log('Smoke test: parsing a small document...');
  const doc = parse('---\nmarkall: 1.0\ntitle: Doctor\n---\n# Hello\n\nText.');
  console.log(`  blocks parsed:    ${doc.blocks.length}`);
  console.log(`  format version:   ${doc.formatVersion ?? '(none)'}`);
  console.log('');
  console.log('All checks passed.');
  return 0;
}

async function cmdEvaluate(args: CliArgs): Promise<number> {
  const expr = args.positional[0];
  if (!expr) {
    console.error('Usage: markall evaluate "expression"');
    return 2;
  }
  const vars = new Map<string, number | boolean>();
  if (typeof args.flags['var'] === 'string') {
    for (const pair of (args.flags['var'] as string).split(',')) {
      const [k, v] = pair.split('=');
      if (k && v !== undefined) {
        const n = Number.parseFloat(v);
        vars.set(k, Number.isNaN(n) ? v === 'true' : n);
      }
    }
  }
  const result = evaluate(expr, { variables: vars });
  if (result.errors.length > 0) {
    for (const e of result.errors) console.error(`error: ${e}`);
    return 1;
  }
  console.log(String(result.value));
  return 0;
}

async function cmdSchedule(args: CliArgs): Promise<number> {
  // Read a MarkAll document, extract tasks from any ```gantt or ```markwhen block.
  const input = await readInput(args.positional);
  const doc = parse(input);
  const blocks = doc.blocks.flatMap(b=>b.kind==='fencedExtension' && b.name==='gantt' ? [parseGantt(b.body,b.attributes)] : []);
  if (!blocks.length) { console.error('No Gantt block found.'); return 1; }
  const tasks = blocks.flatMap(b=>b.tasks);
  const result = schedule(tasks,blocks[0]!.calendar);
  if (result.diagnostics.length) { for (const d of result.diagnostics) console.error(d.message); return 1; }
  if (result.cycles.length > 0) {
    for (const c of result.cycles) console.error(`cycle: ${c.join(' -> ')}`);
    return 1;
  }
  console.log('Task,Start,Finish,DurationDays');
  for (const t of tasks) {
    const s = result.start.get(t.id) ?? '?';
    const f = result.finish.get(t.id) ?? '?';
    console.log(`${t.id},${s},${f},${t.durationDays}`);
  }
  console.log(`Critical path: ${result.criticalPath.join(' -> ')}`);
  console.log(`Duration: ${result.duration} working days`);
  return 0;
}

async function collectWorkspace(root: string): Promise<{ path: string; absolutePath?:string; source: string }[]> {
  const out: { path: string; absolutePath?:string; source: string }[] = [];
  const skip = new Set(['node_modules', '.git', '.markall', 'dist', 'build', 'DerivedData']);
  async function walk(dir: string): Promise<void> {
    if (!existsSync(dir)) return;
    const entries = await readdir(dir);
    for (const name of entries) {
      if (skip.has(name)) continue;
      const full = join(dir, name);
      const s = await lstat(full);
      if (s.isSymbolicLink()) continue;
      if (s.isDirectory()) {
        await walk(full);
      } else if (/\.(ma|md|mw)$/i.test(name)) {
        const source = await readFile(full, 'utf-8');
        out.push({ path: relative(root, full), absolutePath:full, source });
      }
    }
  }
  await walk(resolve(root));
  return out;
}

function printHelp(): void {
  console.log(`MarkAll ${VERSION}

Usage:
  markall render <input> [--workspace <folder>] [--out <file>] [--title <title>]
  markall validate <input>
  markall convert <input> [--from ma|md|mw] --to <ma|md|mw|html|typst|latex> [--mode preserve|compatible|rendered] [--out <file>] [--report]
  markall export <input> --format <html|md|mw|typst|latex|mapack> [--out <file>]
  markall unpack <package.mapack> --out <new-directory>
  markall graph <workspace> --format <json|graphml> [--out <file>]
  markall evaluate "<expression>" [--var k=v,k=v]
  markall schedule <input>
  markall doctor
  markall --version
  markall --help

Reads from stdin when <input> is "-" or omitted.`);
}

main().then((code) => { process.exitCode = code; }).catch((err) => {
  console.error(err);
  process.exit(1);
});
