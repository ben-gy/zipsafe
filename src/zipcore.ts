// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Ben Richardson — https://benrichardson.dev
// Additional terms under AGPL-3.0 section 7(b) apply; see ADDITIONAL-TERMS.md.
/**
 * The ZIP engine — pure, dependency-light wrappers around fflate.
 *
 * Kept free of any DOM/Worker globals so it can be exercised directly by the
 * test suite and reused unchanged inside the Web Worker. Progress is delivered
 * through callbacks rather than postMessage so the same code runs in Node.
 */

import { Unzip, UnzipInflate, Zip, ZipDeflate, ZipPassThrough, unzipSync } from 'fflate';
import type { ExtractedFile, InputFile, ZipEntry } from './types';
import { sanitizeZipPath } from './paths';

type DeflateLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

/** Join an array of chunks into one buffer. */
function concat(chunks: Uint8Array[], totalLen?: number): Uint8Array {
  const len = totalLen ?? chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(len);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}

/**
 * Read the central directory of a ZIP and return its entries without
 * decompressing anything (the filter returns false for every file).
 */
export function listEntries(buf: Uint8Array): ZipEntry[] {
  const entries: ZipEntry[] = [];
  unzipSync(buf, {
    filter: (file) => {
      const isDir = file.name.endsWith('/');
      entries.push({
        path: file.name,
        size: file.originalSize ?? 0,
        compressedSize: file.size ?? 0,
        isDir,
      });
      return false; // never decompress during a listing
    },
  });
  return entries;
}

/**
 * Stream-extract selected (or all) files from a ZIP.
 *
 * @param buf       the raw archive bytes
 * @param wanted    set of raw entry names to extract; null/undefined = all files
 * @param totalBytes total uncompressed size (for progress; from listEntries)
 * @param onProgress called with bytes-of-output produced so far
 */
export function extractEntries(
  buf: Uint8Array,
  wanted: Set<string> | null,
  totalBytes: number,
  onProgress?: (done: number, total: number) => void,
): ExtractedFile[] {
  const out: ExtractedFile[] = [];
  let done = 0;

  const unzipper = new Unzip();
  unzipper.register(UnzipInflate);

  unzipper.onfile = (file) => {
    if (file.name.endsWith('/')) return; // directory placeholder — nothing to write
    if (wanted && !wanted.has(file.name)) return; // not requested → skip data

    const safePath = sanitizeZipPath(file.name);
    if (!safePath) return; // entirely unsafe name — drop it

    const chunks: Uint8Array[] = [];
    file.ondata = (err, chunk, final) => {
      if (err) throw err;
      if (chunk && chunk.length) {
        chunks.push(chunk);
        done += chunk.length;
        onProgress?.(done, totalBytes);
      }
      if (final) {
        out.push({ path: safePath, data: concat(chunks) });
      }
    };
    file.start();
  };

  unzipper.push(buf, true);
  // Snap to complete in case stored-size accounting under-counted.
  onProgress?.(totalBytes, totalBytes);
  return out;
}

/**
 * Build a ZIP archive from a list of input files with byte-level progress.
 *
 * @param level  DEFLATE level 0–9 (0 = store only).
 */
export function createArchive(
  files: InputFile[],
  level: number,
  onProgress?: (done: number, total: number) => void,
): Uint8Array {
  const total = files.reduce((n, f) => n + f.size, 0);
  let done = 0;
  const chunks: Uint8Array[] = [];

  const zip = new Zip((err, chunk, final) => {
    if (err) throw err;
    if (chunk && chunk.length) chunks.push(chunk);
    if (final) {
      // collected fully below via the synchronous push/end flow
    }
  });

  for (const f of files) {
    const name = sanitizeZipPath(f.name) || f.name.replace(/[/\\]/g, '_') || 'file';
    const lvl = Math.max(0, Math.min(9, Math.round(level))) as DeflateLevel;
    const entry = lvl <= 0 ? new ZipPassThrough(name) : new ZipDeflate(name, { level: lvl });
    zip.add(entry);
    entry.push(f.data, true);
    done += f.size;
    onProgress?.(done, total);
  }
  zip.end();

  return concat(chunks);
}
