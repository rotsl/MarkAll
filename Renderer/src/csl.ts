// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { createEngine, type FormatResult } from 'citeme-engine-wasm';
import type {Document} from './types.js';

export async function citations(doc:Document,bib:string,bytes:Uint8Array,styles:Record<string,string>,custom?:string) {
  const fm=doc.blocks.find(b=>b.kind==='frontmatter');
  const style=String(fm?.data.csl??'').trim().toLowerCase();
  if (!style || !bib) return;
  const xml=custom ?? styles[style==='eee'?'ieee':style];
  if(typeof xml!=='string' || xml.length>2_000_000) throw Error('Missing or oversized CSL style: '+style);
  const engine=await createEngine({module_or_path:bytes as Uint8Array<ArrayBuffer>});
  try {
    engine.loadLocale('en-US',styles.locale!);
    engine.loadStyle('document',xml);
    const parsed=JSON.parse(engine.parseBibtex(bib));
    const keys=new Set(doc.blocks.flatMap(b=>b.kind==='paragraph'||b.kind==='heading'?
      b.inlines.flatMap(n=>n.type==='citation'&&n.text?[n.text]:[]):[]));
    const entries: {id:string}[]=parsed.entries.filter((e:{id:string})=>keys.has(e.id));
    const order=[...keys];
    entries.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
    if(!entries.length) return;
    const result:FormatResult[]=JSON.parse(engine.formatBatchWithOutput(JSON.stringify(entries),'document','en-US',false,'plain',false));
    const pairs=entries.map((entry,i)=>[entry.id,result[i]!] as const);
    if(['apa','mla','chicago'].includes(style)) pairs.sort((a,b)=>a[1].reference.localeCompare(b[1].reference));
    return new Map(pairs);
  } finally {engine.free();}
}
