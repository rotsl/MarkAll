// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { bibliographyPaths } from './src/publication.ts';
import { dataset } from './src/datasets.ts';
import Papa from 'papaparse';
import { readArchive } from './src/archive.ts';
import { zipSync } from 'fflate';
import { convert } from './src/converter.ts';
import { parse } from './src/parser.ts';
import { buildGraph, graphToJson, toGraphML } from './src/graph.ts';
import { parseMarkwhen, toDateMs } from './src/timeline.ts';
import { localPath, mediaUrl, mediaReference } from './src/media.ts';

const bytes = text => new TextEncoder().encode(text);
const decode = data => Uint8Array.from(atob(data), ch => ch.charCodeAt(0));
const day = date => date.toISOString().slice(0,10);
const iso = ms => new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
const escapeICS = s => s.replace(/([\\,;])/g,'\\$1').replace(/\r?\n/g,'\\n');

export function prepare(payload) {
  const source = payload.format === 'mw' ? convert(payload.source,'mw','ma').output : payload.source;
  const assets = Object.create(null);
  const bibliography = [];
  let custom;
  for (const [path,encoded] of Object.entries(payload.files ?? {})) {
    if (/\.csl$/i.test(path)) { custom=new TextDecoder().decode(decode(encoded)); continue; }
    if (/\.bib$/i.test(path)) { bibliography.push(new TextDecoder().decode(decode(encoded))); continue; }
    if (path.startsWith("original:")) continue;
    const type = /\.(pdf|tiff?)$/i.test(mediaReference(path)) ? 'figure.png' : path;
    assets[path] = mediaUrl(type,decode(encoded));
  }
  const blocks = parse(source).blocks;
  const events = blocks.flatMap(b => b.kind === 'fencedExtension' && ['timeline','calendar','markwhen'].includes(b.name)
    ? parseMarkwhen(b.body).events.map(event=>({...event,line:event.line+b.range.startLine})) : []);
  return {source,blocks,events,assets,payload,custom,bibliography:bibliography.join('\n')};
}

