# Renderer delivery and validation

## Boundaries

Only repository paths `src/**` and `tests/renderer/**` were authored. Root configs/package manifest/shared contract/electron/native/demo were not edited. Vite build generated the normal `dist` output. No installs, commits or publishing were performed.

`src/README.md` records the component map. All runtime data is from the exact `window.xiaoxiao` preload contract. Fixture history exists only in test files. Confirmed native limits are text 1 MiB UTF-8 and individual image/file 20 MiB.

## Executed RED → GREEN evidence

Every renderer slice was run with `node node_modules/vitest/vitest.mjs run tests/renderer` before its production implementation and again after implementation.

- Filtering: explicit RED assertion `expected ['a','b','c'] to deeply equal ['a']`; GREEN 1 test. Search title/body/tags, archive multi-tag AND, recent retains archived history.
- Validation: RED missing `src/domain/validation`; GREEN 4 total. Empty/UTF-8 size/JSON, safe local CSS, preview protocol.
- Native state composable: RED missing `useClipboard`; GREEN 9 total. Missing/invalid preload state, subscription race, cleanup, native copy/rejection and awaited authoritative mutations.
- Content-first list: RED missing `ClipList.vue`; GREEN 12 total. Six escaped types, no row metadata duplication, empty state, actual list-relative scroll adjustment.
- Workspace/header/actions: RED missing `App.vue`; GREEN 16 total. Native copy/archive/window traffic actions and removal confirmation.
- Editor + Monaco lifecycle: RED missing editor/Monaco SFCs; GREEN 20 total. Dirty drafts survive pushes, binary edit patch omits text, JSON validation, disposals.
- Composer integration: RED 4 failures (controls not opening editor and dropped file not forwarded); GREEN 24 total. Create/update native calls, rejection leaves draft open, explicit capture/native dialog, real File[] drop.
- Settings: RED 2 failures (missing runtime/settings controls); GREEN 26 total. Pause, hide-on-copy, runtime/error/shortcut status, native export/folder, safe CSS apply/reset.
- Keyboard: explicit RED selection `expected 'false' to be 'true'` and Esc `expected 'query' to be ''`; GREEN 31 total. Arrow selection, Enter, CmdD/E/F, Esc cascade, IME/button safety, show focus, focus trap/unsubscribe.
- Invalid-state hardening: explicit RED accepted `type:'unknown'` instead of null; GREEN 32 total. Runtime/settings/types validated before rendering.
- Additional four-format coverage brought total to 36 tests.
- Save-safety regression: explicit RED Monaco `updateOptions` call was `undefined` instead of `{readOnly:true}`; GREEN 36 total with native save locking editor read-only.

## Final outputs

`node node_modules/vitest/vitest.mjs run tests/renderer`

```
Test Files 10 passed (10)
Tests      36 passed (36)
Duration   795ms
```

`node node_modules/vite/bin/vite.js build`

```
1123 modules transformed; built in 381ms
editor.worker-BmdWdrHZ.js 303.77 kB
json.worker-DdeUAmHa.js   433.13 kB
```

Build succeeds. Monaco is lazy-loaded but its chunk is 2.74 MB (707.03 kB gzip), producing Vite's >500 kB warning; no warning suppression was added. Monaco 0.57 uses package-export paths `monaco-editor/editor/editor.api` and `languages/definitions/.../register`, not legacy `monaco-editor/esm/vs/...` paths.

`node tests/renderer/browser-check.mjs` against `vite preview --host 127.0.0.1 --port 4177 --strictPort` used installed Chrome with an explicitly injected test-only bridge fixture:

```json
{"ok":true,"viewport":{"x":0,"y":0,"width":448,"height":640},"rows":6,"monacoRealInput":true,"jsonWorkerStarted":true,"nativeCreateFixtureCall":true,"browserErrors":[]}
```

Verified missing-preload error/no sample fallback, actual desktop-sized layout, search, real Monaco input, JSON web worker startup, native-call-shaped create payload, settings update. Screenshots reviewed: `artifacts/candy-window.png`, `artifacts/candy-editor.png`, `artifacts/candy-settings.png`. Modern Monaco focuses native EditContext; browser test must click the editor rather than focus its hidden textarea.

## Integration blocker / remaining parent verification

`node node_modules/vue-tsc/bin/vue-tsc.js --noEmit` was executed twice and fails before source analysis:

```
ERR_PACKAGE_PATH_NOT_EXPORTED:
Package subpath './lib/tsc' is not defined by "exports"
in node_modules/typescript/package.json
```

Installed TypeScript 7.0.2 is incompatible with vue-tsc 3.3.13's TypeScript JS compiler API lookup. No dependencies were changed or config weakened. Parent must resolve the toolchain and rerun strict Vue typechecking.

Real Electron/preload/OS clipboard integration (native file copy, menu bar shortcut, persistent SQLite, protocol assets and file-origin workers) remains the parent/backend smoke scope. Chromium fixture checks are not represented as native OS verification. This worker did not launch a competing Electron application or touch the user's system clipboard.

Stable hooks: `data-testid="workspace|search|recent-tab|archive-tab|settings-tab|clip-row|save-clip|confirm-delete|capture-toggle|apply-css|reset-css|open-data|export-data"`; rows have `data-clip-id`.
