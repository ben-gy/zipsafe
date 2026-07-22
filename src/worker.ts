// SPDX-License-Identifier: AGPL-3.0-or-later
// Copyright (C) 2026 Ben Richardson — https://benrichardson.dev
// Additional terms under AGPL-3.0 section 7(b) apply; see ADDITIONAL-TERMS.md.
/**
 * Dedicated Web Worker: runs every zip/unzip operation off the main thread so
 * the UI never freezes. A thin shim over the testable engine in zipcore.ts.
 */

import { createArchive, extractEntries, listEntries } from './zipcore';
import type { WorkerRequest, WorkerResponse } from './types';

const ctx = self as unknown as Worker;

function post(msg: WorkerResponse, transfer?: Transferable[]): void {
  ctx.postMessage(msg, transfer ?? []);
}

ctx.addEventListener('message', (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data;
  try {
    if (req.kind === 'list') {
      const entries = listEntries(new Uint8Array(req.buffer));
      post({ id: req.id, type: 'listed', entries });
      return;
    }

    if (req.kind === 'extract') {
      const data = new Uint8Array(req.buffer);
      const all = listEntries(data);
      const wantedSet = req.paths ? new Set(req.paths) : null;
      const total = all
        .filter((e) => !e.isDir && (!wantedSet || wantedSet.has(e.path)))
        .reduce((n, e) => n + e.size, 0);
      const files = extractEntries(data, wantedSet, total, (done, t) =>
        post({ id: req.id, type: 'progress', done, total: t }),
      );
      const transfer = files.map((f) => f.data.buffer);
      post({ id: req.id, type: 'extracted', files }, transfer);
      return;
    }

    if (req.kind === 'create') {
      const result = createArchive(req.files, req.level, (done, total) =>
        post({ id: req.id, type: 'progress', done, total }),
      );
      const name = 'archive.zip';
      post({ id: req.id, type: 'created', data: result, name }, [result.buffer]);
      return;
    }
  } catch (err) {
    post({
      id: req.id,
      type: 'error',
      message: err instanceof Error ? err.message : String(err),
    });
  }
});
