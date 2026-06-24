import { describe, expect, it } from 'vitest';
import { strFromU8, strToU8, zipSync } from 'fflate';
import { createArchive, extractEntries, listEntries } from '../src/zipcore';
import type { InputFile } from '../src/types';

function input(name: string, text: string): InputFile {
  const data = strToU8(text);
  return { name, size: data.length, data };
}

function totalUncompressed(buf: Uint8Array): number {
  return listEntries(buf)
    .filter((e) => !e.isDir)
    .reduce((n, e) => n + e.size, 0);
}

describe('createArchive + listEntries + extractEntries', () => {
  it('round-trips a single file', () => {
    const archive = createArchive([input('hello.txt', 'hello world')], 6);
    const entries = listEntries(archive);
    expect(entries).toHaveLength(1);
    expect(entries[0].path).toBe('hello.txt');

    const files = extractEntries(archive, null, totalUncompressed(archive));
    expect(files).toHaveLength(1);
    expect(strFromU8(files[0].data)).toBe('hello world');
  });

  it('preserves directory structure across many files', () => {
    const archive = createArchive(
      [input('a.txt', 'A'), input('docs/b.txt', 'BB'), input('docs/sub/c.txt', 'CCC')],
      9,
    );
    const entries = listEntries(archive);
    const paths = entries.map((e) => e.path).sort();
    expect(paths).toEqual(['a.txt', 'docs/b.txt', 'docs/sub/c.txt']);

    const files = extractEntries(archive, null, totalUncompressed(archive));
    const byPath = Object.fromEntries(files.map((f) => [f.path, strFromU8(f.data)]));
    expect(byPath['docs/sub/c.txt']).toBe('CCC');
  });

  it('reports uncompressed sizes without decompressing', () => {
    const text = 'x'.repeat(5000);
    const archive = createArchive([input('big.txt', text)], 9);
    const entry = listEntries(archive).find((e) => e.path === 'big.txt')!;
    expect(entry.size).toBe(5000);
    // Compressible content should be much smaller compressed.
    expect(entry.compressedSize).toBeLessThan(500);
  });

  it('round-trips with store-only (level 0)', () => {
    const archive = createArchive([input('store.txt', 'no compression here')], 0);
    const files = extractEntries(archive, null, totalUncompressed(archive));
    expect(strFromU8(files[0].data)).toBe('no compression here');
  });

  it('extracts only the requested subset', () => {
    const archive = createArchive(
      [input('keep.txt', 'keep'), input('skip.txt', 'skip')],
      6,
    );
    const files = extractEntries(archive, new Set(['keep.txt']), totalUncompressed(archive));
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe('keep.txt');
  });

  it('sanitises Zip-Slip paths on extract', () => {
    // Craft a malicious archive directly with fflate (createArchive would sanitise on input).
    const evil = zipSync({
      '../../escape.txt': strToU8('pwned'),
      'safe/ok.txt': strToU8('fine'),
    });
    const files = extractEntries(evil, null, totalUncompressed(evil));
    const paths = files.map((f) => f.path).sort();
    expect(paths).toEqual(['escape.txt', 'safe/ok.txt']);
    expect(paths.some((p) => p.includes('..'))).toBe(false);
  });

  it('handles empty file content', () => {
    const archive = createArchive([input('empty.txt', '')], 6);
    const files = extractEntries(archive, null, totalUncompressed(archive));
    expect(files).toHaveLength(1);
    expect(files[0].data.length).toBe(0);
  });

  it('round-trips a larger binary buffer', () => {
    const data = new Uint8Array(200_000);
    for (let i = 0; i < data.length; i++) data[i] = (i * 31 + 7) & 0xff;
    const archive = createArchive([{ name: 'blob.bin', size: data.length, data }], 6);
    const files = extractEntries(archive, null, totalUncompressed(archive));
    expect(files[0].data.length).toBe(200_000);
    expect(Array.from(files[0].data.slice(0, 4))).toEqual(Array.from(data.slice(0, 4)));
    expect(files[0].data[199_999]).toBe(data[199_999]);
  });

  it('reports byte progress that reaches the total', () => {
    const archive = createArchive([input('p.txt', 'y'.repeat(3000))], 6);
    let last = 0;
    let total = 0;
    extractEntries(archive, null, totalUncompressed(archive), (done, t) => {
      last = done;
      total = t;
    });
    expect(total).toBe(3000);
    expect(last).toBe(total);
  });
});
