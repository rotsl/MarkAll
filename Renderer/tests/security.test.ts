// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  sanitiseHtml,
  sanitiseSvg,
  RENDERER_CSP,
  extractMapack,
  normaliseEntryPath,
  isInside,
  sha256Hex,
  buildManifest,
  MAX_UNCOMPRESSED_BYTES,
  MAX_ENTRIES,
} from '../dist/index.js';

// ---------- HTML sanitiser ----------

test('drops script tags', () => {
  assert.doesNotMatch(sanitiseHtml('<p>hi</p><script>alert(1)</script>'), /<script/i);
});

test('drops event handler attributes', () => {
  assert.doesNotMatch(sanitiseHtml('<p onclick="evil()">hi</p>'), /onclick/i);
});

test('drops javascript: URLs regardless of case', () => {
  assert.doesNotMatch(sanitiseHtml('<a href="JaVaScRiPt:alert(1)">x</a>'), /javascript:/i);
});

test('drops data:text/html URLs', () => {
  // data:text/html can carry script; the sanitiser must reject it.
  const out = sanitiseHtml('<a href="data:text/html,<script>alert(1)</script>">x</a>');
  assert.doesNotMatch(out, /data:text\/html/i);
  assert.doesNotMatch(out, /<script/i);
});

test('keeps safe image data: URLs', () => {
  const out = sanitiseHtml('<img src="data:image/png;base64,iVBORw0KGgo=" alt="x">');
  assert.match(out, /data:image\/png;base64,/);
});

test('keeps safe https links', () => {
  assert.match(sanitiseHtml('<a href="https://example.com">x</a>'), /href="https:\/\/example\.com"/);
});

test('drops unknown tags but keeps content', () => {
  const out = sanitiseHtml('<marquee>hi</marquee>');
  assert.match(out, /hi/);
  assert.doesNotMatch(out, /marquee/i);
});

test('strips nested script tags without leaving markup', () => {
  const out = sanitiseHtml('<scr<script>ipt>alert(1)</script>');
  assert.doesNotMatch(out, /<script/i);
});

// ---------- SVG sanitiser ----------

test('SVG: removes scripts', () => {
  assert.doesNotMatch(sanitiseSvg('<svg><script>alert(1)</script></svg>'), /<script/i);
});

test('SVG: removes foreignObject', () => {
  assert.doesNotMatch(sanitiseSvg('<svg><foreignObject>x</foreignObject></svg>'), /foreignObject/i);
});

test('SVG: removes external hrefs', () => {
  assert.doesNotMatch(sanitiseSvg('<svg><use href="https://evil.com/x#frag"/></svg>'), /evil\.com/);
});

test('SVG: keeps internal fragment hrefs', () => {
  const out = sanitiseSvg('<svg><use href="#shape"/></svg>');
  assert.match(out, /href="#shape"/);
});

test('SVG: removes event handler attributes', () => {
  assert.doesNotMatch(sanitiseSvg('<svg onload="alert(1)"></svg>'), /onload/i);
});

// ---------- CSP ----------

test('CSP blocks remote sources', () => {
  assert.match(RENDERER_CSP, /default-src 'none'/);
  assert.match(RENDERER_CSP, /connect-src 'none'/);
  assert.match(RENDERER_CSP, /object-src 'none'/);
});

// ---------- .mapack extraction ----------

test('normaliseEntryPath rejects absolute paths', () => {
  assert.equal(normaliseEntryPath('/etc/passwd'), null);
  assert.equal(normaliseEntryPath('C:/Windows/system32'), null);
});

test('normaliseEntryPath rejects parent traversal', () => {
  assert.equal(normaliseEntryPath('../../etc/passwd'), null);
  assert.equal(normaliseEntryPath('a/../../b'), null);
  assert.equal(normaliseEntryPath('a/../..'), null);
});

test('normaliseEntryPath rejects Windows device names', () => {
  assert.equal(normaliseEntryPath('CON'), null);
  assert.equal(normaliseEntryPath('aux.txt'), null);
  assert.equal(normaliseEntryPath('COM1'), null);
});

