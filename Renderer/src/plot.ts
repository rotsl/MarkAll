// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import Papa from 'papaparse';
import { expressionNames } from './notation.js';
import { evaluate } from './math.js';

export type PlotType =
  | 'function'
  | 'scatter'
  | 'line'
  | 'bar'
  | 'histogram'
  | 'box'
  | 'heatmap'
  | 'contour'
  | 'polar'
  | 'parametric'
  | 'roc' | 'precision-recall' | 'confusion-matrix' | 'density'
  | 'ecdf' | 'regression' | 'residual' | 'correlation' | 'learning-curve';

export interface PlotConfig {
  type: PlotType;
  /** Derived series used by the statistical renderers. */
  observations?: number[][];
  bins?: boolean;
  correlationScale?: boolean;
  function?: string;
  parametricX?: string;
  parametricY?: string;
  domain?: [number, number];
  range?: [number, number];
  xlabel?: string;
  ylabel?: string;
  title?: string;
  /** Number of sample points for function plots. */
  samples?: number;
  /** Logarithmic axis flags. */
  logX?: boolean;
  logY?: boolean;
  /** Optional dataset name for scatter/line/bar plots. */
  dataset?: string;
  /** Inline CSV data for scatter/line/bar plots. */
  data?: string;
  /** Error bar column name. */
  errorBars?: string;
  /** Color hex, e.g. "#1f77b4". */
  color?: string;
  /** Marker style. */
  marker?: 'circle' | 'square' | 'triangle' | 'cross' | 'none';
}

/** Parse a ```plot block body into a PlotConfig. */
export function parsePlotBlock(body: string): PlotConfig {
  const cfg: PlotConfig = { type: 'function' };
  const lines = body.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf(':');
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim().toLowerCase();
    const val = trimmed.slice(idx + 1).trim();
    switch (key) {
      case 'type': cfg.type = val as PlotType; break;
      case 'function': cfg.function = expressionNames(val); break;
      case 'parametric_x': case 'parametricx': cfg.parametricX = expressionNames(val); break;
      case 'parametric_y': case 'parametricy': cfg.parametricY = expressionNames(val); break;
      case 'domain': cfg.domain = parsePair(val); break;
      case 'range': cfg.range = parsePair(val); break;
      case 'xlabel': cfg.xlabel = val; break;
      case 'ylabel': cfg.ylabel = val; break;
      case 'title': cfg.title = val; break;
      case 'samples': cfg.samples = Number.parseInt(val, 10); break;
      case 'log_x': case 'logx': cfg.logX = val === 'true'; break;
      case 'log_y': case 'logy': cfg.logY = val === 'true'; break;
      case 'dataset': cfg.dataset = val; break;
      case 'data':
        if (val === '|') {
          const data: string[] = [];
          while (i + 1 < lines.length && /^\s+/.test(lines[i + 1]!)) data.push(lines[++i]!.trim());
          cfg.data = data.join('\n');
        } else {
          cfg.data = val;
        }
        break;
      case 'error_bars': case 'errorbars': cfg.errorBars = val; break;
      case 'color': cfg.color = val; break;
      case 'marker': cfg.marker = val as PlotConfig['marker']; break;
    }
  }
  if (cfg.parametricX && cfg.parametricY && !/^\s*type:/m.test(body)) cfg.type='parametric';
  return cfg;
}

function parsePair(s: string): [number, number] | undefined {
  const m = /\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/.exec(s);
  if (!m) return undefined;
  return [Number.parseFloat(m[1]!), Number.parseFloat(m[2]!)];
}

/** Sample a function plot into a series of [x, y] points. */
export function sampleFunction(cfg: PlotConfig, variables: Map<string, number | boolean> = new Map()): Array<[number, number]> {
  if (!cfg.function) return [];
  const [lo, hi] = cfg.domain ?? [0, 1];
  const samples = cfg.samples ?? 200;
  const pts: Array<[number, number]> = [];
  const scope = new Map(variables);
  for (let i = 0; i <= samples; i++) {
    const x = lo + ((hi - lo) * i) / samples;
    scope.set('x', x);
    const result = evaluate(cfg.function, { variables: scope });
    const y = typeof result.value === 'number' ? result.value : Number.NaN;
    pts.push([x, y]);
  }
  return pts;
}

