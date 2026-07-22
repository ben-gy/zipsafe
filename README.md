# zipsafe

**Create and extract ZIP archives entirely in your browser — nothing is ever uploaded.**

Live: https://zipsafe.benrichardson.dev

---

## what it is

zipsafe opens and creates `.zip` files without sending them anywhere. Drop a
`.zip` to inspect its contents and pull files out; or drop a handful of files to
bundle them into a single archive. Every byte is read, compressed, and inflated
inside your browser tab — there is no server that receives your files.

It exists because the obvious search — "unzip a file online" — turns up sites
that ask you to upload the file first. Archives routinely hold contracts,
payslips, ID scans, and source code, and handing those to a stranger's server
just to open them is the leak this avoids. For people on locked-down work
laptops who can't install software, the browser is the only tool they have, and
it turns out the browser can do the whole job.

## how it works

Two modes share one drop zone:

**Extract**
1. You drop a `.zip`. zipsafe reads its *central directory* — the table at the
   end of every archive listing each file's name, size, and location — without
   decompressing anything, and shows you the full file tree.
2. You choose what to pull out (all of it, or a selection).
3. A Web Worker DEFLATE-inflates the chosen entries, streaming byte-level
   progress back to the page.
4. You save the results into a folder you pick (File System Access API) or
   download files individually.

**Create**
1. You drop one or more files.
2. A Web Worker DEFLATE-compresses them into a single archive at the level you
   choose (store-only through maximum), with byte-level progress.
3. You save the `.zip` with a Save dialog (where supported), download it, or
   share it via the Web Share API on mobile.

All extraction paths are sanitised against **Zip-Slip** — entries like
`../../etc/passwd` are stripped of traversal so a malicious archive can never
write outside the folder you picked.

## browser APIs used

- **Web Workers** — all zip/unzip runs off the main thread so the UI never freezes; bytes are moved with Transferables (zero-copy).
- **File System Access API** (`showDirectoryPicker` / `showSaveFilePicker`) — extract straight into a chosen folder; save the built archive with a real dialog. Falls back to blob downloads on Firefox/Safari.
- **File & Blob APIs + drag-and-drop** — ingest dropped files, deliver output.
- **Web Share API** — share a built archive from mobile.
- **Service Worker** (via `vite-plugin-pwa`) — works fully offline after first load.

## security / privacy model

**Protected**
- File contents and filenames — read, compressed/inflated, and written entirely in-browser. No network request carries your data.
- No cookies, no fingerprinting, no third-party fonts. The only analytics is Cloudflare Web Analytics — anonymous, cookie-less page-view counts; no personal data, no cross-site tracking.
- Extraction paths are sanitised against Zip-Slip traversal.

**Not protected**
- This is not encryption. A `.zip` you create is readable by anyone you send it to — use [sealbox](https://sealbox.benrichardson.dev) if you need a password.
- Standard ZIP stores filenames and modification times in cleartext inside the archive — that's the format, not a zipsafe choice.

**Trust model**
- The static site bundle served by GitHub Pages (hash-pinned at deploy).
- The TLS chain between you and GitHub Pages for the first page load.
- After first load a Service Worker serves everything locally — no further network needed.
- No third-party servers, trackers, or CDNs touch your files — the only outbound request is the cookie-less Cloudflare Web Analytics beacon (anonymous page-view counts).

## stack

- Vite 6 + vanilla TypeScript
- [`fflate`](https://github.com/101arrowz/fflate) — the ZIP engine (DEFLATE + container)
- Vitest for unit tests (35 tests: round-trips, Zip-Slip sanitisation, tree building, formatting)
- GitHub Pages for hosting, deployed via GitHub Actions

No runtime dependencies beyond `fflate`. No cookies, no fingerprinting, no
third-party fonts. The only analytics is Cloudflare Web Analytics — anonymous,
cookie-less page-view counts; no personal data, no cross-site tracking.

## local development

```bash
npm install
npm run dev      # vite dev server on :5173
npm test         # run vitest suite
npm run build    # produce dist/ for deploy
npm run preview  # serve dist/ locally
```

## deploying

A push to `main` triggers `.github/workflows/deploy.yml`, which runs tests,
builds, and deploys `dist/` to GitHub Pages. The custom domain is set via
`public/CNAME` — point a `CNAME` DNS record for `zipsafe.benrichardson.dev` at
`ben-gy.github.io`.

## license

[GNU Affero General Public License v3.0 or later](./LICENSE), with an attribution
requirement added under section 7(b) — see
[ADDITIONAL-TERMS.md](./ADDITIONAL-TERMS.md).

In short: you may run, modify, redistribute and even sell this, but if you
distribute it — or run a modified version where other people can reach it — you
have to publish your source under the same licence and keep the attribution. A
separate commercial licence without those obligations is available on request:
<hi@ben.gy>.

Third-party components keep their own licences — see
[THIRD-PARTY-NOTICES.md](./THIRD-PARTY-NOTICES.md).
