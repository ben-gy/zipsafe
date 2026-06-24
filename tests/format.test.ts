import { describe, expect, it } from 'vitest';
import {
  defaultArchiveName,
  formatBytes,
  formatRatio,
  formatThroughput,
  safeDownloadName,
} from '../src/format';

describe('formatBytes', () => {
  it('handles zero and bytes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
  });
  it('scales to KB/MB/GB', () => {
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(1024 * 1024)).toBe('1.0 MB');
    expect(formatBytes(5 * 1024 * 1024 * 1024)).toBe('5.0 GB');
  });
  it('returns a dash for invalid input', () => {
    expect(formatBytes(-1)).toBe('—');
    expect(formatBytes(NaN)).toBe('—');
  });
});

describe('formatRatio', () => {
  it('reports percentage saved', () => {
    expect(formatRatio(1000, 300)).toBe('70%');
  });
  it('clamps non-positive savings to 0%', () => {
    expect(formatRatio(1000, 1000)).toBe('0%');
    expect(formatRatio(1000, 1200)).toBe('0%');
  });
  it('handles a zero original size', () => {
    expect(formatRatio(0, 0)).toBe('—');
  });
});

describe('formatThroughput', () => {
  it('computes bytes per second', () => {
    expect(formatThroughput(1024 * 1024, 1000)).toBe('1.0 MB/s');
  });
  it('returns a dash for zero elapsed', () => {
    expect(formatThroughput(1000, 0)).toBe('—');
  });
});

describe('safeDownloadName', () => {
  it('strips illegal filename characters', () => {
    expect(safeDownloadName('a/b:c*?.zip', 'archive.zip')).toBe('a_b_c_.zip');
  });
  it('falls back when nothing usable remains', () => {
    expect(safeDownloadName('///', 'archive.zip')).toBe('_');
    expect(safeDownloadName('   ', 'archive.zip')).toBe('archive.zip');
  });
});

describe('defaultArchiveName', () => {
  it('derives from a single file stem', () => {
    expect(defaultArchiveName([{ name: 'report.pdf' }])).toBe('report.zip');
  });
  it('uses a generic name for multiple files', () => {
    expect(defaultArchiveName([{ name: 'a.txt' }, { name: 'b.txt' }])).toBe('archive.zip');
  });
  it('handles a dotfile gracefully', () => {
    expect(defaultArchiveName([{ name: '.gitignore' }])).toBe('.gitignore.zip');
  });
});
