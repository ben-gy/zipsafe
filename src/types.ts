// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Ben Richardson — https://benrichardson.dev
// Additional terms under AGPL-3.0 section 7(b) apply; see ADDITIONAL-TERMS.md.
/** Shared types across the zipsafe app, worker, and pure logic modules. */

export type Mode = 'extract' | 'create';

/** A single entry parsed from a ZIP's central directory (extract mode). */
export interface ZipEntry {
  /** Sanitised, forward-slash path as it will be written. */
  path: string;
  /** Uncompressed size in bytes. */
  size: number;
  /** Compressed size in bytes (0 when unknown until inflated). */
  compressedSize: number;
  /** True if this entry is a directory placeholder. */
  isDir: boolean;
}

/** A file queued for compression (create mode). */
export interface InputFile {
  name: string;
  size: number;
  data: Uint8Array;
}

/** A file produced by extraction, with a sanitised, safe-to-write path. */
export interface ExtractedFile {
  path: string;
  data: Uint8Array;
}

/** A node in the displayed file tree. */
export interface TreeNode {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  children: TreeNode[];
}

/* ───────── worker RPC contract ───────── */

export type WorkerRequest =
  | { id: number; kind: 'list'; buffer: ArrayBuffer }
  | { id: number; kind: 'extract'; buffer: ArrayBuffer; paths?: string[] }
  | { id: number; kind: 'create'; files: InputFile[]; level: number };

export type WorkerResponse =
  | { id: number; type: 'progress'; done: number; total: number }
  | { id: number; type: 'listed'; entries: ZipEntry[] }
  | { id: number; type: 'extracted'; files: { path: string; data: Uint8Array }[] }
  | { id: number; type: 'created'; data: Uint8Array; name: string }
  | { id: number; type: 'error'; message: string };