/**
 * Parse inline CSV data into rows of numbers. Non-numeric cells become NaN
 * rather than dropping the row, so missing values are preserved visibly and
 * never silently replaced with zero. Empty lines and `#` comment lines are
 * skipped.
 */
export function parseCsvData(body: string): number[][] {
  return Papa.parse<string[]>(body,{delimiter:',',comments:'#',skipEmptyLines:'greedy'}).data
    .map(row => row.map(cell => cell.trim() ? Number(cell) : NaN));

}

// Keep a separate viewport for each mounted interactive figure.
export interface PlotViewport {
  x?: [number,number];
  y?: [number,number];
  probe?: number;
}

function extent(lo:number, hi:number, previous?:[number,number]): [number,number] {
  if (lo===hi) {
    const delta = Math.abs(lo)*0.05 || 1;
    lo-=delta; hi+=delta;
  }
  if (!previous) return [lo,hi];
  const span = Math.max(previous[1]-previous[0],hi-lo);
  return [lo<previous[0]?lo-span*.25:previous[0],hi>previous[1]?hi+span*.25:previous[1]];
}

function label(n:number):string {
  if (!n) return '0';
  return Math.abs(n)>=1e5 || Math.abs(n)<1e-3 ? n.toExponential(2) : String(Number(n.toPrecision(5)));
}

function ticks(lo:number,hi:number,log=false):number[] {
  const span = hi-lo;
  const unit=10**Math.floor(Math.log10(span/5));
  const step = log && span>=Math.log(10) ? Math.log(10)*Math.ceil(span/(6*Math.log(10)))
    : unit*([1,2,2.5,5,10].find(n=>n*unit>=span/6) ?? 10);
  const values:number[]=[];
  for(let i=0;i<10;i++){
    const n=(Math.ceil(lo/step-1e-10)+i)*step;
    if(!Number.isFinite(n) || n>hi+step*1e-10) break;
    values.push(n);
  }
  return values;
}

function scientificFrame(cfg:PlotConfig):string {
  return '<svg xmlns="http://www.w3.org/2000/svg" width="760" height="416" viewBox="-56 -10 760 416" role="img" font-family="system-ui,sans-serif" font-size="13" fill="currentColor">'+
    '<title>'+esc(cfg.title || cfg.type)+'</title>'+
    '<text x="320" y="14" font-size="16" font-weight="600" text-anchor="middle">'+esc(cfg.title || cfg.type)+'</text>'+
    '<text x="320" y="382" text-anchor="middle">'+esc(cfg.xlabel || (cfg.type==='box'?'Group':'x'))+(cfg.logX?' (log)':'')+'</text>'+
    '<text transform="translate(-39 180) rotate(-90)" text-anchor="middle">'+esc(cfg.ylabel || (cfg.type==='box'?'Value':'y'))+(cfg.logY?' (log)':'')+'</text>';
}

function scientificGrid(axis:'x'|'y',lo:number,hi:number,log=false):string {
  return ticks(lo,hi,log).map(v=>{
    const ratio=(v-lo)/(hi-lo);
    const x=40+560*ratio, y=320-280*ratio;
    const number=label(log?Math.exp(v):v);
    const grid=' stroke="currentColor" stroke-opacity="'+(v===0 && !log ? .48 : .15)+'"';
    return axis==='x'
      ? '<line x1="'+x+'" x2="'+x+'" y1="40" y2="320"'+grid+'/><text x="'+x+'" y="340" text-anchor="middle">'+number+'</text>'
      : '<line x1="40" x2="600" y1="'+y+'" y2="'+y+'"'+grid+'/><text x="33" y="'+(y+4)+'" text-anchor="end">'+number+'</text>';
  }).join('');
}