export function calendarFile(events) {
  if (!events.length) throw Error('This document contains no dated events.');
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//MarkAll//Calendar//EN'];
  const now = new Date();
  for (const [i,event] of events.entries()) {
    const start = toDateMs(event.start,now);
    const end = toDateMs(event.end ?? event.start,now);
    if (start == null || end == null || end < start) throw Error('Invalid dates for '+event.title);
    const timed = /\d[T ]\d\d:/.test(event.start);
    lines.push('BEGIN:VEVENT','UID:'+start+'-'+i+'@markall.local','DTSTAMP:'+iso(now),
      'SUMMARY:'+escapeICS(event.title));
    if (timed) {
      lines.push('DTSTART:'+iso(start));
      if (end>start) lines.push('DTEND:'+iso(end));
    } else {
      lines.push('DTSTART;VALUE=DATE:'+iso(start).slice(0,8),'DTEND;VALUE=DATE:'+iso(end+86400000).slice(0,8));
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR','');
  return lines.map(line=>{
    let out='', length=0;
    for (const ch of line) {
      const n=bytes(ch).length;
      if (length+n>75) { out+='\r\n '; length=1; }
      out+=ch; length+=n;
    }
    return out;
  }).join('\r\n');
}

export function calendar(events, doc, send) {
  const section=document.createElement('section');
  section.className='calendar';
  const dates=events.map(e=>({...e,start:toDateMs(e.start),end:toDateMs(e.end??e.start)})).filter(e=>e.start!=null&&e.end!=null);
  const first=new Date(dates[0]?.start ?? Date.now());
  let layout='Month';
  let filter='';
  const standalone=doc?.payload.format==='mw';
  function add(date, cell) {
    if(!doc || cell.querySelector('input')) return;
    const input=document.createElement('input');
    input.placeholder='Event title';
    input.setAttribute('aria-label','New event on '+day(date));
    cell.append(input);
    input.focus();
    input.onblur=()=>input.remove();
    input.onkeydown=e=>{
      if(e.key==='Escape') input.remove();
      if(e.key!=='Enter' || !input.value.trim()) return;
      const source=doc.payload.source;
      const newline=source.includes('\r\n')?'\r\n':'\n';
      const text=day(date)+': '+input.value.trim()+newline;
      const block=doc.blocks.find(b=>b.kind==='fencedExtension' && ['timeline','calendar','markwhen'].includes(b.name));
      let updated;
      if(standalone) updated=source+(source.endsWith('\n')?'':newline)+text;
      else if(block) {
        const index=block.range.start+block.raw.indexOf('\n')+1;
        updated=source.slice(0,index)+text+source.slice(index);
      } else updated=source+newline+newline+'~~~calendar'+newline+text+'~~~'+newline;
      send('edit',updated,doc.payload.revision);
    };
  }
  first.setUTCHours(0,0,0,0);
  function draw() {
    const table=document.createElement('table');
    const caption=table.createCaption();
    caption.textContent=first.toLocaleDateString(undefined,{month:'long',year:'numeric',timeZone:'UTC'});
    const header=table.createTHead().insertRow();
    const origin=new Date(first);
    if(layout==='Month') origin.setUTCDate(1);
    const weekdays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    for (const name of layout==='Day'?[weekdays[first.getUTCDay()]]:weekdays) {
      const th=document.createElement('th'); th.textContent=name; header.append(th);
    }
    const body=table.createTBody();
    const start=layout==='Day'?0:origin.getUTCDay();
    let row;
    for (let i=0;i<(layout==='Month'?42:layout==='Week'?7:1);i++) {
      const date=new Date(origin.getTime()+(i-start)*86400000);
      if (i%7===0) {
        if(i>7 && date.getUTCMonth()!==first.getUTCMonth()) break;
        row=body.insertRow();
      }
      const cell=row.insertCell();
      if (layout==='Month' && date.getUTCMonth()!==first.getUTCMonth()) continue;
      if(doc) {
        cell.tabIndex=0;
        cell.setAttribute('aria-label','Add event on '+day(date));
        cell.ondblclick=()=>add(date,cell);
        cell.onkeydown=e=>{ if(e.key==='Enter' && e.target===cell) add(date,cell); };
      }
      const label=document.createElement('time');
      label.dateTime=day(date); label.textContent=date.getUTCDate(); cell.append(label);
      for (const e of dates.filter(e=>e.start<date.getTime()+86400000 && e.end>=date.getTime())) {
        if(![e.title,...e.tags,...e.group].join(' ').toLowerCase().includes(filter)) continue;
        const item=document.createElement('div'); item.textContent=e.title;
        if (/^#[\da-f]{3,8}$/i.test(e.color)) item.style.borderLeft='4px solid '+e.color;
        cell.append(item);
      }
    }
    const nav=document.createElement('nav');
    for(const view of ['Month','Week','Day']) {
      const button=document.createElement('button');
      button.textContent=view;
      button.disabled=layout===view;
      button.onclick=()=>{layout=view;draw();};
      nav.append(button);
    }
    const search=document.createElement('input');
    search.type='search'; search.placeholder='Filter events or tags'; search.value=filter;
    search.onchange=()=>{filter=search.value.toLowerCase(); draw();};
    nav.append(search);
    for (const [label,offset] of [['Previous '+layout,-1],['Next '+layout,1]]) {
      const button=document.createElement('button'); button.textContent=label;
      button.onclick=()=>{
        if(layout==='Month') first.setUTCMonth(first.getUTCMonth()+offset,1);
        else first.setUTCDate(first.getUTCDate()+offset*(layout==='Week'?7:1));
        draw();
      };
      nav.append(button);
    }
    section.replaceChildren(nav,table);
  }
  draw();
  return section;
}

function editable(cell,original,save) {
  cell.tabIndex=0;
  function edit() {
    if(cell.querySelector('input')) return;
    const input=document.createElement('input');
    input.value=original;
    input.setAttribute('aria-label','Edit cell '+(cell.cellIndex+1));
    const content=[...cell.childNodes];
    cell.replaceChildren(input);
    input.focus();
    input.onkeydown=e=>{
      if(e.key==='Escape') {input.value=original; input.blur();}
      if(e.key==='Enter') input.blur();
    };
    input.onblur=()=>{
      cell.replaceChildren(...content);
      if (input.value===original) return;
      try { save(input.value); }
      catch(error) {
        const message=document.createElement('span');
        message.className='render-warning';
        message.setAttribute('role','alert');
        message.textContent=error.message;
        cell.append(message);
      }
    };
  }
  cell.ondblclick=edit;
  cell.onkeydown=e=>{if(e.key==='Enter' && e.target===cell) edit();};
}

function reviseDataset(block,r,c,value) {
  if (block.name==='csv') {
    // Preserve delimiters, quoting and whitespace outside the edited field.
    const fields=/(?:^|,|\r\n|\n|\r)("(?:[^"]|"")*"|[^,\n\r]*)/g;
    let row=0, column=0;
    for(const match of block.body.matchAll(fields)) {
      if (/^[\n\r]/.test(match[0])) { row++;column=0; }
      if (row===r && column===c) {
        const start=match.index+match[0].length-match[1].length;
        const field=Papa.unparse([[value]],{quotes:match[1].startsWith('"')});
        return block.body.slice(0,start)+field+block.body.slice(start+match[1].length);
      }
      column++;
    }
    throw Error('Edit this row in Source.');
  }
  const raw=JSON.parse(block.body);
  const rows=Array.isArray(raw)?raw:raw.columns?[raw.columns,...raw.rows]:raw.rows;
  const previous=rows[r][c];
  if(typeof previous==='number') {
    if(!value.trim()||!Number.isFinite(Number(value))) throw Error('Enter a number.');
    rows[r][c]=Number(value);
  } else if(typeof previous==='string') rows[r][c]=value;
  else throw Error('Edit this value in Source.');
  const eol=block.raw.includes('\r\n')?'\r\n':'\n';
  return JSON.stringify(raw,null,block.body.includes('\n')?2:0).replaceAll('\n',eol);
}

export function showTables(root,doc,send) {
  const blocks=doc.blocks.filter(b=>b.kind==='fencedExtension' && ['csv','json'].includes(b.name));
  for (const [i,pre] of [...root.querySelectorAll('pre.csv,pre.dataset-json')].entries()) {
    try {
      const rows=dataset(blocks[i]);
      const table=document.createElement('table');
      for (const cells of rows) {
        const row=table.insertRow();
        if (!Array.isArray(cells) || cells.length!==rows[0].length) throw Error('Invalid dataset row '+table.rows.length);
        for (const [column,value] of cells.entries()) {
          const cell=row.insertCell();
          cell.textContent=String(value);
          const block=blocks[i];
          if (block.name==='csv' && /(?:^\s*\n|\n\s*\n|^,)/.test(block.body)) continue;
          if(String(value).includes('\n')) continue;
          editable(cell,String(value),next=>{
            const body=reviseDataset(block,row.rowIndex,column,next);
            const start=block.range.start+block.raw.indexOf('\n')+1;
            if (doc.source.slice(start,start+block.body.length)!==block.body) throw Error('Source has changed.');
            send('edit',doc.source.slice(0,start)+body+doc.source.slice(start+block.body.length),doc.payload.revision);
          });
        }
      }
      pre.replaceWith(table);
    } catch(error) { pre.textContent=error.message+'\n'+pre.textContent; }
  }
}

export function bindEdits(root,doc,send) {
  const {source, payload}=doc;
  if (payload.format==='mw') return;
  const lines=source.split(/(\r\n|\n|\r)/);
  const change=(index,value)=>{
    const next=lines.slice(); next[index]=value;
    send('edit',next.join(''),payload.revision);
  };
  for (const box of root.querySelectorAll('input[type=checkbox][data-line]')) {
    const i=(Number(box.dataset.line)-1)*2;
    if (!/^\s*[-*+]\s+\[[ xX]\]/.test(lines[i])) continue;
    box.disabled=false;
    box.setAttribute('aria-label',box.parentElement.textContent.trim());
    box.onchange=()=>change(i,lines[i].replace(/\[[ xX]\]/,box.checked?'[x]':'[ ]'));
  }
  for (const table of root.querySelectorAll('table[data-line]')) {
    for (const cell of table.querySelectorAll('td,th')) {
      const row=cell.parentElement.rowIndex;
      const i=2*(Number(table.dataset.line)-1+row+(row?1:0));
      if (!lines[i]) continue;
      const parts=lines[i].split('|');
      const col=cell.cellIndex+Number(/^\s*\|/.test(lines[i]));
      const raw=parts[col];
      if (raw===undefined || !/^\s*\|/.test(lines[i])) continue;
      editable(cell,raw.trim(),value=>{
        if(value.includes('|')) throw Error('Use Source to insert a table separator.');
        parts[col]=raw.replace(/\S.*\S|\S|$/,()=>value);
        change(i,parts.join('|'));
      });
    }
  }
}

async function archive(doc) {
  const files=Object.create(null);
  let packedSource=doc.source;
  let attachment=0;
  for (const match of doc.source.matchAll(/!\[[^\]\n]*\]\(([^)\n]+)\)/g)) {
    const raw=match[1];
    let path=localPath(raw);
    const key=Object.hasOwn(doc.payload.files??{},raw)?raw:path;
    if(!key) throw Error('Blocked media: '+raw);
    if(!path) {
      path='assets/'+(++attachment)+'-'+key.split('/').pop().replace(/[^\w.-]/g,'_');
      packedSource=packedSource.replace(match[0],()=>match[0].replace('('+raw+')','('+path+')'));
    }
    const data=doc.payload.files?.['original:'+key] ?? doc.payload.files?.[key];
    if (!data) throw Error('Cannot include original media: '+path);
    files[path]=decode(data);
  }
  for (const path of bibliographyPaths(doc)) {
    if (!doc.payload.files?.[path]) throw Error('Missing bibliography: '+path);
    files[path]=decode(doc.payload.files[path]);
  }
  for(const [path,data] of Object.entries(doc.payload.files??{})) {
    if(!/\.csl$/i.test(path)) continue;
    const dest=localPath(path)??'style.csl';
    packedSource=packedSource.replace(path,()=>dest);
    files[dest]=decode(data);
  }
  files['doc.ma']=bytes(packedSource);
  const entries=[];
  for (const [path,file] of Object.entries(files)) {
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',file));
    entries.push({path,size:file.length,sha256:Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')});
  }
  files['manifest.json']=bytes(JSON.stringify({schema:1,mainDocument:'doc.ma',title:document.title,markallVersion:'0.2.0',entries}));
  const zip=zipSync(files);
  let binary='';
  for(let i=0;i<zip.length;i+=8192) binary+=String.fromCharCode(...zip.subarray(i,i+8192));
  return btoa(binary);
}

export async function exportFile(root,doc,format,workspace,dpi=300,mode='preserve') {
  if (!doc) throw Error('Wait for the document to finish rendering.');
  if(format==='ma') return doc.payload.format==='md' || doc.payload.format==='markdown'?convert(doc.source,'md','ma').output:doc.source;
  if(format==='ics') return calendarFile(doc.events);
  if(format==='mapack') return archive(doc);
  if(format==='graphml'||format==='graph.json') {
    if (!workspace.length) throw Error('Open a workspace first.');
    const graph=buildGraph(workspace);
    return format==='graphml'?toGraphML(graph):graphToJson(graph);
  }
  if(format==='html') {
    const copy=document.documentElement.cloneNode(true);
    copy.querySelectorAll('script,button,nav,input[type=range]').forEach(el=>el.remove());
    copy.querySelectorAll('input').forEach(el=>el.disabled=true);
    copy.querySelectorAll('[hidden]').forEach(el=>el.hidden=false);
    return '<!doctype html>\n'+copy.outerHTML;
  }
  if(format==='svg'||format==='png') {
    const visible = node => !node.closest('[hidden]') && node.getBoundingClientRect().width;
    const figure = [...root.querySelectorAll('section.plot svg,svg.schedule-chart,.mermaid svg,.graphviz svg,img')]
      .find(visible) ?? [...root.querySelectorAll('svg')].find(visible);
    if (!figure) throw Error('No visible figure in this document.');
    const isImage = figure instanceof HTMLImageElement;
    const box = figure.getBoundingClientRect();
    const view = figure.viewBox?.baseVal;
    const width = isImage ? figure.naturalWidth : Math.ceil(view?.width || box.width);
    const height = isImage ? figure.naturalHeight : Math.ceil(view?.height || box.height);
    const ns = 'http://www.w3.org/2000/svg';
    const svg = isImage ? document.createElementNS(ns,'svg') : figure.cloneNode(true);
    svg.setAttribute('width',width);
    svg.setAttribute('height',height);
    if (!svg.hasAttribute('viewBox')) svg.setAttribute('viewBox','0 0 '+width+' '+height);
    svg.style.cssText = 'max-width:none';
    if (isImage) {
      const embedded = document.createElementNS(ns,'image');
      embedded.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href',figure.src);
      embedded.setAttribute('width',width);
      embedded.setAttribute('height',height);
      svg.append(embedded);
    } else {
      const copies = [svg,...svg.querySelectorAll('*')];
      [figure,...figure.querySelectorAll('*')].forEach((node,i)=>{
        const style = getComputedStyle(node);
        for (const key of ['color','fill','stroke','stroke-width','font-family','font-size','font-weight','text-anchor']) {
          const value = style.getPropertyValue(key);
          if (value && !value.includes('url(')) copies[i].style.setProperty(key,value);
        }
      });
    }
    const background = document.createElementNS(ns,'rect');
    background.setAttribute('width','100%');
    background.setAttribute('height','100%');
    background.setAttribute('x',view?.x ?? 0);
    background.setAttribute('y',view?.y ?? 0);
    background.setAttribute('fill',getComputedStyle(document.body).backgroundColor);
    svg.prepend(background);
    const xml = new XMLSerializer().serializeToString(svg);
    if (format==='svg') return xml;
    const image = isImage ? figure : new Image();
    if (!isImage) image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
    await image.decode();
    const canvas=document.createElement('canvas');
    const scale=Math.min(dpi/96,Math.sqrt(16000000/(width*height)),8192/width,8192/height);
    canvas.width=Math.max(1,Math.floor(width*scale));
    canvas.height=Math.max(1,Math.floor(height*scale));
    const context=canvas.getContext('2d');
    if (!context) throw Error('Cannot allocate the image. Try a lower resolution.');
    context.fillStyle=getComputedStyle(document.body).backgroundColor;
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const result=canvas.toDataURL().split(',')[1];
    canvas.width=canvas.height=0;
    if (!result) throw Error('Image encoding failed.');
    return result;
  }
  if(format==='csv'||format==='json') {
    const block=doc.blocks.find(b=>b.kind==='table'||(b.kind==='fencedExtension'&&['csv','json'].includes(b.name)));
    if (!block) throw Error('No table or dataset in this document.');
    const rows=block.kind==='table'?[block.headers,...block.rows]:dataset(block);
    return format==='csv'?Papa.unparse(rows):JSON.stringify(rows,null,2);
  }
  if (format===doc.payload.format && mode==='preserve') return doc.payload.source;
  const target=({typ:'typst',tex:'latex',md:'md',mw:'mw'})[format];
  if(!target) throw Error('Unknown format.');
  const result=convert(doc.source,'ma',target,mode);
  if(!result.output.trim()) throw Error('No content to export.');
  return result.output;
}

export async function unpack(encoded) {
  const files=readArchive(decode(encoded));
  const manifest=JSON.parse(new TextDecoder().decode(files.get('manifest.json')));
  files.delete('manifest.json');
  if (manifest.schema!==1 || !Array.isArray(manifest.entries) || !files.has(manifest.mainDocument) ||
      !manifest.mainDocument.endsWith('.ma') || manifest.entries.length!==files.size) throw Error('Invalid package manifest.');
  const output=Object.create(null);
  for (const item of manifest.entries) {
    const content=files.get(item.path);
    if(!content || content.length!==item.size) throw Error('Invalid size or duplicate path.');
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',content));
    if (item.sha256!==Array.from(digest,n=>n.toString(16).padStart(2,'0')).join('')) throw Error('Checksum mismatch: '+item.path);
    let binary='';
    for(let i=0;i<content.length;i+=8192) binary+=String.fromCharCode(...content.subarray(i,i+8192));
    output[item.path]=btoa(binary);
    files.delete(item.path);
  }
  return {main:manifest.mainDocument,files:output};
}
