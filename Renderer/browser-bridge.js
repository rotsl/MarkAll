// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { convert, formatReport } from './src/converter.ts';
import { citations } from './src/csl.ts';
import binary from 'citeme-engine-wasm/pkg/citeme_engine_wasm_bg.wasm';
import apa from './styles/apa.csl';
import ieee from './styles/ieee.csl';
import mla from './styles/modern-language-association.csl';
import chicago from './styles/chicago-author-date.csl';
import nature from './styles/nature.csl';
import locale from './styles/en-US.csl';
import { instance } from '@viz-js/viz';
import { sanitiseSvg } from './src/security.ts';
import { unpack, prepare, calendar, bindEdits, showTables, exportFile } from './document-tools.js';
import { renderHtml } from './src/renderer.ts';
import { parse } from './src/parser.ts';
import { parseMarkwhen, toDateMs } from './src/timeline.ts';
import { parseGantt } from './src/gantt.ts';
import { schedule } from './src/schedule.ts';
import { parsePlotBlock, renderPlotSvg } from './src/plot.ts';
import { expressionNames, mathNames, notation } from './src/notation.ts';
import { evaluate } from './src/math.ts';

const root = document.getElementById('root');
let renderQueue = Promise.resolve();
let latest;
const pendingUpdates = new Set();
function flushUpdates() {
  for (const flush of pendingUpdates) flush();
}

function notify(kind, message, revision) {
  window.webkit?.messageHandlers?.markall?.postMessage({ kind, ...(message ? { message } : {}), ...(revision !== undefined ? { revision } : {}) });
}

function chart(events, label) {
  const valid = events.filter((event) => Number.isFinite(event.start) && Number.isFinite(event.end));
  if (!valid.length) throw new Error(`No valid ${label.toLowerCase()} dates.`);
  const min = Math.min(...valid.map((event) => event.start));
  const max = Math.max(...valid.map((event) => event.end), min + 86400000);
  const width = 760;
  const labelWidth = 180;
  const rowHeight = 32;
  const height = 40 + valid.length * rowHeight;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
  svg.classList.add('schedule-chart');

  function element(name, attributes, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
    if (text !== undefined) node.textContent = text;
    svg.append(node);
    return node;
  }
  const position = (date) => labelWidth + ((date - min) / (max - min)) * (width - labelWidth - 20);
  const formatDate = (date) => new Date(date).toISOString().slice(0, 10);
  element('text', { x: labelWidth, y: 20, class: 'chart-date' }, formatDate(min));
  element('text', { x: width - 20, y: 20, 'text-anchor': 'end', class: 'chart-date' }, formatDate(max));
  for (const [index, event] of valid.entries()) {
    const y = 35 + index * rowHeight;
    element('text', { x: labelWidth - 12, y: y + 15, 'text-anchor': 'end', class: 'chart-label' }, event.title);
    let bar;
    if (event.start === event.end) {
      bar=element('circle', { cx: position(event.start), cy: y + 10, r: 5, fill: event.color });
    } else {
      bar=element('rect', { x: position(event.start), y: y + 3, width: Math.max(4, position(event.end) - position(event.start)), height: 14, rx: 5, fill: event.color });
    }
    bar.setAttribute('aria-label',event.title+' '+formatDate(event.start)+' to '+formatDate(event.end));
    if (!event.move) continue;
    bar.setAttribute('tabindex','0');
    bar.setAttribute('role','button');
    bar.style.cursor='grab';
    bar.style.touchAction='none';
    bar.onkeydown=e=>{
      if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      event.move(e.key==='ArrowRight'?1:-1,e.shiftKey);
    };
    bar.onpointerdown=e=>{
      bar.setPointerCapture(e.pointerId);
      const scale=width/svg.getBoundingClientRect().width;
      const dx=x=>(x-e.clientX)*scale;
      bar.onpointermove=p=>bar.setAttribute('transform','translate('+dx(p.clientX)+' 0)');
      bar.onpointerup=p=>{
        const diff=Math.round(dx(p.clientX)*(max-min)/((width-labelWidth-20)*86400000));
        bar.removeAttribute('transform');
        bar.onpointermove=bar.onpointerup=null;
        if(diff) event.move(diff,e.shiftKey);
      };
    };
  }
  return svg;
}

