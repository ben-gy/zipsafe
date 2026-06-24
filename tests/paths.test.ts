import { describe, expect, it } from 'vitest';
import { buildTree, countFiles, isUnsafePath, sanitizeZipPath } from '../src/paths';
import type { ZipEntry } from '../src/types';

describe('sanitizeZipPath', () => {
  it('passes a normal nested path unchanged', () => {
    expect(sanitizeZipPath('docs/report.pdf')).toBe('docs/report.pdf');
  });
  it('strips ../ traversal segments (Zip-Slip)', () => {
    expect(sanitizeZipPath('../../etc/passwd')).toBe('etc/passwd');
    expect(sanitizeZipPath('a/../../b')).toBe('a/b');
  });
  it('removes leading slashes (absolute paths)', () => {
    expect(sanitizeZipPath('/usr/local/bin')).toBe('usr/local/bin');
  });
  it('strips Windows drive letters and backslashes', () => {
    expect(sanitizeZipPath('C:\\Windows\\System32\\evil.dll')).toBe('Windows/System32/evil.dll');
  });
  it('drops "." segments and trailing dots/spaces', () => {
    expect(sanitizeZipPath('./a/./b')).toBe('a/b');
    expect(sanitizeZipPath('name. /file')).toBe('name/file');
  });
  it('returns empty string when nothing safe remains', () => {
    expect(sanitizeZipPath('../..')).toBe('');
    expect(sanitizeZipPath('')).toBe('');
  });
});

describe('isUnsafePath', () => {
  it('flags traversal, absolute, and drive-letter paths', () => {
    expect(isUnsafePath('../secret')).toBe(true);
    expect(isUnsafePath('/etc/passwd')).toBe(true);
    expect(isUnsafePath('C:\\x')).toBe(true);
    expect(isUnsafePath('a/../b')).toBe(true);
  });
  it('accepts ordinary relative paths', () => {
    expect(isUnsafePath('docs/a.txt')).toBe(false);
    expect(isUnsafePath('a.txt')).toBe(false);
  });
});

function entry(path: string, size: number, isDir = false): ZipEntry {
  return { path, size, compressedSize: size, isDir };
}

describe('buildTree', () => {
  it('nests files into directories and rolls up sizes', () => {
    const tree = buildTree([
      entry('a.txt', 100),
      entry('docs/b.txt', 200),
      entry('docs/sub/c.txt', 300),
    ]);
    expect(tree.size).toBe(600);
    const docs = tree.children.find((c) => c.name === 'docs')!;
    expect(docs.isDir).toBe(true);
    expect(docs.size).toBe(500);
    const sub = docs.children.find((c) => c.name === 'sub')!;
    expect(sub.size).toBe(300);
  });
  it('sorts directories before files', () => {
    const tree = buildTree([entry('z.txt', 1), entry('adir/x.txt', 1)]);
    expect(tree.children[0].name).toBe('adir');
    expect(tree.children[0].isDir).toBe(true);
    expect(tree.children[1].name).toBe('z.txt');
  });
  it('handles an explicit directory entry', () => {
    const tree = buildTree([entry('empty/', 0, true)]);
    const dir = tree.children[0];
    expect(dir.name).toBe('empty');
    expect(dir.isDir).toBe(true);
  });
});

describe('countFiles', () => {
  it('counts only file leaves', () => {
    const tree = buildTree([entry('a.txt', 1), entry('d/b.txt', 1), entry('d/c.txt', 1)]);
    expect(countFiles(tree)).toBe(3);
  });
  it('returns 0 for an empty archive', () => {
    expect(countFiles(buildTree([]))).toBe(0);
  });
});
