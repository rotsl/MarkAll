// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { Unzip, UnzipInflate } from 'fflate';
import { localPath } from './media.js';

export function readArchive(bytes: Uint8Array, maxBytes = 128*1024*1024) {
  if (bytes.length > maxBytes) throw Error('Archive too large');
  const files = new Map<string,Uint8Array>();
  const names = new Set<string>();
  let total = 0;
  const reader = new Unzip(entry => {
    const path = entry.name;
    const key = path.normalize('NFC').toLowerCase();
    if (localPath(path)!==path || names.has(key) || names.size>=10000 || path.length>1024) {
      throw Error('Invalid or duplicate archive path: '+path);
    }
    names.add(key);
    const pieces:Uint8Array[] = [];
    let size=0;
    entry.ondata=(error,chunk,final)=>{
      if(error) throw error;
      total+=chunk.length;
      if(total>maxBytes) throw Error('Archive exceeds uncompressed size limit');
      size+=chunk.length;
      pieces.push(chunk);
      if(final) {
        const file = new Uint8Array(size);
        let pos=0;
        for (const piece of pieces) { file.set(piece,pos); pos+=piece.length; }
        files.set(path,file);
      }
    };
    entry.start();
  });
  reader.register(UnzipInflate);
  for(let i=0;i<bytes.length;i+=4096) reader.push(bytes.subarray(i,i+4096),i+4096>=bytes.length);
  if(files.size!==names.size || !files.has('manifest.json')) throw Error('Incomplete archive');
  return files;
}
