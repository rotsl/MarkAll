// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import Papa from 'papaparse';

export function dataset(block: {name:string,body:string}):unknown[][] {
  let rows:unknown;
  if (block.name==='csv') {
    const result=Papa.parse<string[]>(block.body,{delimiter:',',skipEmptyLines:'greedy'});
    if(result.errors.length) {
      const error=result.errors[0]!;
      throw Error('Row '+((error.row ?? 0)+1)+': '+error.message);
    }
    rows=result.data;
  } else {
    const value=JSON.parse(block.body);
    rows=Array.isArray(value)?value:value?.rows;
    if(Array.isArray(rows) && value.columns!==undefined) rows=[value.columns,...rows];
  }
  if (!Array.isArray(rows) || !rows.length || !Array.isArray(rows[0]) || !rows[0].length) {
    throw Error('Expected a nonempty table of rows.');
  }
  const count=rows[0].length;
  for(const [i,row] of rows.entries()) {
    if (!Array.isArray(row) || row.length!==count) throw Error('Row '+(i+1)+' must contain '+count+' columns.');
    const bad=row.findIndex(item=>item!==null && typeof item==='object');
    if(bad>=0) throw Error('Row '+(i+1)+', column '+(bad+1)+' must contain a single value.');
  }
  return rows;
}
