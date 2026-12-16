// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, writeFile, rm, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { unzipSync } from 'fflate';
import { parseGantt } from '../dist/gantt.js';
import { extractMapack } from '../dist/mapack.js';
import { validate, renderHtml, parseMarkwhen, buildGraph, renderPlotSvg, convert } from '../dist/index.js';

test('CLI infers Markwhen and embeds local assets in HTML and packages',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'markall-'));
  const run=(...args:string[])=>execFileSync(process.execPath,['dist/cli.js',...args]);
  try {
    const schedule=join(dir,'test.mw');
    await writeFile(schedule,'2026-02-01: Start\n');
    assert.match(run('convert',schedule,'--to','ma').toString(),/markall: 1\.0/);
    const file=join(dir,'test.ma');
    await writeFile(file,'![Photo](my%20image.png)');
    await writeFile(join(dir,'my image.png'),'original');
    assert.match(run('render',file).toString(),/data:image\/png;base64,b3JpZ2luYWw=/);
    const pkg=run('export',file,'--format','mapack');
    const pack=join(dir,'test.mapack');
    await writeFile(pack,pkg);
    assert.match(run('unpack',pack,'--out',join(dir,'unpacked')).toString(),/doc\.ma/);
    const zip=unzipSync(pkg);
    const entries=Object.entries(zip).map(([path,content])=>({path,content}));
    const imported=await extractMapack(entries,join(dir,'good'));
    assert.equal(imported.fileCount,3);
    zip['my image.png'][0]^=1;
    const invalid=await extractMapack(entries,join(dir,'invalid'));
    assert.equal(invalid.fileCount,0);
    assert.match(invalid.diagnostics.join(','),/SHA-256/);
    assert.ok(!(await readdir(dir)).includes('invalid'));
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('Gantt dependencies share the calendar and retain lag and type',()=>{
  const {tasks,calendar}=parseGantt('A: Design (2d)\nB: Test (3d) after A:SS+2d, C:FF-1d','{calendar: Mon-Sat}');
  assert.deepEqual(tasks[1].dependencies.map(d=>[d.type,d.lagDays]),[['startToStart',2],['finishToFinish',-1]]);
  assert.equal(calendar.workingDays.length,6);
});

test('ISO timestamps retain the time separator',()=>{
  assert.equal(parseMarkwhen('2026-01-15T10:30:00Z: Review').events[0].title,'Review');
});

test('preserve mode retains every byte of Markdown',()=>{
  const source='\ufeff# Sample\r\n\r\nαβ  \r\n';
  assert.equal(convert(source,'ma','md','preserve').output,source);
});

test('named datasets link to plots even when defined later',()=>{
  const fence=String.fromCharCode(96).repeat(3);
  const source=[fence+'plot','dataset: measurements',fence,'',fence+'csv {name: measurements}','1,2',fence].join('\n');
  assert.ok(buildGraph([{path:'sample.ma',source}]).edges.some(edge=>edge.type==='usesDataset'));
});

test('parametric, polar and histogram produce geometry',()=>{
  assert.match(renderPlotSvg({type:'parametric',parametricX:'cos(t)',parametricY:'sin(t)'}),/<path/);
  assert.match(renderPlotSvg({type:'polar',function:'sin(t)'}),/<path/);
  assert.ok(renderPlotSvg({type:'histogram',data:'1\n2\n3'}).split('<rect').length>2);
});

test('grid plots and box plots draw the supplied data',()=>{
  const data='0,1,2\n1,2,3\n2,3,4';
  assert.match(renderPlotSvg({type:'box',data}),/stroke-width="3"/);
  assert.match(renderPlotSvg({type:'heatmap',data}),/<title>4<\/title>/);
  assert.match(renderPlotSvg({type:'contour',data}),/<path d="M/);
});

test('citations, headings and labelled figures resolve without interpreting bibliography HTML',()=>{
  const source='## Method {#sec:method}\n\nSee \\ref{sec:method}, @study and \\ref{fig:a}.\n\n![A](a.png){#fig:a caption="Example"}\n\n## References';
  const output=renderHtml(source,{bibliography:'@article{study, author={A. Reader}, title={Data <script>}, year={2026}}',assets:{'a.png':'data:image/png;base64,AA=='}});
  assert.match(output,/href="#sec:method"/);
  assert.match(output,/href="#fig:a"/);
  assert.match(output,/href="#bib-1"/);
  assert.match(output,/Data &lt;script&gt;/);
});

test('dataset validation retains quoted fields and reports row widths',()=>{
  assert.ok(validate('~~~csv\nid,label\n1,"a,b"\n~~~').ok);
  const invalid=validate('~~~json\n{"columns":["x","y"],"rows":[[1]]}\n~~~');
  assert.equal(invalid.ok,false);
  assert.match(invalid.diagnostics[0].message,/Row 2 must contain 2 columns/);
});

test('research plots accept numeric samples and validate class labels',()=>{
  for(const type of ['roc','precision-recall','density','ecdf','learning-curve','regression','residual','correlation','confusion-matrix'] as const) {
    const data=type==='confusion-matrix'?'4,1\n2,7':'class,score\n0,0.1\n1,0.9\n1,0.4\n0,0.3';
    const svg=renderPlotSvg({type,data});
    assert.match(svg,/<(?:path|polyline|circle|rect)\b/,type);
    assert.doesNotMatch(svg,/NaN|Infinity|Expected|Unsupported|No numeric|Invalid/,type);
  }
  assert.match(renderPlotSvg({type:'roc',data:'1,0.2\n1,0.8'}),/binary labels/);
});

test('Markdown and Markwhen convert in both directions',()=>{
  const schedule='2026-01-02: Presentation';
  const md=convert(schedule,'mw','md');
  assert.match(md.output,/markwhen|timeline/);
  assert.equal(convert(md.output,'md','mw').output.trim(),schedule);
});
