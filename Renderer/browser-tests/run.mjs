// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

/**
 * Browser integration tests for the MarkAll renderer.
 *
 * These tests load the renderer's HTML output in a real Chromium browser
 * via Playwright and verify that rendering works end-to-end: markdown,
 * math, plots, tables, timelines, sanitisation, and responsive layout.
 *
 * This is a Chromium-based harness. It does NOT test the native WKWebView
 * integration; passing these tests must not be described as passing native
 * WKWebView tests.
 *
 * Run with: node Renderer/browser-tests/run.mjs
 */

import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { renderHtml, sanitiseHtml } from '../dist/index.js';

const results = { pass: 0, fail: 0, failures: [] };

function assert(cond, msg) {
  if (cond) {
    results.pass += 1;
  } else {
    results.fail += 1;
    results.failures.push(msg);
    console.error('FAIL:', msg);
  }
}

async function withPage(browser, html, fn) {
  const page = await browser.newPage();
  // Intercept network requests to confirm the renderer makes no outbound
  // calls (offline-first verification).
  const networkRequests = [];
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith('data:') && !url.startsWith('about:')) {
      networkRequests.push(url);
    }
  });
  await page.setContent(html, { waitUntil: 'load' });
  try {
    await fn(page, networkRequests);
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true });

  // --- Markdown rendering ---
  await withPage(browser, renderHtml('# Hello\n\nA paragraph with **bold** and *italic*.'), async (page) => {
    const h1 = await page.locator('h1').first().textContent();
    assert((h1 ?? '').trim() === 'Hello', 'heading renders');
    const strong = await page.locator('strong').first().textContent();
    assert((strong ?? '').trim() === 'bold', 'bold renders');
    const em = await page.locator('em').first().textContent();
    assert((em ?? '').trim() === 'italic', 'italic renders');
  });

  // --- Table rendering ---
  await withPage(browser, renderHtml('| A | B |\n|:--|:--|\n| 1 | 2 |\n'), async (page) => {
    const cells = await page.locator('td').allTextContents();
    assert(cells.length === 2 && cells[0] === '1' && cells[1] === '2', 'table cells render');
    const ths = await page.locator('th').allTextContents();
    assert(ths.length === 2 && ths[0] === 'A' && ths[1] === 'B', 'table headers render');
  });

  // --- Task list rendering ---
  await withPage(browser, renderHtml('- [x] Done\n- [ ] Todo\n'), async (page) => {
    const checkboxes = await page.locator('input[type="checkbox"]').count();
    assert(checkboxes === 2, 'task list checkboxes render');
    const checked = await page.locator('input[type="checkbox"]:checked').count();
    assert(checked === 1, 'completed task is checked');
  });

  // --- Math block rendering ---
  await withPage(browser, renderHtml('Inline $x_1^2$.\n\n$$\n\\frac{1}{2} + \\sqrt{x}\n$$\n'), async (page) => {
    const inlineSuperscript = await page.locator('.math-inline math msubsup').count();
    const displayFraction = await page.locator('.math-display math mfrac').count();
    const displayRoot = await page.locator('.math-display math msqrt').count();
    const fractionHeight = await page.locator('.math-display math mfrac').evaluate((el) => el.getBoundingClientRect().height);
    assert(inlineSuperscript === 1, 'inline subscripts and superscripts render as MathML');
    assert(displayFraction === 1, 'display fractions render as MathML');
    assert(displayRoot === 1, 'display roots render as MathML');
    assert(fractionHeight > 0, 'display fraction has visible browser layout');
  });

  // --- Plot SVG rendering ---
  await withPage(browser, renderHtml('```plot\nfunction: x\ndomain: [0, 4]\nxlabel: x\nylabel: y\n```\n'), async (page) => {
    const svgCount = await page.locator('svg').count();
    assert(svgCount >= 1, 'plot SVG renders');
    const pathCount = await page.locator('svg path').count();
    assert(pathCount >= 1, 'plot path renders');
  });

  // --- Timeline block rendering ---
  await withPage(browser, renderHtml('```markwhen\n2026-01-01: A\n2026-02-01: B\n```\n'), async (page) => {
    const section = await page.locator('section.markwhen').first().textContent();
    assert((section ?? '').includes('2026-01-01: A'), 'timeline section renders');
  });

  // --- Wikilink rendering ---
  await withPage(browser, renderHtml('See [[Note]] for details.\n'), async (page) => {
    const link = await page.locator('a.wikilink').first().getAttribute('href');
    assert(link === '#Note', 'wikilink renders with href');
  });

  // --- Security: script tags stripped ---
  const malicious = renderHtml('<div>safe</div>\n\n<script>alert(1)</script>\n');
  await withPage(browser, malicious, async (page) => {
    const scriptCount = await page.locator('script').count();
    assert(scriptCount === 0, 'script tags stripped from rendered output');
    const div = await page.locator('div').first().textContent();
    assert((div ?? '').trim() === 'safe', 'safe content kept');
  });

  // --- Security: javascript: URLs stripped ---
  await withPage(browser, renderHtml('<a href="javascript:alert(1)">x</a>\n'), async (page) => {
    const links = await page.locator('a').count();
    const hrefs = await page.locator('a').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
    assert(hrefs.every((h) => h !== 'javascript:alert(1)'), 'javascript: URL stripped');
  });

  // --- CSP header present ---
  await withPage(browser, renderHtml('# H\n'), async (page) => {
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').first().getAttribute('content');
    assert((csp ?? '').includes("default-src 'none'"), 'CSP meta tag present and strict');
  });

  // --- Offline: no outbound network requests ---
  await withPage(browser, renderHtml('# H\n\nText with [[link]].\n'), async (_page, networkRequests) => {
    assert(networkRequests.length === 0, `renderer made no outbound requests (got ${networkRequests.length})`);
  });

  // --- Responsive layout at iPhone portrait width ---
  await withPage(browser, renderHtml('# Title\n\nLong paragraph '.repeat(50) + '\n'), async (page) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    assert(bodyWidth <= 375, `no horizontal overflow at 375px (scrollWidth=${bodyWidth})`);
  });

  // --- Responsive layout at iPad landscape width ---
  await withPage(browser, renderHtml('# Title\n\n| A | B | C | D |\n|---|---|---|---|\n| 1 | 2 | 3 | 4 |\n'), async (page) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    assert(bodyWidth <= 1024, `no horizontal overflow at 1024px (scrollWidth=${bodyWidth})`);
  });

  // --- WebView bundle, bridge, and CSP ---
  const bridgePage = await browser.newPage();
  await bridgePage.goto(new URL('../renderer.html', import.meta.url).href);
  await bridgePage.waitForFunction(() => typeof window.markall?.renderJSON === 'function');
  const bridgeSource = '# WebView bridge\n\n**JSON source**\n\n```text\n`); window.__bridgeInjected = true; //\n```\n';
  const payload = JSON.stringify({ source: bridgeSource });
  await bridgePage.evaluate(`window.markall.renderJSON(${payload});`);
  assert((await bridgePage.locator('#root h1').textContent()) === 'WebView bridge', 'bundled WebView renderer loads under CSP');
  assert((await bridgePage.locator('#root strong').textContent()) === 'JSON source', 'JSON bridge renders document source');
  assert(!(await bridgePage.evaluate(() => window.__bridgeInjected)), 'JSON bridge does not execute source as JavaScript');
  const previewRequests = [];
  bridgePage.on('request', (request) => {
    if (!request.url().startsWith('file:') && !request.url().startsWith('data:')) previewRequests.push(request.url());
  });
  const previewSource = [
    '# Offline preview', '',
    '$$\n\\int_0^1 \\sin(x)\\,dx = \\frac{1}{2} + x_1^2\n$$', '',
    '```math\n\\sqrt{x}\n```', '',
    '```mermaid\ngraph LR\nA-->B\n```', '',
    '```markwhen\n2026-01-01: Begin\n2026-02-01: End\n```', '',
    '```gantt {calendar: Mon-Fri, holidays: [2026-01-01]}\nA: Design (5d)\nB: Build (3d) after A\n```',
  ].join('\n');
  await bridgePage.evaluate((source) => window.markall.renderJSON({ source }), previewSource);
  await bridgePage.locator('mjx-container svg').first().waitFor();
  assert(await bridgePage.locator('mjx-container svg').count() === 2, 'WebView typesets display and fenced math to SVG');
  assert(await bridgePage.locator('pre.mermaid svg').count() === 1, 'WebView renders Mermaid offline');
  assert(await bridgePage.locator('section.markwhen svg.schedule-chart').count() === 1, 'WebView renders a timeline');
  assert(await bridgePage.locator('section.gantt svg.schedule-chart').count() === 1, 'WebView renders a Gantt chart');
  assert((await bridgePage.locator('section.gantt').getAttribute('data-attrs')).includes('holidays'), 'WebView preserves Gantt calendar attributes');
  assert(previewRequests.length === 0, 'WebView preview makes no network requests');
  const macroSource = ['---', 'macros:', '  \\myset: \\mathbb{R}', '---', '', 'A set: $\\myset^n$.'].join('\n');
  await bridgePage.evaluate((source) => window.markall.renderJSON({ source }), macroSource);
  await bridgePage.locator('math mi[mathvariant="double-struck"]').waitFor();
  assert(await bridgePage.locator('math mi[mathvariant="double-struck"]').count() === 1, 'WebView preserves custom macros');
  const labelledMath = '$$\nx = 1\\tag{1}\\label{eq:test}\n$$\n\nSee \\ref{eq:test}.';
  await bridgePage.evaluate(() => {
    window.webkit = { messageHandlers: { markall: { postMessage(message) {
      if (message.kind === 'edit') window.__edited = message.message;
      if (message.kind === 'rendered') window.__renderedRevision = message.revision;
    } } } };
  });
  await bridgePage.evaluate((source) => window.markall.renderJSON({ source, revision: 101 }), labelledMath);
  await bridgePage.waitForFunction(() => window.__renderedRevision === 101);
  await bridgePage.evaluate((source) => window.markall.renderJSON({ source, revision: 102 }), labelledMath + '\n\nEdited.');
  await bridgePage.waitForFunction(() => window.__renderedRevision === 102);
  assert(!(await bridgePage.locator('#root').textContent()).includes('multiply defined'), 'equation labels reset on each edit');
  const interactive = '```computed\nN0 = 1000\nlambda = 0.05\nN = N0 * exp(-lambda * t)\n```\n\n```slider\nt: 0..10 step 0.1\n```\n\n```plot\nfunction: sin(N * x)\ndomain: [0, 1]\n```';
  await bridgePage.evaluate((source) => window.markall.renderJSON({ source }), interactive);
  const slider = bridgePage.locator('input[type=range]');
  await slider.waitFor();
  assert((await bridgePage.locator('section.computed').textContent()).includes('N = 1000'), 'computed value uses initial slider value');
  const initialPath = await bridgePage.locator('section.plot svg path').getAttribute('d');
  await slider.evaluate((element) => { element.value = '10'; element.dispatchEvent(new Event('input', { bubbles: true })); });
  await bridgePage.waitForFunction(() => document.querySelector('section.computed').textContent.includes('606.530'));
  assert((await bridgePage.locator('section.computed').textContent()).includes('N = 606.530'), 'slider recomputes dependent variables');
  assert((await bridgePage.locator('section.plot svg path').getAttribute('d')) !== initialPath, 'slider redraws dependent plots');
  await bridgePage.evaluate(() => {
    window.markall.renderJSON({ source: '$x^2$' });
    window.markall.renderJSON({ source: '# Latest edit' });
  });
  await bridgePage.locator('#root h1').waitFor();
  assert((await bridgePage.locator('#root h1').textContent()) === 'Latest edit', 'rapid edits preserve the latest preview');
  await bridgePage.evaluate(() => window.markall.renderJSON({ source: '# Sepia theme', theme: 'sepia' }));
  await bridgePage.getByText('Sepia theme').waitFor();
  assert(await bridgePage.locator('body').getAttribute('data-theme') === 'sepia', 'preview applies selected theme');
  const quoted='‘/Documents/Diagram A.svg’';
  const diagram=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"/>').toString('base64');
  await bridgePage.evaluate(payload=>window.markall.renderJSON(payload),{
    source:"![Figure]("+quoted+")\n\n![Grant](/Downloads/chart.png)",files:{[quoted]:diagram},revision:102
  });
  await bridgePage.waitForFunction(()=>window.__renderedRevision===102);
  assert(await bridgePage.locator('img').count()===1,'quoted absolute asset');
  assert(await bridgePage.locator('.media-permission').getAttribute('data-reference')==='/Downloads/chart.png','choose external image');
  const source = [
    '# Δ 🎉', '', '![Sample](assets/a.svg){#fig:a width=50% caption="A sample"}',
    '', '![Missing](assets/missing.png)', '', '- [ ] Measure', '',
    '| A | B |', '| --- | --- |', '| **1** | 2 |', '',
    '~~~calendar','2026-05-01 / 2026-05-03: Field work','~~~',
  ].join('\r\n').replaceAll('~~~',String.fromCharCode(96).repeat(3));
  const files = {'assets/a.svg':Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"><circle r="5"/></svg>').toString('base64')};
  await bridgePage.evaluate(payload=>window.markall.renderJSON(payload),{source,files,revision:103});
  await bridgePage.waitForFunction(()=>window.__renderedRevision===103);
  assert(await bridgePage.locator('img').evaluate(img=>img.naturalWidth===20),'local SVG decoded');
  assert(await bridgePage.locator('.caption').textContent()==='Figure 1: A sample','image caption');
  assert((await bridgePage.locator('.render-warning').textContent()).includes('missing.png'),'missing path');
  assert(await bridgePage.locator('.calendar td div').count()===3,'calendar range inclusive');
  await bridgePage.locator('input[type=checkbox]').check();
  assert(await bridgePage.evaluate(()=>window.__edited)===source.replace('[ ]','[x]'),'checkbox preserves Unicode and CRLF');
  const cell=bridgePage.locator('table[data-line] td').last();
  await cell.dblclick();
  await cell.locator('input').fill('42');
  await cell.locator('input').press('Enter');
  assert(await bridgePage.evaluate(()=>window.__edited)===source.replace('| 2 |','| 42 |'),'cell edit preserves surrounding markup');
  const exportAs=format=>bridgePage.evaluate(f=>window.markall.exportFile(f,[]),format);
  const picture = await exportAs('svg');
  assert(picture.includes('data:image/svg+xml') && picture.includes('viewBox="0 0 20 10"'), 'embedded image exports with dimensions');
  assert((await exportAs('png')).startsWith('iVBOR'), 'embedded image exports as PNG');
  const html=await exportAs('html');
  assert(html.includes('data:image/svg+xml')&&!html.includes('<script'),'static HTML embeds figure without scripts');
  assert((await exportAs('ics')).includes('DTEND;VALUE=DATE:20260504'),'exclusive ICS end');
  const refused=await exportAs('mapack').then(()=>false,error=>error.message.includes('missing.png'));
  assert(refused,'incomplete package is refused');
  await bridgePage.evaluate(payload=>window.markall.renderJSON(payload),{source:source.replace('![Missing](assets/missing.png)',''),files,revision:104});
  await bridgePage.waitForFunction(()=>window.__renderedRevision===104);
  const packed=await exportAs('mapack');
  assert(packed.startsWith('UEs'),'portable ZIP export');
  const unpacked=await bridgePage.evaluate(data=>window.markall.unpack(data),packed);
  assert(unpacked.files['assets/a.svg']===files['assets/a.svg'] && unpacked.main==='doc.ma','package import verifies assets');
  assert((await exportAs('csv')).includes('A,B'),'CSV export');
  await bridgePage.evaluate(()=>window.markall.renderJSON({mode:'calendar',format:'mw',source:'2026-05-01: Begin\n',revision:105}));
  await bridgePage.waitForFunction(()=>window.__renderedRevision===105);
  await bridgePage.getByRole('button',{name:'Week',exact:true}).click();
  assert(await bridgePage.locator('tbody td').count()===7,'week layout');
  await bridgePage.getByRole('button',{name:'Day',exact:true}).click();
  assert(await bridgePage.locator('tbody td').count()===1,'day layout');
  const date=bridgePage.locator('tbody td').first();
  await date.dblclick();
  await date.locator('input').fill('Review');
  await date.locator('input').press('Enter');
  assert(await bridgePage.evaluate(()=>window.__edited)==='2026-05-01: Begin\n2026-05-01: Review\n','calendar writes standalone Markwhen');
  await bridgePage.evaluate(()=>window.markall.renderJSON({mode:'timeline',format:'mw',source:'2026-05-01: Begin\n',revision:106}));
  await bridgePage.waitForFunction(()=>window.__renderedRevision===106);
  await bridgePage.locator('.schedule-chart circle').press('ArrowRight');
  assert(await bridgePage.evaluate(()=>window.__edited)==='2026-05-02: Begin\n','keyboard date move writes standalone schedule');
  const dataSource='~~~csv\nid,value\n1,"a,b"\n~~~\n\n~~~json\n{"rows":[[1,2]]}\n~~~';
  await bridgePage.evaluate(source=>window.markall.renderJSON({source,mode:'data',revision:107}),dataSource);
  await bridgePage.waitForFunction(()=>window.__renderedRevision===107);
  for(const [index,old,value] of [[0,'a,b','red,blue'],[1,'1,2','1,3']]) {
    const target=bridgePage.locator('table').nth(index).locator('td').last();
    await target.dblclick();
    await target.locator('input').fill(index===0?value:'3');
    await target.locator('input').press('Enter');
    assert(await bridgePage.evaluate(()=>window.__edited)===dataSource.replace(old,value),'dataset cell '+index+' updates source');
  }
  const render=async(source,revision,files={})=>{
    await bridgePage.evaluate(payload=>window.markall.renderJSON(payload),{source,revision,files});
    await bridgePage.waitForFunction(n=>window.__renderedRevision===n,revision,{timeout:7000});
  };
  const example = name => readFileSync(new URL('../../Examples/'+name+'.ma', import.meta.url),'utf8');
  await render(example('11 HTML field report'),201);
  assert(await bridgePage.locator('article tbody tr').count()===3,'field report HTML table renders');
  await render(example('12 HTML software manual'),202);
  assert(await bridgePage.locator('article pre').count()===2,'HTML code sample and expected output render');
  for (const [index,name] of ['article','book-chapter','lab-report','project-proposal','scientific-poster','technical-report','thesis-chapter'].entries()) {
    await render(example('Template '+name),210+index);
    assert(await bridgePage.locator('.render-warning,merror').count()===0,'worked example renders cleanly: '+name);
  }
  await render(example('13 Interactive curves'),240);
  const moveSlider = async (name,value) => bridgePage.evaluate(async ([name,value])=>{
    const input=document.querySelector('input[aria-label="'+name+'"]');
    input.value=value;
    input.dispatchEvent(new Event('input'));
    await new Promise(requestAnimationFrame);
    return [...document.querySelectorAll('section.plot')].map(node=>node.querySelector('path').getAttribute('d'));
  },[name,value]);
  const initial=await moveSlider('t','0');
  const decay=await moveSlider('t','10');
  assert(decay[0]!==initial[0] && decay[1]===initial[1] && decay[2]===initial[2],'decay changes geometry on stable axes');
  await moveSlider('x','1');
  assert(await bridgePage.locator('circle.probe').count()===3,'x probes all curves within their domains');
  const shifted=await moveSlider('c_re','0.5');
  const rotated=await moveSlider('y','1.5');
  const offset=await moveSlider('c_im','0.75');
  assert(shifted[1]!==decay[1] && shifted[2]===decay[2] && rotated[2]!==shifted[2] && offset[2]!==rotated[2],'complex coefficients move real and imaginary curves');
  const scoped = '~~~slider\nk: 1..5 step 1\n~~~\n\n~~~computed\nm = k * 2\n~~~\n\n~~~plot\nfunction: sin(m*x)\n~~~\n\n~~~plot\nfunction: k*x + 1\ndomain: [0, 10]\n~~~\n\n~~~plot\nfunction: cos(x)\n~~~';
  await render(scoped + '\n\n<!-- pagebreak -->\n\n' + scoped,111);
  const changed = await bridgePage.evaluate(async () => {
    const graphs = [...document.querySelectorAll('section.plot > svg')];
    const first = document.querySelector('input[type=range]');
    first.value = '3';
    first.dispatchEvent(new Event('input'));
    await new Promise(requestAnimationFrame);
    return graphs.map(node => !node.isConnected);
  });
  assert((await bridgePage.locator('section.plot').nth(1).textContent()).includes('y 1 … 31'), 'changing slope updates visible bounds');
  assert(JSON.stringify(changed)==='[true,true,false,false,false,false]', 'only directly and indirectly dependent plots on this page redraw');
  assert((await bridgePage.locator('section.computed').allTextContents()).join('|')==='m = 6|m = 2','same variable names on separate pages remain independent');
  const exported = await bridgePage.evaluate(async () => {
    const input = document.querySelector('input[type=range]');
    for (let i=1;i<=5;i++) {
      input.value=String(i);
      input.dispatchEvent(new Event('input'));
    }
    window.markall.setTheme('graphite-dark');
    const svg = await window.markall.exportFile('svg',[]);
    const png = await window.markall.exportFile('png',[]);
    const layout = window.markall.printLayout(0.8);
    window.markall.finishPrint();
    return [input.isConnected && input.value==='5', document.querySelector('.computed').textContent,
      svg.includes('viewBox') && svg.includes('rgb(31, 33, 38)'), png.startsWith('iVBOR'),
      layout.length>3 && layout.slice(2).every((cut,i)=>cut>layout[i+1] && cut-layout[i+1]<=576),
      !document.body.classList.contains('printing')];
  });
  assert(exported[0] && exported[1]==='m = 10','theme and immediate export retain the latest slider value');
  assert(exported[2] && exported[3],'dark plot exports to standalone SVG and PNG');
  assert(exported[4] && exported[5],'print layout has ordered page boundaries and restores the theme');
  await render('~~~computed\nN0 = 1000\nlambda = 0.05\nN = N0 * exp(-lambda * t)\n~~~\n\n~~~computed\na = b + 1\nb = a + 1\n~~~',108);
  assert(await bridgePage.locator('.computed mjx-container svg').count()===3,'unknown and cyclic definitions typeset');
  assert(!/undefined variable|unavailable|circular variables/i.test(await bridgePage.locator('#root').textContent()),'symbolic expressions remain visible');
  await render('~~~computed\nlambda = 2\nz = lambda^2\n~~~\n\n~~~computed\n\\lambda = 3\nz = λ^2\n~~~\n\n~~~computed\n\\epsilon\nlambda\nlambda\nz = lambda + 1\n~~~',408);
  const scopedRows=await bridgePage.locator('section.computed').allTextContents();
  assert(scopedRows[0].includes('λ = 2') && scopedRows[0].includes('z = 4') && scopedRows[1].includes('λ = 3') && scopedRows[1].includes('z = 9'),'fences use independent Greek definitions');
  assert(await bridgePage.locator('.computed').last().locator('mjx-container svg').count()===4 && !await bridgePage.locator('.computed .render-warning').count(),'standalone Greek symbols and unbound expressions render independently');
  await render('~~~slider\n\\epsilon: 1..5 step 1\n~~~\n~~~computed\nv = epsilon * 2\n~~~\n~~~slider\nε: 3..5 step 1\n~~~\n~~~computed\nv = ε * 2\n~~~',410);
  assert((await bridgePage.locator('.computed').allTextContents()).join('|')==='v = 2|v = 6','repeated Greek sliders are independent');
  await render(example('17 Greek letters and powers'),409);
  const curves=await bridgePage.locator('section.plot svg path').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')));
  assert(curves.length===2 && curves[0]!==curves[1],'each decay plot uses its own preceding fence');
  assert(await bridgePage.locator('p sub').count()>=6 && await bridgePage.locator('p sup').count()>=4,'prose has scripts');
  assert(!await bridgePage.locator('.render-warning,merror,[data-mjx-error]').count(),'Greek example typesets without errors');
  await render('~~~graphviz\ndigraph G { Data -> Model }\n~~~',109);
  assert(await bridgePage.locator('pre.graphviz svg').count()===1,'Graphviz renders locally');
  const bib={'refs.bib':Buffer.from('@article{lee, author={Lee, Ana}, title={Trends}, year={2025}}').toString('base64')};
  await render('---\nbibliography: refs.bib\ncsl: apa\n---\n\nSee @lee.',110,bib);
  assert((await bridgePage.locator('#root').textContent()).includes('(Lee, 2025)'),'APA renders offline');
  await bridgePage.close();

  // --- Unicode rendering ---
  await withPage(browser, renderHtml('# Café 日本語 🎉\n\nUnicode body.\n'), async (page) => {
    const h1 = await page.locator('h1').first().textContent();
    assert((h1 ?? '').includes('Café 日本語 🎉'), 'unicode heading renders');
  });

  // --- Error state: malformed document does not crash the renderer ---
  await withPage(browser, renderHtml('```\nunclosed fence\n'), async (page) => {
    const body = await page.locator('body').textContent();
    assert((body ?? '').length > 0, 'malformed document still renders body');
  });

  await browser.close();

  console.log(`\nBrowser integration tests: ${results.pass} pass, ${results.fail} fail`);
  if (results.fail > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Browser test harness crashed:', err);
  process.exit(1);
});