function editDate(section, event, task=false) {
  if (!section.dataset.line) return;
  return (days,resize)=>{
    if(!current || !section.isConnected) return;
    const {source,payload}=current;
    const standalone=payload.format==='mw';
    const lines=(standalone?payload.source:source).split(/(\r\n|\n|\r)/);
    const index=(standalone?event.line-1:Number(section.dataset.line)+event.line-1)*2;
    const original=lines[index];
    if (!original) return;
    const shifted=ms=>new Date(ms+days*86400000).toISOString().slice(0,10);
    if(task) {
      if(resize) lines[index]=original.replace(/\(\d+d\)/,'('+Math.max(0,event.durationDays+days)+'d)');
      else lines[index]=original.replace(/\s+start\s+\d{4}-\d\d-\d\d\s*$/,'')+' start '+shifted(event.start);
    } else {
      if(!/^\d{4}-\d\d-\d\d$/.test(event.start) || (event.end&&!/^\d{4}-\d\d-\d\d$/.test(event.end))) return;
      const start=resize?event.start:shifted(toDateMs(event.start));
      const end=event.end?shifted(toDateMs(event.end)):resize?shifted(toDateMs(event.start)):null;
      if(end && end<start) return;
      lines[index]=original.replace(/\d{4}-\d\d-\d\d(?:\s*\/\s*\d{4}-\d\d-\d\d)?/,start+(end?' / '+end:''));
    }
    notify('edit',lines.join(''),payload.revision);
  };
}

function renderTimeline(section) {
  const result = parseMarkwhen(section.textContent ?? '');
  const events = result.events.map((event) => ({
    title: event.title,
    move: editDate(section,event),
    start: toDateMs(event.start),
    end: toDateMs(event.end ?? event.start),
    color: event.color ?? '#4b8ac6',
  }));
  section.replaceChildren(chart(events, 'Timeline'));
  if (result.diagnostics.length) {
    const warning = document.createElement('p');
    warning.className = 'render-warning';
    warning.textContent = result.diagnostics.map((item) => item.message).join(' ');
    section.append(warning);
  }
}

function renderGantt(section) {
  const {tasks,calendar} = parseGantt(section.textContent, section.dataset.attrs);
  const result = schedule(tasks, calendar);
  if (result.cycles.length) throw new Error(`Circular dependency: ${result.cycles[0].join(' → ')}`);
  if (result.diagnostics.length) throw new Error(result.diagnostics.map((item) => item.message).join(' '));
  const events = tasks.map((task) => ({
    title: task.title,
    move: editDate(section,{...task,start:toDateMs(result.start.get(task.id))},true),
    start: toDateMs(result.start.get(task.id) ?? ''),
    end: toDateMs(result.finish.get(task.id) ?? ''),
    color: result.criticalPath.includes(task.id) ? '#d36b75' : '#638dd1',
  }));
  section.replaceChildren(chart(events, 'Gantt chart'));
  const legend = document.createElement('p');
  legend.className = 'chart-legend';
  legend.textContent = `Critical path: ${result.criticalPath.join(' → ')} · ${result.duration} working days`;
  section.append(legend);
}

function renderCharts() {
  for (const section of root.querySelectorAll('section.gantt, section.markwhen, section.timeline')) {
    try {
      if (section.classList.contains('gantt')) renderGantt(section);
      else renderTimeline(section);
    } catch (error) {
      const message = document.createElement('p');
      message.className = 'render-warning';
      message.textContent = `Chart error: ${error.message}`;
      section.prepend(message);
      notify('error', message.textContent);
    }
  }
}

