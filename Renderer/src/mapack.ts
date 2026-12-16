// SPDX-FileCopyrightText: 2026 Rohan R
// SPDX-License-Identifier: Apache-2.0

import { mkdir, writeFile, lstat } from 'node:fs/promises';
import { dirname, relative, resolve } from 'node:path';
import { createHash } from 'node:crypto';

/**
 * Portable document package (`.mapack`) support.
 *
 * A `.mapack` is a ZIP archive of a MarkAll document and its assets,
 * accompanied by a manifest listing every file and its SHA-256. Extraction
 * is defended against Zip Slip, absolute paths, symlink traversal, and
 * archive bombs. Every path is normalised and verified to remain inside the
 * target directory before any byte is written.
 */

export interface MapackManifestEntry {
  /** Path relative to the archive root, using forward slashes. */
  path: string;
  /** SHA-256 of the file content, hex-encoded. */
  sha256: string;
  /** Uncompressed size in bytes. */
  size: number;
}

export interface MapackManifest {
  /** Schema version of the manifest. */
  schema: 1;
  /** MarkAll version that produced the archive. */
  markallVersion: string;
  /** Title of the main document. */
  title: string;
  /** Path of the main document inside the archive. */
  mainDocument: string;
  /** Entries for every file in the archive. */
  entries: MapackManifestEntry[];
}

/** Maximum total uncompressed bytes allowed during extraction. Defends against archive bombs. */
export const MAX_UNCOMPRESSED_BYTES = 1024 * 1024 * 1024; // 1 GiB

/** Maximum number of entries allowed in an archive. */
export const MAX_ENTRIES = 10_000;

export interface ExtractOptions {
  /** Maximum total uncompressed bytes. Defaults to 1 GiB. */
  maxBytes?: number;
  /** Maximum number of entries. Defaults to 10 000. */
  maxEntries?: number;
}

export interface ExtractResult {
  /** Absolute path of the extracted main document. */
  mainDocument: string;
  /** Number of files extracted. */
  fileCount: number;
  /** Manifest parsed from the archive. */
  manifest: MapackManifest | null;
  /** Diagnostics produced during extraction. */
  diagnostics: string[];
}

/**
 * Extract a `.mapack` archive (a ZIP-like listing of entries) into a target
 * directory. Each entry is a `{ path, content }` pair as produced by an
 * upstream ZIP reader. This function is transport-agnostic so it can be
 * unit-tested without a real ZIP file and reused by both Node and browser
 * bridges.
 *
 * Defences:
 * - Rejects absolute paths.
 * - Rejects parent-directory traversal (`..`).
 * - Rejects symlink entries (path components that are symlinks).
 * - Verifies every resolved path remains inside the target directory.
 * - Enforces total uncompressed size and entry count limits.
 * - Refuses to overwrite existing files outside the archive's own tree.
 */