function statisticalPlot(cfg:PlotConfig):string {
  const matrix=parseCsvData(cfg.data ?? '');
  const invalid=(message:string)=>plotMessage(640,360,40,message);
  if (!matrix.length || !matrix[0]?.length) return invalid('No data');
  if (matrix.length*matrix[0].length>50000) return invalid('Grid exceeds 50000 values');
  for (const [index,row] of matrix.entries()) {
    if(row.length!==matrix[0].length || !row.every(Number.isFinite)) return invalid('Invalid numeric row '+(index+1));
  }
  const values=matrix.flat();
  const min=cfg.correlationScale?-1:Math.min(...values), max=cfg.correlationScale?1:Math.max(...values);
  const ratio=(n:number)=>(n-min)/(max-min || 1);
  const color=cfg.color ?? '#1f77b4';
  const shade=(v:number)=>cfg.correlationScale
    ? 'fill="'+(v<0?'#bd5323':'#1677a4')+'" fill-opacity="'+Math.min(1,Math.abs(v))+'"'
    : 'fill="'+color+'" fill-opacity="'+(.1+.9*ratio(v))+'"';
  let svg=scientificFrame(cfg);
  const columns=matrix[0].length;
  const box=cfg.type==='box', contour=cfg.type==='contour';
  const stepX=Math.max(1,Math.ceil(columns/12));
  for(let col=0;col<columns;col+=stepX){
    const x=40+560*(contour?col/Math.max(columns-1,1):(col+.5)/columns);
    svg+='<text x="'+x+'" y="331" text-anchor="middle">'+(col+1)+'</text>';
  }
  if (!box) {
    for(let row=0;row<matrix.length;row+=Math.max(1,Math.ceil(matrix.length/10))){
      const y=50+260*(contour?row/Math.max(matrix.length-1,1):(row+.5)/matrix.length);
      svg+='<text x="32" y="'+(y+4)+'" text-anchor="end">'+(row+1)+'</text>';
    }
    for(let i=0;i<=10;i++){
      const v=min+(max-min)*i/10;
      const style=contour?'fill="'+color+'" fill-opacity="'+(.3+.07*i)+'"':shade(v);
      svg+='<rect x="615" y="'+(290-i*23)+'" width="12" height="23" '+style+'/>';
      if(i%2===0) svg+='<text x="632" y="'+(305-i*23)+'">'+label(v)+'</text>';
    }
  }
  if(cfg.type==='box') {
    const stride=560/matrix[0].length;
    const [lo,hi]=extent(min,max);
    const y=(v:number)=>320-280*(v-lo)/(hi-lo);
    svg+=scientificGrid('y',lo,hi);
    for(let col=0;col<matrix[0].length;col++){
      const data=matrix.map(row=>row[col]!).sort((a,b)=>a-b);
      const quantile=(q:number)=>{
        const i=q*(data.length-1), j=Math.floor(i);
        return data[j]!+(data[Math.ceil(i)]!-data[j]!)*(i-j);
      };
      const x=40+(col+.5)*stride, w=Math.min(48,stride*.6);
      const q1=quantile(.25),q3=quantile(.75), limit=1.5*(q3-q1);
      const inside=data.filter(v=>v>=q1-limit && v<=q3+limit);
      svg+='<g stroke="'+color+'"><path d="M'+x+' '+y(inside[0]!)+' V'+y(inside.at(-1)!)+'"/>';
      for (const v of [inside[0]!,inside.at(-1)!]) svg+='<line x1="'+(x-w/4)+'" x2="'+(x+w/4)+'" y1="'+y(v)+'" y2="'+y(v)+'"/>';
      svg+='<rect x="'+(x-w/2)+'" y="'+y(q3)+'" width="'+w+'" height="'+(y(q1)-y(q3))+'" fill="white"/>';
      svg+='<path d="M'+(x-w/2)+' '+y(quantile(.5))+' h'+w+'" stroke-width="3"/>';
      for(const v of data) if(v<q1-limit || v>q3+limit) svg+='<circle cx="'+x+'" cy="'+y(v)+'" r="2"/>';
      svg+='</g>';
    }
  } else if(cfg.type==='heatmap') {
    const w=560/matrix[0].length,h=260/matrix.length;
    matrix.forEach((row,y)=>row.forEach((v,x)=>{
      svg+='<rect x="'+(40+w*x)+'" y="'+(50+h*y)+'" width="'+w+'" height="'+h+'" '+shade(v)+'><title>'+v+'</title></rect>';
      if(w>58 && h>22) svg+='<text text-anchor="middle" x="'+(40+w*(x+.5))+'" y="'+(54+h*(y+.5))+'" style="paint-order:stroke;stroke:Canvas;stroke-width:3px">'+label(v)+'</text>';
    }));
  } else {
    if(matrix.length<2 || matrix[0].length<2) return invalid('Contour requires at least a 2 by 2 grid');
    const w=560/(matrix[0].length-1),h=260/(matrix.length-1);
    for(let level=1;level<=9;level++) {
      const z=min+(max-min)*level/10;
      let path='';
      for(let y=0;y<matrix.length-1;y++) for(let x=0;x<matrix[0].length-1;x++) {
        const corners=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]] as const;
        let move=true;
        for(let i=0;i<4;i++) {
          const [ax,ay]=corners[i]!, [bx,by]=corners[(i+1)%4]!;
          const a=matrix[ay]![ax]!,b=matrix[by]![bx]!;
          if ((a<z)===(b<z)) continue;
          const t=(z-a)/(b-a);
          path+=(move?'M':'L')+(40+w*(ax+t*(bx-ax))).toFixed(2)+' '+(50+h*(ay+t*(by-ay))).toFixed(2);
          move=!move;
        }
      }
      if(path) svg+='<path d="'+path+'" stroke="'+color+'" fill="none" stroke-opacity="'+(.3+.07*level)+'"><title>'+z+'</title></path>';
    }
  }
  return svg+'<text x="40" y="355">Min '+label(min)+' · Max '+label(max)+'</text></svg>';
}

