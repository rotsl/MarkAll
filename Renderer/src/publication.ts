// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import type { Document } from './types.js';
import { localPath } from './media.js';

export interface Publication {
  labels:Map<string,string>;
  numbers:Map<string,number>;
  references:string[];
}

export function bibliographyPaths(doc:Document) {
  const fm=doc.blocks.find(b=>b.kind==='frontmatter');
  const raw=fm?.data.bibliography;
  return (Array.isArray(raw)?raw:[raw]).flatMap(name=>{
    const path=typeof name==='string' && localPath(name);
    return path && /\.bib$/i.test(path) ? [path] : [];
  });
}

export function publication(doc:Document, bibliography=''):Publication {
  const labels=new Map<string,string>();
  const numbers=new Map<string,number>();
  const entries=new Map<string,string>();
  const references:string[]=[];
  const levels=Array<number>(6).fill(0);
  let figures=0, equations=0;
  for(const entry of bibliography.split(/^\s*@(?=\w+\s*\{)/m)) {
    const key=/^\w+\s*\{\s*([^,\s]+),/.exec(entry)?.[1];
    if(!key) continue;
    const fields=new Map<string,string>();
    for(const m of entry.matchAll(/(\w+)\s*=\s*(?:\{((?:[^{}]|\{[^{}]*\})*)\}|"([^"]*)"|(\d+))/g)) {
      fields.set(m[1]!.toLowerCase(),(m[2]??m[3]??m[4]!).replace(/[{}]/g,''));
    }
    const text=['author','title','journal','publisher','year','doi'].map(k=>fields.get(k)).filter(Boolean).join('. ');
    if(text) entries.set(key,text);
  }
  for (const block of doc.blocks) {
    if (block.kind==='heading') {
      const i=block.level-1;
      levels[i]!++;
      levels.fill(0,i+1);
      labels.set(block.slug,levels.slice(0,i+1).join('.'));
    }
    if (block.kind==='mathBlock') {
      equations++;
      if (block.label) labels.set(block.label,/\\tag\{([^}]+)\}/.exec(block.code)?.[1] ?? String(equations));
    }
    if(block.kind!=='paragraph' && block.kind!=='heading') continue;
    for(const node of block.inlines) {
      if(node.type==='image' && node.attributes) {
        const id=/(?:^|\s)#([\w:.-]+)/.exec(node.attributes)?.[1];
        if(id) labels.set(id,String(++figures));
      }
      if(node.type==='citation' && node.text && entries.has(node.text) && !numbers.has(node.text)) {
        references.push(entries.get(node.text)!);
        numbers.set(node.text,references.length);
      }
    }
  }
  return {labels,numbers,references};
}