export async function extractMapack(
  entries: { path: string; content: Uint8Array }[],
  targetDir: string,
  options: ExtractOptions = {},
): Promise<ExtractResult> {
  const maxBytes = options.maxBytes ?? MAX_UNCOMPRESSED_BYTES;
  const maxEntries = options.maxEntries ?? MAX_ENTRIES;
  const diagnostics: string[] = [];
  const absTarget = resolve(targetDir);
  let manifest: MapackManifest | null = null;
  let fileCount = 0;
  let totalBytes = 0;

  if (entries.length > maxEntries) {
    diagnostics.push(`Archive has ${entries.length} entries; limit is ${maxEntries}.`);
    return { mainDocument: '', fileCount: 0, manifest: null, diagnostics };
  }

  // First pass: validate every path and find the manifest.
  const validated: { absPath: string; content: Uint8Array; relPath: string }[] = [];
  for (const entry of entries) {
    const rel = normaliseEntryPath(entry.path);
    if (rel === null) {
      diagnostics.push(`Rejected unsafe path: ${entry.path}`);
      continue;
    }
    const absPath = resolve(absTarget, rel);
    if (!isInside(absPath, absTarget)) {
      diagnostics.push(`Rejected path escaping target directory: ${entry.path}`);
      continue;
    }
    totalBytes += entry.content.byteLength;
    if (totalBytes > maxBytes) {
      diagnostics.push(`Archive exceeds maximum uncompressed size of ${maxBytes} bytes.`);
      return { mainDocument: '', fileCount: 0, manifest: null, diagnostics };
    }
    validated.push({ absPath, content: entry.content, relPath: rel });
    if (rel === 'manifest.json') {
      try {
        manifest = JSON.parse(new TextDecoder().decode(entry.content)) as MapackManifest;
      } catch (err) {
        diagnostics.push(`Could not parse manifest.json: ${(err as Error).message}`);
      }
    }
  }

  const files = new Map(validated.map(v => [v.relPath,v.content]));
  if (files.size !== validated.length) diagnostics.push('Duplicate archive path.');
  if (manifest?.schema !== 1 || !Array.isArray(manifest.entries) ||
      typeof manifest.mainDocument !== 'string' || !files.has(manifest.mainDocument) ||
      !manifest.mainDocument.endsWith('.ma')) {
    diagnostics.push('Missing or invalid manifest or main document.');
  } else {
    const pending = new Set(files.keys());
    pending.delete('manifest.json');
    for (const item of manifest.entries) {
      if (!item || !pending.delete(item.path)) {
        diagnostics.push('Unknown or duplicate manifest entry.');
        continue;
      }
      const bytes = files.get(item.path)!;
      if (item.size !== bytes.length) diagnostics.push('Size mismatch for ' + item.path);
      if (item.sha256 !== sha256Hex(bytes)) diagnostics.push('SHA-256 mismatch for ' + item.path);
    }
    if (pending.size) diagnostics.push('Unlisted files in archive.');
  }
  if (diagnostics.length || !manifest) return { mainDocument:'', fileCount, manifest, diagnostics };

  await mkdir(absTarget, {recursive:true});
  if (!(await lstat(absTarget)).isDirectory()) throw new Error('Invalid destination.');
  for (const {absPath, content, relPath} of validated) {
    let dir = absTarget;
    for (const part of relPath.split('/').slice(0,-1)) {
      dir = resolve(dir,part);
      try { await mkdir(dir); } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
      if (!(await lstat(dir)).isDirectory()) throw new Error('Invalid archive directory.');
    }
    await writeFile(absPath,content,{flag:'wx'});
    fileCount++;
  }
  return { mainDocument:resolve(absTarget,manifest.mainDocument), fileCount, manifest, diagnostics };
}

/** Normalise an archive entry path and reject unsafe forms. Returns null if unsafe. */
export function normaliseEntryPath(path: string): string | null {
  if (path === '' || path.includes('\0')) return null;
  // Normalise to forward slashes.
  let p = path.replace(/\\/g, '/');
  // Reject absolute paths (Unix or Windows drive letters).
  if (p.startsWith('/') || /^[a-zA-Z]:/.test(p)) return null;
  // Reject any path containing a parent-directory segment after normalisation.
  const parts = p.split('/');
  if (parts.some((seg) => seg === '..')) return null;
  // Reject empty segments (e.g. "a//b") and current-directory segments.
  const cleaned = parts.filter((seg) => seg !== '' && seg !== '.');
  if (cleaned.length === 0) return null;
  // Reject Windows reserved device names, with or without an extension.
  // "CON", "CON.txt", "aux.txt" are all reserved.
  if (cleaned.some((seg) => /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(seg))) return null;
  return cleaned.join('/');
}

/** Returns true if `absPath` is inside `baseDir` (both absolute). */
export function isInside(absPath: string, baseDir: string): boolean {
  const rel = relative(baseDir, absPath);
  return rel !== '' && !rel.startsWith('..') && !resolve(baseDir, rel).startsWith('..');
}

/** Pick a plausible main document from the archive's file list. */
function guessMainDocument(paths: string[]): string | null {
  // Prefer a .ma file at the archive root.
  const rootMa = paths.find((p) => /^[^/]+\.ma$/.test(p));
  if (rootMa) return rootMa;
  const anyMa = paths.find((p) => p.endsWith('.ma'));
  return anyMa ?? null;
}

/** Compute the SHA-256 of a byte array, hex-encoded. */
export function sha256Hex(content: Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

/** Build a manifest from a list of file entries. */
export function buildManifest(
  entries: { path: string; content: Uint8Array }[],
  mainDocument: string,
  title: string,
  markallVersion: string,
): MapackManifest {
  return {
    schema: 1,
    markallVersion,
    title,
    mainDocument,
    entries: entries.map((e) => ({
      path: e.path,
      sha256: sha256Hex(e.content),
      size: e.content.byteLength,
    })),
  };
}