function renderInteractive(documentBlocks) {
  const sliders = root.querySelectorAll('section.slider').values();
  const computed = root.querySelectorAll('section.computed').values();
  const plots = new Map([...root.querySelectorAll('section.plot[data-line]')]
    .map(node => [Number(node.dataset.line), node]));
  let page = [];
  const sliderNames=new Set();
  for (const block of documentBlocks) {
    if (block.kind === 'htmlBlock' && /^<!--\s*pagebreak\s*-->$/i.test(block.raw.trim())) {
      bindPage(page);
      page = [];
      sliderNames.clear();
      continue;
    }
    if (block.kind !== 'fencedExtension') continue;
    if (block.name === 'slider') {
      const names=expressionNames(block.body).split(/\r?\n/)
        .map(line=>/^\s*([A-Za-z_]\w*)\s*:/.exec(line)?.[1]).filter(Boolean);
      if (names.some(name=>sliderNames.has(name))) {
        bindPage(page);
        page=[];
        sliderNames.clear();
      }
      names.forEach(name=>sliderNames.add(name));
    }
    const section = block.name === 'slider' ? sliders.next().value
      : block.name === 'computed' ? computed.next().value
      : block.name === 'plot' ? plots.get(block.range.startLine) : undefined;
    if (section) page.push({ ...block, section });
  }
  bindPage(page);
}