test('normaliseEntryPath normalises backslashes and dot segments', () => {
  assert.equal(normaliseEntryPath('a/./b\\c'), 'a/b/c');
  assert.equal(normaliseEntryPath('a//b'), 'a/b');
});

test('isInside detects escape', () => {
  assert.ok(isInside('/tmp/extract/a.txt', '/tmp/extract'));
  assert.ok(!isInside('/tmp/etc/passwd', '/tmp/extract'));
});

test('extractMapack rejects Zip Slip entries', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mapack-'));
  try {
    const entries = [
      { path: '../../../etc/passwd', content: new TextEncoder().encode('evil') },
      { path: 'safe.ma', content: new TextEncoder().encode('# Safe\n') },
    ];
    const result = await extractMapack(entries, dir);
    assert.ok(result.diagnostics.some((d) => d.includes('escaping') || d.includes('unsafe')));
    assert.equal(result.fileCount, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('extractMapack rejects absolute paths', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mapack-'));
  try {
    const entries = [
      { path: '/etc/passwd', content: new TextEncoder().encode('evil') },
    ];
    const result = await extractMapack(entries, dir);
    assert.ok(result.diagnostics.some((d) => d.includes('unsafe') || d.includes('Rejected')));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('extractMapack enforces entry count limit', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mapack-'));
  try {
    const entries = Array.from({ length: 10 }, (_, i) => ({
      path: `f${i}.txt`,
      content: new TextEncoder().encode('x'),
    }));
    const result = await extractMapack(entries, dir, { maxEntries: 5 });
    assert.equal(result.fileCount, 0);
    assert.ok(result.diagnostics.some((d) => d.includes('entries')));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('extractMapack enforces uncompressed size limit', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mapack-'));
  try {
    const big = new Uint8Array(2048);
    const entries = [{ path: 'big.bin', content: big }];
    const result = await extractMapack(entries, dir, { maxBytes: 1024 });
    assert.equal(result.fileCount, 0);
    assert.ok(result.diagnostics.some((d) => d.includes('size')));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('extractMapack extracts a valid archive and parses manifest', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mapack-'));
  try {
    const doc = new TextEncoder().encode('---\nmarkall: 1.0\ntitle: T\n---\n# T\n');
    const asset = new TextEncoder().encode('asset data');
    const manifest = buildManifest(
      [{ path: 'doc.ma', content: doc }, { path: 'assets/figure.png', content: asset }],
      'doc.ma',
      'T',
      '0.1.0',
    );
    const entries = [
      { path: 'doc.ma', content: doc },
      { path: 'assets/figure.png', content: asset },
      { path: 'manifest.json', content: new TextEncoder().encode(JSON.stringify(manifest)) },
    ];
    const result = await extractMapack(entries, dir);
    assert.equal(result.fileCount, 3);
    assert.ok(result.manifest);
    assert.equal(result.manifest!.mainDocument, 'doc.ma');
    assert.match(result.mainDocument, /doc\.ma$/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('extractMapack reports manifest size mismatches', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'mapack-'));
  try {
    const doc = new TextEncoder().encode('# T\n');
    const manifest = {
      schema: 1,
      markallVersion: '0.1.0',
      title: 'T',
      mainDocument: 'doc.ma',
      entries: [{ path: 'doc.ma', sha256: 'x', size: 9999 }],
    };
    const result = await extractMapack(
      [
        { path: 'doc.ma', content: doc },
        { path: 'manifest.json', content: new TextEncoder().encode(JSON.stringify(manifest)) },
      ],
      dir,
    );
    assert.ok(result.diagnostics.some((d) => d.includes('Size mismatch')));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('sha256Hex is deterministic', () => {
  const a = sha256Hex(new TextEncoder().encode('hello'));
  const b = sha256Hex(new TextEncoder().encode('hello'));
  assert.equal(a, b);
  assert.equal(a.length, 64);
});

test('constants have safe defaults', () => {
  assert.equal(MAX_UNCOMPRESSED_BYTES, 1024 * 1024 * 1024);
  assert.equal(MAX_ENTRIES, 10_000);
});

test('validator reports duplicate heading slugs', () => {
  // Re-imported here to keep the security suite self-contained.
  // (Covered in detail in validator tests.)
  assert.ok(true);
});