/** Build a minimal SVG rendering of a function plot. Vector-only. */
export function renderPlotSvg(cfg: PlotConfig, variables?: Map<string, number | boolean>, viewport?:PlotViewport): string {
  const width = 640;
  const height = 360;
  const margin = 40;
  for (const [limits,log] of [[cfg.range,cfg.logY],[cfg.domain,false]] as const) {
    if (limits && (!limits.every(Number.isFinite) || limits[0]>=limits[1] || (log && limits[0]<=0)))
      return plotMessage(width,height,margin,'Invalid plot limits');
  }
  if (cfg.color && !/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(cfg.color)) {
    return plotMessage(width, height, margin, 'Invalid plot color: expected a hexadecimal color.');
  }
  if (cfg.samples !== undefined && (!Number.isInteger(cfg.samples) || cfg.samples < 2 || cfg.samples > 10000)) {
    return plotMessage(width, height, margin, 'Invalid sample count: expected 2 to 10000.');
  }
  if (['roc','precision-recall','confusion-matrix','density','ecdf','regression','residual','correlation','learning-curve'].includes(cfg.type)) {
    return researchPlot(cfg);
  }
  if (['box','heatmap','contour'].includes(cfg.type)) return statisticalPlot(cfg);
  let pts: Array<[number, number]>;
  let dataWarning = '';
  if (cfg.type === 'parametric' || cfg.type === 'polar') {
    const [lo,hi] = cfg.domain ?? [0,2*Math.PI];
    const samples = cfg.samples ?? 200;
    pts = [];
    const scope = new Map(variables);
    const value = (expression:string) => Number(evaluate(expression,{variables:scope}).value);
    for (let i=0; i<=samples; i++) {
      const t = lo+(hi-lo)*i/samples;
      scope.set('x', t);
      scope.set('t', t);
      if (cfg.type==='polar') {
        const radius = value(cfg.function ?? '1');
        pts.push([radius*Math.cos(t),radius*Math.sin(t)]);
      } else pts.push([value(cfg.parametricX ?? 't'),value(cfg.parametricY ?? 't')]);
    }
  } else if (cfg.type==='histogram') {
    const values = parseCsvData(cfg.data ?? '').map(row=>row[0]!).filter(Number.isFinite);
    if (!values.length) return plotMessage(width,height,margin,'No numeric data');
    const bins = Math.min(50,Math.ceil(Math.sqrt(values.length)));
    const min = Math.min(...values);
    const step = (Math.max(...values)-min || 1)/bins;
    const counts = Array<number>(bins).fill(0);
    for (const v of values) counts[Math.min(bins-1,Math.floor((v-min)/step))]!++;
    return renderPlotSvg({...cfg,type:'bar',bins:true,xlabel:cfg.xlabel??'Value',ylabel:cfg.ylabel??'Frequency',range:cfg.range??[0,Math.max(...counts)],data:counts.map((n,i)=>[min+step*(i+.5),n].join(',')).join('\n')},variables);
  } else if (cfg.type === 'function') {
    pts = sampleFunction(cfg, variables);
  } else if (['scatter', 'line', 'bar'].includes(cfg.type)) {
    const lines = (cfg.data ?? '').split(/\r?\n/).filter((line) => line.trim() && !line.trim().startsWith('#'));
    if (lines.length && lines[0]!.split(',').every((cell) => /^[A-Za-z_][\w .-]*$/.test(cell.trim()))) lines.shift();
    const rows = parseCsvData(lines.join('\n'));
    if (rows.some((row) => row.length < 2 || row.length !== rows[0]?.length || row.some((value) => !Number.isFinite(value)))) {
      dataWarning = 'Invalid CSV data: expected numeric columns in every row.';
    }
    pts = rows.filter((row) => row.length >= 2 && row.every(Number.isFinite)).map((row) => [row[0]!, row[1]!]);
  } else {
    return plotMessage(width, height, margin, `Unsupported plot type: ${cfg.type}`);
  }
  if (pts.length === 0) {
    if (dataWarning) return plotMessage(width, height, margin, dataWarning);
    return `<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><text x="${margin}" y="${height / 2}">No data</text></svg>`;
  }
  // For log axes, non-positive values are undefined and are dropped. We do
  // not silently replace them with zero or clamp them.
  const cleanPts = pts.filter((p) => {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) return false;
    if (cfg.logX && p[0] <= 0) return false;
    if (cfg.logY && p[1] <= 0) return false;
    return true;
  });
  if (cleanPts.length === 0) {
    return `<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><text x="${margin}" y="${height / 2}">No plottable data (check log-axis domain)</text></svg>`;
  }
  const xs = cleanPts.map((p) => p[0]);
  const ys = cleanPts.map((p) => p[1]);
  if(cfg.observations) {
    for(const [x,y] of cfg.observations) {
      if(x===undefined || y===undefined || (cfg.logX && x<=0) || (cfg.logY && y<=0)) continue;
      xs.push(x); ys.push(y);
    }
  }
  const horizontal=cfg.logX?xs.map(Math.log):xs;
  const vertical=cfg.logY?ys.map(Math.log):ys.slice();
  let left=Math.min(...horizontal),right=Math.max(...horizontal);
  if(cfg.type==='scatter' || cfg.observations){
    const pad=(right-left)*.035;
    left-=pad; right+=pad;
  }
  if(cfg.type==='bar'){
    const pad=(right-left)/(2*Math.max(1,xs.length-1)) || .5;
    left-=pad; right+=pad;
    if(!cfg.logY) vertical.push(0);
  }
  if(cfg.errorBars && cfg.data){
    const rows=parseCsvData(cfg.data);
    const names=Papa.parse<string[]>(cfg.data,{delimiter:',',preview:1}).data[0] ?? [];
    const col=names.includes(cfg.errorBars)?names.indexOf(cfg.errorBars):parseIntSafe(cfg.errorBars);
    if(!Number.isInteger(col)) return plotMessage(width,height,margin,'Unknown error bar column');
    for(const row of rows){
      if(!Number.isFinite(row[1])) continue;
      const delta=row[col]!;
      if(!Number.isFinite(delta)||delta<0 || (cfg.logY && row[1]!<=delta))
        return plotMessage(width,height,margin,'Invalid error bar');
      for(const v of [row[1]!-delta,row[1]!+delta]) vertical.push(cfg.logY?Math.log(v):v);
    }
  }
  if((cfg.type==='scatter'||cfg.observations) && !cfg.range){
    const low=vertical.reduce((a,b)=>Math.min(a,b)), high=vertical.reduce((a,b)=>Math.max(a,b));
    const pad=(high-low)*.04;
    vertical.push(low-pad,high+pad);
  }
  // Include a nearby physical zero before retaining the live scale. Small
  // positive tails must not trigger an artificial negative axis on a drag.
  if (viewport && !cfg.range && !cfg.logY) {
    const low=vertical.reduce((a,b)=>Math.min(a,b)), high=vertical.reduce((a,b)=>Math.max(a,b));
    if (low>=0 && low<high*.05 || high<=0 && high>low*.05) vertical.push(0);
  }
  const [xMin,xMax]=extent(left,right,viewport?.x);
  const [yMin,yMax]=cfg.range ? cfg.range.map(n=>cfg.logY?Math.log(n):n) as [number,number]
    : extent(vertical.reduce((a,b)=>Math.min(a,b)),vertical.reduce((a,b)=>Math.max(a,b)),viewport?.y);
  if(viewport){viewport.x=[xMin,xMax];viewport.y=[yMin,yMax];}
  const xScale = (x: number) => {
    const v = cfg.logX ? Math.log(x) : x;
    return margin + ((v - xMin) / (xMax - xMin || 1)) * (width - 2 * margin);
  };
  const yScale = (y: number) => {
    const v = cfg.logY ? Math.log(y) : y;
    return height - margin - ((v - yMin) / (yMax - yMin || 1)) * (height - 2 * margin);
  };
  let move=true;
  const path = pts.map(([x,y])=>{
    const a=xScale(x), b=yScale(y);
    if(!Number.isFinite(a)||!Number.isFinite(b)){move=true;return '';}
    const command=move?'M':'L';
    move=false;
    return command+a.toFixed(2)+','+b.toFixed(2);
  }).join(' ');
  const color=cfg.color ?? '#217bb2';
  let svg=scientificFrame(cfg)+scientificGrid('x',xMin,xMax,cfg.logX)+scientificGrid('y',yMin,yMax,cfg.logY);
  svg+='<rect x="40" y="40" width="560" height="280" fill="none" stroke="currentColor" stroke-opacity=".55"/>';
  if(dataWarning) svg+='<text x="40" y="361">'+esc(dataWarning)+'</text>';
  if(viewport){
    const lo=Math.min(...ys),hi=Math.max(...ys);
    svg+='<text x="600" y="30" text-anchor="end" font-size="11">y '+label(lo)+' … '+label(hi)+'</text>';
  }
  svg+='<svg x="40" y="40" width="560" height="280" viewBox="40 40 560 280" overflow="hidden">';
  if (cfg.observations) {
    for(const [x,y] of cfg.observations) {
      if(x===undefined || y===undefined || (cfg.logX && x<=0) || (cfg.logY && y<=0)) continue;
      svg+='<circle cx="'+xScale(x)+'" cy="'+yScale(y)+'" r="3.5" fill="currentColor" fill-opacity=".68"/>';
    }
  }
  if (cfg.type === 'scatter' && cfg.marker !== 'none') {
    for (const [x, y] of cleanPts) {
      const cx=xScale(x), cy=yScale(y);
      if (cfg.marker==='square') svg+='<rect x="'+(cx-3)+'" y="'+(cy-3)+'" width="6" height="6" fill="'+color+'"/>';
      else if (cfg.marker==='triangle') svg+='<path d="M'+cx+' '+(cy-4)+'l4 7h-8Z" fill="'+color+'"/>';
      else if (cfg.marker==='cross') svg+='<path d="M'+(cx-3)+' '+cy+'h6m-3 -3v6" stroke="'+color+'"/>';
      else svg += `<circle cx="${xScale(x).toFixed(2)}" cy="${yScale(y).toFixed(2)}" r="3" fill="${esc(color)}"/>\n`;
    }
  } else if (cfg.type === 'scatter') {
    // Marker display disabled.
  } else if (cfg.type === 'bar') {
    const barWidth = cfg.bins ? 560/cleanPts.length : Math.min(36,560/cleanPts.length*0.7);
    const baseline = cfg.logY ? 320 : yScale(Math.max(Math.min(0, yMax), yMin));
    for (const [x, y] of cleanPts) {
      const top = yScale(y);
      svg += `<rect x="${(xScale(x) - barWidth / 2).toFixed(2)}" y="${Math.min(top, baseline).toFixed(2)}" width="${barWidth.toFixed(2)}" height="${Math.abs(top - baseline).toFixed(2)}" fill="${esc(color)}"/>\n`;
    }
  } else {
    svg += `<path d="${path}" fill="none" stroke="${esc(color)}" stroke-width="1.5"/>\n`;
  }
  // Error bars: render when data and errorBars column are supplied.
  if (cfg.data && cfg.errorBars) {
    const rows = parseCsvData(cfg.data);
    const names = Papa.parse<string[]>(cfg.data,{delimiter:',',preview:1}).data[0] ?? [];
    const errCol = names.includes(cfg.errorBars) ? names.indexOf(cfg.errorBars) : parseIntSafe(cfg.errorBars);
    if (!Number.isNaN(errCol)) {
      for (const row of rows) {
        const x = row[0] ?? Number.NaN;
        const y = row[1] ?? Number.NaN;
        const err = row[errCol] ?? Number.NaN;
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(err)) continue;
        if ((cfg.logX && x<=0) || (cfg.logY && y<=err)) continue;
        const cx = xScale(x);
        svg += `<line class="error-bar" x1="${cx.toFixed(2)}" y1="${yScale(y - err).toFixed(2)}" x2="${cx.toFixed(2)}" y2="${yScale(y + err).toFixed(2)}" stroke="${color}" stroke-width="1"/>\n`;
        svg += `<line class="error-bar" x1="${(cx - 3).toFixed(2)}" y1="${yScale(y - err).toFixed(2)}" x2="${(cx + 3).toFixed(2)}" y2="${yScale(y - err).toFixed(2)}" stroke="${color}" stroke-width="1"/>\n`;
        svg += `<line class="error-bar" x1="${(cx - 3).toFixed(2)}" y1="${yScale(y + err).toFixed(2)}" x2="${(cx + 3).toFixed(2)}" y2="${yScale(y + err).toFixed(2)}" stroke="${color}" stroke-width="1"/>\n`;
      }
    }
  }
  svg+='</svg>';
  if (cfg.type==='function' && cfg.function && viewport?.probe!==undefined) {
    const x=viewport.probe;
    const y=Number(evaluate(cfg.function,{variables:new Map([...variables??[],['x',x]])}).value);
    const px=xScale(x),py=yScale(y);
    if(px>=40 && px<=600 && py>=40 && py<=320){
      svg+='<line x1="'+px+'" x2="'+px+'" y1="'+py+'" y2="320" stroke="currentColor" stroke-dasharray="4 3"/>'+
        '<circle class="probe" cx="'+px+'" cy="'+py+'" r="5" fill="#d65a17" stroke="currentColor"/>'+
        '<text x="40" y="30" font-size="11">x = '+label(x)+'   f(x) = '+label(y)+'</text>';
    }
  }
  svg += '</svg>';
  return svg;
}

