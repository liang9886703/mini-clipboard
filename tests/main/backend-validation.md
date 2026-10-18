# Backend validation / integration handoff

Implemented only `electron/**`, `native/**`, `scripts/build-native.mjs`, `tests/main/**`. No commits, dependency installs, source UI edits, package/config/contract edits, or publishing.

## Executed

- `node scripts/build-native.mjs` — compiled the real arm64 Swift/AppKit helper successfully.
- `node node_modules/vitest/vitest.mjs run tests/main` — **7 files, 22 tests passed**.
- `node tests/main/electron-smoke.mjs` — **passed in actual Electron 44.9.0 / Node 24.22.0**. Verified sandbox preload, empty production SQLite, real IPC CRUD/JSON rejection, actual user File drop path resolution, managed PNG protocol after deleting original, embedded-asset JSON export and hide action. Clipboard was **not modified** by this smoke. This uses an ephemeral loopback HTML fixture to isolate the real backend from the concurrently developed UI.
- Native integration tests use an isolated named NSPasteboard; they actually write/read file URLs and compare changeCount, verify no text field, and reject invalid JSON, symlinks, directories, relative paths, and excessive stdin without changing pasteboard count.

## Vertical RED → GREEN evidence

Each implementation slice was preceded by a run showing its expected failure, followed by the full main suite passing. Representative actual RED outputs:

1. SQLite persistence: `expected undefined to be type of 'function'` (Store absent) → empty DB / insert / reopen pass.
2. Validation: `expected undefined to be 1048576` → explicit 1 MiB text / invalid edited JSON rejection.
3. Settings / retention: `db.updateSettings is not a function` → persisted settings and archive-preserving pruning pass.
4. Managed files: `db.importFiles is not a function` → original-independent hashed assets, atomic rejection and deletion pass.
5. Image protocol: `db.createImage is not a function` → image preview and traversal/wrong-origin/query/hash rejection pass.
6. Native helper: binary absent → compiled helper; first integration also caught EOF returning nil (write-files exited 1), fixed and reran green.
7. Monitor: CaptureMonitor absent; then `monitor.setEnabled is not a function` → serialized A→B→A, own-copy suppression, pause/resume baseline and error recovery pass.
8. Backend: ClipboardBackend absent; then `b.captureNow is not a function`, `b.start is not a function` → actual Store-connected capture/copy, binary handling and resilient background timer pass.
9. Main / preload: implementation files absent → secure window, typed IPC surface, exact main-frame sender validation and lifecycle pass.
10. Network isolation: request filter absent → remote/file-path confinement pass, then actual main wiring test failed for absent filter and passed after connection.
11. Retention regression: unarchive returned 3 records instead of limit 2 → transactional prune and orphan cleanup pass; lowering settings limit also RED on orphan bytes, then GREEN.
12. Unicode metadata: generated title measured 250 bytes / imported filename 214 bytes against 200-byte bound → Unicode-safe truncation pass.
13. Opaque-origin workers: blob:null worker denied in file renderer → allowed only for trusted local-file renderer, remote blob remains denied.
14. Real UI integration sends `title: undefined` when a new clip has no title: RED was `标题（200 字节）超出限制` → optional undefined fields now mean absent, preserving defaults/previous values. Actual Electron IPC smoke also exercises this shape.
15. CSS `image-set("//remote/image.png" 1x)` initially passed URL validation (RED: expected function to throw) → resource-producing image/worklet functions now rejected too, independently of the network request filter.

## UI-facing limits and behavior

- Text: **1 MiB UTF-8 bytes**, title: **200 UTF-8 bytes**.
- Each imported file or image: **20 MiB**, clipboard image also capped at **40 million pixels** before PNG allocation.
- Import batch: **1–32 ordinary files**, total **100 MiB**. Symlinks and directories rejected; whole batch is validated before committing records.
- Tags: up to **20**, each nonempty / at most **40 UTF-8 bytes**.
- History default **300 unarchived**, accepted **1–10000**; archived records survive pruning.
- Custom CSS: at most **64 KiB**, static local rules only; URLs/imports/escapes/comments/execution primitives rejected.
- Default shortcut: `Alt+Space`. A conflict is returned as `runtime.shortcutRegistered=false` (not silently accepted).
- Capture errors are safe generic messages in `runtime.captureError`; recovered reads clear the error. Missing helper yields `nativeFiles=false` and a visible capture read error, rather than pretending file capture works.
- `captureNow` intentionally does not bypass a paused capture setting. Startup and resume set a baseline; background polling never captures an existing startup/paused clipboard.
- `copyClip` copies only (no paste/Accessibility), hides if hideOnCopy=true; own copy refreshes native changeCount baseline inside the serialized queue.
- Files copy native URLs to managed files; images copy via Electron nativeImage. Actual text/image/general-pasteboard copy semantics are covered at the OS adapter boundary plus native isolated-board integration; the smoke deliberately does not overwrite the user's general clipboard.

## Native interface / packaging

- `native/bin/clipboard-files snapshot` → `{changeCount, formats, filePaths, concealed}`; never emits text.
- `native/bin/clipboard-files write-files` ← JSON absolute-path array on stdin (128 KiB bound).
- Development binary: `<appPath>/native/bin/clipboard-files`.
- Packaged binary: `<process.resourcesPath>/native/clipboard-files` (matches parent's extraResources mapping).
- Native tests can set `XIAOXIAO_TEST_MODE=1` and `XIAOXIAO_TEST_PASTEBOARD=xiaoxiao-tests-…` for isolation; normal app always uses general pasteboard.
- Database defaults to Electron userData; `XIAOXIAO_DATA_DIR` overrides it. No seed records.
- Export is a **self-contained version-1 JSON archive**, including unique managed assets as base64, not a misleading original-path-only export. It removes machine-local filePaths/previewUrl from exported items, streams assets one at a time, writes atomically with restrictive file mode, and warns about sensitive contents in the save dialog.

## Remaining integration scope

Parent still owns production Vue/Monaco UI, packaging/notarization/release and full production-window acceptance. No packaged `.app` build was run by this backend worker. Real production renderer resource/worker loading should be included in the parent's smoke; filter permits dist files, confined image protocol, local data/blob workers (including opaque file-origin blob:null), and loopback dev server only.
