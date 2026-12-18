// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import type { InlineNode } from './types.js';
import { sanitiseSvg } from './security.js';

export const mime: Record<string, string> = {
  png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', webp:'image/webp',
  gif:'image/gif', svg:'image/svg+xml', tif:'image/tiff', tiff:'image/tiff',
  m4a:'audio/mp4', mp3:'audio/mpeg', wav:'audio/wav', mp4:'video/mp4', mov:'video/quicktime',
};

export function localPath(raw: string): string | undefined {
  try {
    const path = decodeURIComponent(raw.trim()).replace(/^\.\//, '');
    if (!path || /[:\\\x00-\x1f]/.test(path) || path.split('/').some(part => !part || part.startsWith('.'))) return;
    return path;
  } catch { return; }
}

export function mediaReference(raw:string):string {
  let value=raw.trim();
  try { value=decodeURIComponent(value); } catch { /* Literal percent in a filename. */ }
  const pairs:Record<string,string>={"'":"'","\"":"\"","‘":"’","“":"”","<":">"};
  return value.length>=2 && pairs[value[0]!]===value.at(-1) ? value.slice(1,-1) : value;
}

export function mediaUrl(path: string, bytes: Uint8Array): string {
  const kind = mime[mediaReference(path).split('.').pop()!.toLowerCase()];
  if (!kind) throw new Error('Unsupported media: ' + path);
  if (kind === 'image/svg+xml') {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sanitiseSvg(new TextDecoder().decode(bytes)));
  }
  let binary = '';
  for (let i=0; i<bytes.length; i+=8192) binary += String.fromCharCode(...bytes.subarray(i, i+8192));
  return 'data:' + kind + ';base64,' + btoa(binary);
}

export function renderMedia(node: InlineNode, assets: Record<string,string> | undefined, esc: (s:string)=>string): string {
  const raw = node.url ?? '';
  const path = assets && Object.hasOwn(assets,raw) ? raw : localPath(raw);
  const src = path && assets && Object.hasOwn(assets,path) ? assets[path] : undefined;
  const alt = esc(node.text ?? '');
  if (!src) {
    const target=mediaReference(raw);
    if (/^(?:\/(?!\/)|file:\/\/\/)/.test(target)) {
      return '<button type="button" class="media-permission" data-reference="'+esc(raw)+'">Choose file to preview: '+esc(target)+'</button>';
    }
    return '<span class="render-warning" role="img" aria-label="'+alt+'">Missing or blocked media: '+esc(raw)+'</span>';
  }
  const attrs = node.attributes ?? '';
  const id = /(?:^|\s)#([\w:.-]+)/.exec(attrs)?.[1] ?? '';
  const width = /\bwidth=(\d{1,4}(?:%|px)?)/.exec(attrs)?.[1];
  const align = /\balign=(left|center|right)/.exec(attrs)?.[1] ?? 'left';
  const caption = /\bcaption="([^"]*)"/.exec(attrs)?.[1];
  const tag = src.startsWith('data:video/') ? 'video' : src.startsWith('data:audio/') ? 'audio' : 'img';
  const size = width ? ' style="width:'+width+(/^\d+$/.test(width)?'px':'')+'"' : '';
  const element = '<'+tag+' src="'+esc(src)+'"'+size+(tag==='img' ? ' alt="'+alt+'">' : ' controls preload="metadata" aria-label="'+alt+'">'+alt+'</'+tag+'>');
  if (!attrs) return element;
  return '<span class="figure"'+(id?' id="'+id+'"':'')+' style="text-align:'+align+'">'+element+
    (caption?'<span class="caption">'+esc(caption)+'</span>':'')+'</span>';
}