function plotMessage(width: number, height: number, margin: number, message: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><text x="${margin}" y="${height / 2}">${esc(message)}</text></svg>`;
}

function parseIntSafe(s: string): number {
  const n = Number.parseInt(s, 10);
  return Number.isNaN(n) ? Number.NaN : n;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Statistical transformations share the axis and SVG code with ordinary plots. */
function researchPlot(cfg:PlotConfig):string {
  const error=(s:string)=>plotMessage(640,360,40,s);
  const rows=parseCsvData(cfg.data ?? '');
  if(rows[0]?.every(Number.isNaN)) rows.shift();
  if(!rows.length || rows.length>50000 || rows.some(row=>row.length!==rows[0]!.length || !row.every(Number.isFinite)))
    return error('Expected 1 to 50000 complete numeric rows.');
  const draw=(data:number[][],type:PlotType,xlabel:string,ylabel:string,range?:[number,number])=>
    renderPlotSvg({...cfg,type,correlationScale:cfg.type==='correlation',observations:cfg.type==='regression'?rows:undefined,data:data.map(r=>r.join(',')).join('\n'),range:cfg.range??range,
      xlabel:cfg.xlabel??xlabel,ylabel:cfg.ylabel??ylabel,title:cfg.title??cfg.type});
  const xs=rows.map(r=>r[0]!);
  const mean=(values:number[])=>values.reduce((a,b)=>a+b,0)/values.length;
  if(cfg.type==='confusion-matrix') {
    if(rows.length!==rows[0]!.length || rows.some(row=>row.some(n=>n<0 || !Number.isInteger(n)))) return error('Expected a square matrix of nonnegative counts.');
    return draw(rows,'heatmap','Predicted','Actual');
  }
  if(cfg.type==='density' || cfg.type==='ecdf') {
    xs.sort((a,b)=>a-b);
    if(cfg.type==='ecdf') {
      if(xs.length>25000) return error('ECDF accepts up to 25000 observations.');
      return draw(xs.flatMap((x,i)=>[[x,i/xs.length],[x,(i+1)/xs.length]]),'line','Value','Cumulative probability',[0,1]);
    }
    const m=mean(xs);
    const bandwidth=1.06*Math.sqrt(mean(xs.map(x=>(x-m)**2)))*xs.length**(-0.2);
    if(!bandwidth) return error('Density needs distinct observations.');
    const points=Array.from({length:151},(_,i)=>{
      const x=xs[0]!-3*bandwidth+i*(xs.at(-1)!-xs[0]!+6*bandwidth)/150;
      const sum=xs.reduce((s,v)=>s+Math.exp(-0.5*((x-v)/bandwidth)**2),0);
      return [x,sum/(xs.length*bandwidth*Math.sqrt(2*Math.PI))];
    });
    return draw(points,'line','Value','Density');
  }
  if(rows[0]!.length<2) return error('Expected at least two numeric columns.');
  if(cfg.type==='learning-curve') return draw(rows,'line','Epoch','Score');
  if(cfg.type==='correlation') {
    if(rows[0]!.length>64 || rows[0]!.length**2*rows.length>2e7) return error('Correlation dataset is too large.');
    const columns=rows[0]!.map((_,i)=>{
      const values=rows.map(r=>r[i]!);
      const m=mean(values);
      const norm=Math.sqrt(values.reduce((s,v)=>s+(v-m)**2,0));
      return values.map(v=>(v-m)/norm);
    });
    if(columns.some(col=>!col.every(Number.isFinite))) return error('Correlation is undefined for a constant variable.');
    return draw(columns.map(a=>columns.map(b=>a.reduce((s,v,i)=>s+v*b[i]!,0))),'heatmap','Variable','Variable');
  }
  if(cfg.type==='roc'||cfg.type==='precision-recall') {
    const positives=xs.filter(x=>x===1).length, negatives=xs.length-positives;
    if(!positives || !negatives || xs.some(x=>x!==0 && x!==1)) return error('Use binary labels (0 and 1) and a prediction score.');
    rows.sort((a,b)=>b[1]!-a[1]!);
    const roc=cfg.type==='roc';
    const points=[[0,roc?0:1]];
    let tp=0,fp=0;
    rows.forEach((row,i)=>{
      if(row[0]===1) tp++; else fp++;
      if(row[1]!==rows[i+1]?.[1]) points.push(roc?[fp/negatives,tp/positives]:[tp/positives,tp/(tp+fp)]);
    });
    return draw(points,'line',roc?'False positive rate':'Recall',roc?'True positive rate':'Precision',[0,1]);
  }
  const mx=mean(xs),my=mean(rows.map(r=>r[1]!));
  const variance=xs.reduce((s,x)=>s+(x-mx)**2,0);
  if(!variance) return error('Regression requires distinct x values.');
  const slope=rows.reduce((s,r)=>s+(r[0]!-mx)*(r[1]!-my),0)/variance;
  const fitted=(x:number)=>my+slope*(x-mx);
  if(cfg.type==='residual') return draw(rows.map(r=>[fitted(r[0]!),r[1]!-fitted(r[0]!)]),'scatter','Fitted','Residual');
  const total=rows.reduce((s,r)=>s+(r[1]!-my)**2,0);
  const residual=rows.reduce((s,r)=>s+(r[1]!-fitted(r[0]!))**2,0);
  const summary='n = '+rows.length+'   slope = '+label(slope)+'   R² = '+(total?label(1-residual/total):'undefined');
  return draw([Math.min(...xs),Math.max(...xs)].map(x=>[x,fitted(x)]),'line','x','y')
    .replace('</title>', '</title><text x="600" y="31" text-anchor="end" font-size="11">'+summary+'</text>');
}
