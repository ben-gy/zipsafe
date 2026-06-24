# Tool Plan: zipsafe

## Overview
- **Name:** zipsafe
- **Repo name:** zipsafe
- **Tagline:** Create and extract ZIP archives entirely in your browser — nothing is ever uploaded.

## Problem It Solves
You're on a locked-down work laptop and someone emails you a `.zip` you need to open — but
you can't install software, and the "free online unzip" sites all want you to upload the
file (often containing payslips, contracts, ID scans) to their server. Or it's the reverse:
you need to bundle a few files into a single `.zip` to email, and you don't want to hand them
to some random web service first. zipsafe does both — zip and unzip — with the files never
leaving the browser tab.

## Why This Must Be Client-Side
- **Privacy / sensitive data:** archives routinely contain financial documents, ID scans,
  source code, and private photos. Uploading them to a stranger's server to "just unzip them"
  is exactly the kind of leak this avoids.
- **No-account friction:** no sign-up, no upload quota, no "files deleted after 1 hour" promise
  to trust — there is no server to trust.
- **Large-file handling:** files are streamed through a Web Worker; nothing has to fit in an
  upload form or a 25 MB email limit before processing.
- **Offline:** once loaded, it works with no network at all (Service Worker / PWA).

## Browser APIs / Libraries Used
| API / Library | What it does for us | Fallback if unsupported |
|---------------|----------------------|-------------------------|
| Web Workers | All zip/unzip runs off the main thread; UI never freezes | N/A — always available in targets |
| Transferable ArrayBuffers | Zero-copy hand-off of file bytes to/from the worker | Structured clone (slower) |
| File System Access API (`showDirectoryPicker`/`showSaveFilePicker`) | Extract a whole archive straight into a folder you pick; save the built zip with a real Save dialog | Per-file / single-file `<a download>` blob download |
| File & Blob APIs, drag-and-drop | Ingest dropped files and folders, deliver output | tap-to-pick `<input type=file>` |
| fflate | The ZIP container engine (DEFLATE compress/inflate, central directory) — tiny, fast, streaming | N/A — hard requirement |
| Service Worker (vite-plugin-pwa) | Offline capability after first load | App still works online without it |

## Workflow (input → process → output)
**Extract mode**
1. User drops (or picks) a `.zip` file.
2. Worker reads the central directory, lists every entry with name, size, and ratio.
3. User reviews the file tree, then extracts: all-at-once to a chosen folder (File System
   Access) or as individual downloads; or extracts a single entry.

**Create mode**
1. User drops (or picks) one or more files.
2. Worker DEFLATE-compresses them into a single ZIP, emitting byte-level progress.
3. User downloads the finished `.zip` (Save dialog where supported, else blob download).

## Non-Goals
- No password-protected / AES zip support v1 (legacy ZipCrypto is insecure; AES-zip is niche —
  `sealbox` already covers strong file encryption).
- No nested-archive recursion (don't auto-extract a zip inside a zip).
- No cloud sync, no accounts, ever.
- No 7z / RAR / tar v1 (ZIP only; tar/gzip is a candidate expansion).

## Target Audience
Anyone who hits a `.zip` they can't open or needs to make one and doesn't want to upload
private files: an office worker on a restricted laptop opening a zipped contract at 5pm,
a freelancer bundling deliverables to email a client. Broad, non-technical, privacy-conscious.

## Style Direction
**Tone:** friendly, reassuring, clean.
**Colour palette:** light, warm-neutral surfaces with a single confident indigo accent —
reads as trustworthy utility software, not a hacker tool, suiting a non-technical audience.
**UI density:** balanced — spacious dropzone, compact file tree.
**Dark/light theme:** light (consumer/productivity audience), with `prefers-color-scheme`
dark adaptation via CSS variables.
**Reference tools for feel:** Squoosh (clarity of a single-job tool), Apple's Files app
(calm file listing).

## Technical Architecture
- **Stack:** Vanilla TypeScript + Vite. No multi-pane state orchestration needed — two simple
  modes over one shared dropzone/results surface. React would be overkill.
- **Key libraries:** `fflate` (ZIP engine).
- **Worker strategy:** single dedicated Web Worker (`src/worker.ts`) doing all zip/unzip via
  fflate, streaming progress back over `postMessage`. Bytes moved as Transferables.
- **Storage:** none for user data. `localStorage` only for last-used mode + compression-level
  preference.

## Privacy & Trust Model
**Protected**
- File contents and filenames — everything is read, compressed/inflated, and written entirely
  in your browser. No network request ever carries your data.
- Zero analytics, zero cookies, zero third-party fonts or scripts.

**Not protected**
- This is not encryption. A built `.zip` is readable by anyone you send it to (use `sealbox`
  if you need a password).
- Standard ZIP stores filenames and modification times in cleartext inside the archive — that's
  the format, not a zipsafe choice.

**Trust surface**
- The static site bundle served by GitHub Pages (hash-pinned at deploy).
- The TLS chain between you and GitHub Pages for the initial page load.
- After first load the Service Worker serves everything locally — no further network needed.
- No third-party servers, trackers, or CDNs at runtime.

## UX Required Surfaces
- Big drag-drop zone with tap-to-pick fallback and a mode toggle (Extract / Create).
- Determinate progress bar with throughput (MB/s) and file counter.
- Event log drawer (Dropwell pattern) streaming each state transition.
- How-It-Works modal (illustrated steps for both modes).
- Threat Model modal (Protected / Not protected / Trust surface).
- About modal with benrichardson.dev attribution + source repo link.
- Output delivery: folder extract (File System Access), per-file download, Web Share of the
  built zip where supported, copy.
- Keyboard: Escape closes modals, Enter triggers primary action.
- Glossary tooltips for ZIP jargon (DEFLATE, central directory, File System Access).
- Sticky footer "Built by benrichardson.dev".
- Zip-slip path sanitisation on extract (security) — surfaced in the threat model.