function bindPage(blocks) {
  const sliders = blocks.filter(b => b.name === 'slider').map(b => b.section);
  const computed = blocks.filter(b => b.name === 'computed').map(b => b.section);
  if (!sliders.length && !computed.length) return;
  const plots = [];
  for (const block of blocks.filter(b => b.name === 'plot')) {
    const cfg = parsePlotBlock(block.body);
    if (!['function', 'parametric', 'polar'].includes(cfg.type)) continue;
    const expressions = cfg.type === 'parametric' ? [cfg.parametricX, cfg.parametricY] : [cfg.function];
    const names = new Set(expressions.join(' ').match(/[A-Za-z_]\w*/g));
    if (cfg.type !== 'function') names.delete('x');
    if (cfg.type !== 'function') names.delete('t');
    plots.push({ cfg, names, section: block.section, viewport: {} });
  }

  const inputs = new Map();
  const diagnostics = [];

  for (const [index, block] of blocks.filter((item) => item.name === 'slider').entries()) {
    const section = sliders[index];
    section.replaceChildren();
    for (const line of block.body.split(/\r?\n/)) {
      if (!line.trim()) continue;
      const match = /^\s*([A-Za-z_]\w*)\s*:\s*(-?(?:\d+(?:\.\d*)?|\.\d+))\s*\.\.\s*(-?(?:\d+(?:\.\d*)?|\.\d+))\s+step\s+((?:\d+(?:\.\d*)?|\.\d+))\s*$/.exec(expressionNames(line));
      if (!match || Number(match[2]) >= Number(match[3]) || Number(match[4]) <= 0 || inputs.has(match[1])) {
        diagnostics.push(`Invalid or duplicate slider: ${line.trim()}`);
        continue;
      }
      const label = document.createElement('label');
      label.className = 'variable-slider';
      const caption = document.createElement('span');
      const input = document.createElement('input');
      const output = document.createElement('output');
      caption.innerHTML = notation(match[1]);
      input.type = 'range';
      input.min = match[2];
      input.max = match[3];
      input.step = match[4];
      input.value = match[2];
      input.setAttribute('aria-label', match[1]);
      label.append(caption, input, output);
      section.append(label);
      inputs.set(match[1], { input, output });
    }
  }
  // Only explicit sliders are page inputs. Each computed fence owns its
  // equations, with following plots reading the nearest preceding fence.
  const scopes = [];
  let currentScope;
  for (const block of blocks) {
    if (block.name === 'plot') {
      const plot=plots.find(p => p.section===block.section);
      if (plot) plot.scope=currentScope;
    }
    if (block.name !== 'computed') continue;
    const definitions=new Map();
    const rows=[];
    currentScope={definitions,rows};
    scopes.push(currentScope);
    block.section.replaceChildren();
    for (const raw of block.body.split(/\r?\n/)) {
      const line=raw.trim();
      if (!line) continue;
      const row=document.createElement('div');
      block.section.append(row);
      const match=/^([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(expressionNames(line));
      if (match && !definitions.has(match[1])) {
        definitions.set(match[1],match[2]);
        rows.push({row,line,name:match[1]});
      } else {
        rows.push({row,line});
      }
    }
  }
  function symbolic(row,line) {
    if (row.hasAttribute('aria-label')) return;
    row.setAttribute('aria-label',line);
    const tex=mathNames(line).replace(/(?<!\\)\b(exp|cos|sin|log|sqrt)\b/g,'\\$1')
      .replace(/\*/g,'\\cdot ').replace(/([A-Za-z])(\d+)/g,'$1_{$2}');
    try { row.replaceChildren(window.MathJax.tex2svg(tex,{display:true})); }
    catch { row.textContent=line; }
  }
  function update() {
    for (const section of sliders) section.querySelectorAll('.render-warning').forEach(node => node.remove());
    const parameters=new Map();
    for (const [name, { input, output }] of inputs) {
      parameters.set(name, Number(input.value));
      output.textContent = input.value;
    }
    for (const scope of scopes) {
      const variables=new Map(parameters);
      scope.variables=variables;
      const pending=new Map(scope.definitions);
      for (const name of pending.keys()) variables.delete(name);
      while (pending.size) {
        const before=pending.size;
        for (const [name,expression] of pending) {
          const result=evaluate(expression,{variables});
          if (!result.errors.length) {
            variables.set(name,result.value);
            pending.delete(name);
          }
        }
        if (pending.size===before) break;
      }
      for (const {row,line,name} of scope.rows) {
        if (!name || !variables.has(name)) {
          symbolic(row,line);
          continue;
        }
        row.removeAttribute('aria-label');
        // Only the validated identifier is markup. Values can contain user text.
        row.innerHTML=notation(name);
        row.append(' = '+variables.get(name));
      }
    }
    for (const error of diagnostics) {
      const warning=document.createElement('p');
      warning.className='render-warning';
      warning.textContent=error;
      sliders[0]?.append(warning);
    }
    for (const plot of plots) {
      const { cfg, names, section, viewport, scope }=plot;
      const variables=scope?.variables ?? parameters;
      if (plot.previous && ![...names].some(name => !Object.is(variables.get(name),plot.previous.get(name)))) continue;
      plot.previous=variables;
      if(inputs.has('x')) viewport.probe=variables.get('x');
      const svg = sanitiseSvg(renderPlotSvg(cfg, variables, viewport));
      const node = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
      if (node.localName === 'svg') section.replaceChildren(document.importNode(node, true));
    }
  }
  function flush() {
    if (pendingUpdates.delete(flush) && sliders[0]?.isConnected) update();
  }
  for (const { input, output } of inputs.values()) {
    input.addEventListener('input', () => {
      output.textContent = input.value;
      if (pendingUpdates.has(flush)) return;
      pendingUpdates.add(flush);
      requestAnimationFrame(flush);
    });
    input.addEventListener('change', flush);
  }
  update();
}

function styleFigures(options) {
  const apply=(element,key)=>{
    const font=options[key+'_font'] ?? options.figure_font;
    const size=Number(options[key+'_size'] ?? options.figure_size);
    const color=options[key+'_color'] ?? options.figure_color;
    if(typeof font==='string' && /^[\w ,.-]{1,80}$/.test(font)) element.style.setProperty('font-family',font,'important');
    if(size>=8 && size<=96) element.style.setProperty('font-size',size+'px','important');
    if(typeof color==='string' && /^#[a-f\d]{3}(?:[a-f\d]{3})?$/i.test(color)) {
      element.style.setProperty(element.localName==='text'?'fill':'color',color,'important');
    }
  };
  for(const kind of ['graphviz','mermaid','raw-html']) {
    for(const el of root.querySelectorAll('.'+kind)) {
      const key=kind==='raw-html'?'html':kind;
      apply(el,key);
      for(const label of el.querySelectorAll('text')) apply(label,key);
      const width=Number(options[key+'_width']);
      if(width>0 && width<=5000) (el.querySelector('svg')??el).style.width=width+'px';
    }
  }
  let number=0;
  for(const caption of root.querySelectorAll('.figure .caption,figcaption')) {
    apply(caption,'caption');
    number++;
    if(options.figure_numbering===false) continue;
    const prefix=document.createElement('span');
    const supplied=/^Figure\s+\d+[:.]\s*/i.exec(caption.textContent);
    if (supplied && caption.firstChild?.nodeType===3) caption.firstChild.textContent=caption.firstChild.textContent.slice(supplied[0].length);
    prefix.className='figure-number';
    prefix.textContent='Figure '+number+': ';
    apply(prefix,'number');
    caption.prepend(prefix);
  }
}

let current;
root.addEventListener('click',event=>{
  const request=event.target.closest('button.media-permission');
  if (request && current && event.isTrusted) {
    notify('link','markall-media:'+request.dataset.reference,current.payload.revision);
    return;
  }
  const link=event.target.closest('a');
  if (!link || !current || !event.isTrusted) return;
  const href=link.getAttribute('href') ?? '';
  if(href.startsWith('#') && !link.classList.contains('wikilink')) {
    event.preventDefault();
    document.getElementById(href.slice(1))?.scrollIntoView();
    return;
  }
  const target=(link.classList.contains('wikilink')?href.slice(1):href).split('#')[0];
  if(target && !/^(?:https?|javascript|data):/i.test(target)) {
    event.preventDefault();
    notify('link',target,current.payload.revision);
  }
});
async function render(payload) {
  pendingUpdates.clear();
  current = undefined;
  const {theme, revision, mode} = payload;
  const doc = prepare(payload);
  const {source,assets} = doc;
  if (!root || !window.MathJax?.typesetPromise || !window.mermaid?.run) {
    throw new Error('The offline preview resources did not load.');
  }
  window.MathJax.typesetClear([root]);
  document.body.dataset.theme = ['graphite', 'graphite-dark', 'high-contrast', 'sepia'].includes(theme) ? theme : 'graphite';
  const frontmatter = parse(source).blocks.find((block) => block.kind === 'frontmatter');
  const hasMacros = frontmatter && typeof frontmatter.data.macros === 'object' && frontmatter.data.macros !== null;
  let formatted, styleError;
  try { formatted=await citations(parse(source),doc.bibliography,binary,{apa,ieee,mla,chicago,nature,locale},doc.custom); }
  catch(error) {styleError=String(error);}
  const page = new DOMParser().parseFromString(renderHtml(source, { assets, citations:formatted, bibliography:doc.bibliography, mathSource: !hasMacros }), 'text/html');
  document.body.style.fontSize=(Number(payload.size)||14)*16/14+'px';
  document.body.classList.toggle('reduced',!!payload.motion);
  document.title=page.title;
  root.replaceChildren(...page.body.childNodes);
  if(styleError) {
    const warning=document.createElement('p');
    warning.className='render-warning'; warning.textContent=styleError;
    root.prepend(warning);
  }
  bindEdits(root,doc,notify);
  showTables(root,doc,notify);
  for (const section of root.querySelectorAll('section.calendar')) {
    section.replaceWith(calendar(parseMarkwhen(section.textContent).events));
  }
  if (mode==='calendar') root.replaceChildren(calendar(doc.events,doc,notify));
  root.style.columnCount='';
  if (mode==='publication') {
    const columns=Number(frontmatter?.data.columns);
    if (Number.isInteger(columns) && columns>=2 && columns<=4) root.style.columnCount=String(columns);
    const levels=Array(6).fill(0);
    for(const heading of root.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
      const i=Number(heading.tagName.slice(1))-1;
      levels[i]++; levels.fill(0,i+1);
      if (!/^(?:\d+(?:\.\d+)*\.?\s|Part\s|Chapter\s)/i.test(heading.textContent)) {
        heading.prepend(levels.slice(0,i+1).join('.')+' ');
      }
    }
  }
  renderCharts();
  if (mode!=='calendar') renderInteractive(doc.blocks);
  const diagrams = [...root.querySelectorAll('pre.mermaid')];
  if (diagrams.length) {
    window.mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', flowchart: { htmlLabels: false } });
    await window.mermaid.run({ nodes: diagrams });
  }
  for (const block of root.querySelectorAll('pre.graphviz')) {
    try {
      const viz=await instance();
      const xml=sanitiseSvg(viz.renderString(block.textContent,{format:'svg'}));
      const svg=new DOMParser().parseFromString(xml,'image/svg+xml').documentElement;
      if(svg.localName!=='svg') throw Error('Invalid Graphviz output');
      for(const el of svg.querySelectorAll('a,script,image,foreignObject')) el.replaceWith(...el.childNodes);
      block.replaceChildren(document.importNode(svg,true));
    } catch(error) {block.textContent='Graphviz: '+String(error);}
  }
  styleFigures(frontmatter?.data ?? {});
  window.MathJax.texReset();
  await window.MathJax.typesetPromise([root]);
  const filters={timeline:'.timeline,.markwhen',gantt:'.gantt,.markwhen',data:'table',plot:'.plot,.slider,.computed'};
  if(filters[mode]) {
    for (const child of root.children) child.hidden=!child.matches(filters[mode]);
    if (!root.querySelector(filters[mode])) {
      const message=document.createElement('p');
      message.textContent='No matching content in this document.';
      root.append(message);
    }
  }
  await Promise.all([...root.querySelectorAll('img')].map(async img=>{
    try { await img.decode(); } catch { img.replaceWith(document.createTextNode('Cannot display image: '+img.alt)); }
  }));
  await document.fonts.ready;
  current=doc;
  notify('rendered', undefined, revision);
}

// Measure text lines and figures in the same layout that WebKit captures.
function printLayout(ratio) {
  flushUpdates();
  const width = 720;
  const height = Math.floor(width * ratio);
  document.body.style.setProperty('--sheet-height', height+'px');
  document.body.classList.add('printing');
  const spans = [];
  const record = rect => {
    const top = Math.floor(rect.top + scrollY);
    const bottom = Math.ceil(rect.bottom + scrollY);
    if (bottom > top && bottom-top < height) spans.push([top,bottom]);
  };
  for (const node of root.querySelectorAll('svg,img,figure,.figure,tr,.math-display,h1,h2,h3,pre,section.plot')) {
    record(node.getBoundingClientRect());
  }
  // Keep headings with at least the first line or figure that follows.
  for (const heading of root.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
    const next = heading.nextElementSibling;
    if (!next || next.hidden) continue;
    const following = next.getBoundingClientRect();
    record({top:heading.getBoundingClientRect().top, bottom:Math.min(following.bottom,following.top+24)});
  }
  const walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    const text = walker.currentNode;
    if (!text.data.trim() || text.parentElement.closest('svg,style,script')) continue;
    range.selectNodeContents(text);
    for (const rect of range.getClientRects()) record(rect);
  }
  const end = Math.max(1,Math.ceil(root.getBoundingClientRect().bottom+scrollY));
  const cuts = [0];
  spans.sort((a,b)=>b[0]-a[0]);
  while (cuts.at(-1)+height < end) {
    const limit = cuts.at(-1)+height;
    let cut = limit;
    for (const [top,bottom] of spans) {
      if (top < cut && bottom > cut && top > cuts.at(-1)) cut = top;
    }
    cuts.push(cut);
  }
  return [width,...cuts,end];
}

window.markall = {
  printLayout,
  finishPrint() { document.body.classList.remove('printing'); },
  eventList: () => current?.events.map(e=>[e.start,e.end,e.title].filter(Boolean).join(' · ')) ?? [],
  unpack,
  setTheme(theme) { document.body.dataset.theme = theme; },
  exportFile(format,workspace,dpi,mode) {
    flushUpdates();
    return exportFile(root,current,format,workspace,dpi,mode);
  },
  report: (format,mode) => {
    const target=({typ:'typst',tex:'latex',md:'md',mw:'mw',ma:'ma'})[format];
    if (!current || !target) return '';
    const input=current.payload.format==='markdown'?'md':current.payload.format;
    if (input===target && mode==='preserve') return 'Source preserved.';
    const result=target==='ma' && ['md','mw'].includes(input)
      ? convert(current.payload.source,input,target)
      : convert(current.source,'ma',target,mode);
    return formatReport(result.report) || 'Source preserved.';
  },
  renderJSON(payload) {
    if (!payload || typeof payload.source !== 'string') throw new TypeError('Expected a string source.');
    latest = payload;
    renderQueue = renderQueue.then(() => latest === payload ? render(payload) : undefined).catch((error) => {
      console.error('[renderer]', error);
      const message = document.createElement('p');
      message.className = 'render-warning';
      message.textContent = `Preview error: ${error.message}`;
      root.prepend(message);
      notify('error', message.textContent);
    });
  },
};

notify('ready');
