import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { createRequire } from 'node:module';
import { mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, dirname, resolve } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, '..');
const scratch = '/Users/songkuakua/.hermes/profiles/sakura_futaba/cache/scratch';
const output = process.env.XIAOXIAO_QA_OUTPUT || '/Users/songkuakua/code/xiao-xiao-clipboard/desktop/qa';
await mkdir(scratch, { recursive: true });
await mkdir(output, { recursive: true });
const runDir = await mkdtemp(join(scratch, 'xiaoxiao-electron-'));
const dataDir = join(runDir, 'data');
const fixtureDir = join(runDir, 'fixtures');
await mkdir(fixtureDir, { recursive: true });
const suffix = process.env.XIAOXIAO_EXECUTABLE ? 'packaged' : 'development';
const executablePath = process.env.XIAOXIAO_EXECUTABLE || require('electron');
const helper = process.env.XIAOXIAO_EXECUTABLE
  ? resolve(dirname(executablePath), '..', 'Resources', 'native', 'clipboard-files')
  : join(root, 'native', 'bin', 'clipboard-files');
const nonce = Date.now().toString(36);
const marker = name => `xiaoxiao-e2e-${nonce}-${name}`;
const checks = [];
let app;
let page;
let original;
let originalFiles = [];
let fatal;
const errors = [];
const env = { ...process.env, XIAOXIAO_DATA_DIR: dataDir, XIAOXIAO_TEST_MODE: '1' };
delete env.ELECTRON_RUN_AS_NODE;
delete env.VITE_DEV_SERVER_URL;

function check(name, condition, message = name) {
  assert.ok(condition, message);
  checks.push({ name, passed: true });
}
async function launch() {
  app = await electron.launch({
    executablePath, args: process.env.XIAOXIAO_EXECUTABLE ? [] : ['.'], cwd: root,
    env, timeout: 60000,
  });
  page = await app.firstWindow({ timeout: 30000 });
  page.on('pageerror', error => errors.push(error.message));
  await page.waitForFunction(() => Boolean(window.xiaoxiao), { timeout: 20000 });
  await page.waitForFunction(() => document.querySelector('[data-testid="workspace"]') || document.body.textContent.includes('小小剪切板'));
}
const api = (method, ...args) => page.evaluate(({ method, args }) => window.xiaoxiao[method](...args), { method, args });
async function waitText(text) {
  await page.waitForFunction(async text => (await window.xiaoxiao.getState()).items.some(item => item.text === text), text, { timeout: 15000 });
  return (await api('getState')).items.find(item => item.text === text);
}
async function setClipboardText(text) { await app.evaluate(({ clipboard }, text) => clipboard.writeText(text), text); }
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

try {
  await launch();
  let state = await api('getState');
  check('empty isolated production repository (no demo seeds)', state.items.length === 0);
  check('macOS runtime', state.runtime.platform === 'darwin');
  check('native file helper is available', state.runtime.nativeFiles === true);
  check('global hotkey registered', state.runtime.shortcutRegistered === true);
  check('node integration disabled', await page.evaluate(() => typeof window.require === 'undefined'));
  check('renderer cannot invoke arbitrary IPC', await page.evaluate(() => !window.xiaoxiao.invoke && !window.xiaoxiao.send));
  const preferences = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences());
  check('sandbox and context isolation enabled', preferences.sandbox && preferences.contextIsolation && !preferences.nodeIntegration);

  // Keep the pre-existing clipboard only in process memory, never in logs or a test DB.
  original = await app.evaluate(({ clipboard }) => ({ text: clipboard.readText(), html: clipboard.readHTML(), rtf: clipboard.readRTF(), image: clipboard.readImage().toDataURL() }));
  try { originalFiles = JSON.parse(execFileSync(helper, ['snapshot'], { encoding: 'utf8', timeout: 10000 })).filePaths || []; } catch { /* no prior files */ }

  const text = marker('capture');
  await setClipboardText(text);
  const captured = await waitText(text);
  check('real system text clipboard capture', captured.type === 'text');
  const copied = await api('copyClip', captured.id);
  check('copy action reports success', copied.ok === true);
  const actualCopy = await app.evaluate(({ clipboard }) => clipboard.readText());
  check('real system clipboard copy round trip', actualCopy === text);
  await delay(900);
  check('own copy does not duplicate history', (await api('getState')).items.filter(i => i.text === text).length === 1);

  state = await api('updateClip', captured.id, { archived: true, tags: ['验证', '工作'], title: '验收记录' });
  check('archive and tags update', state.items.find(i => i.id === captured.id).archived && state.items.find(i => i.id === captured.id).tags.length === 2);
  const edited = marker('edited');
  state = await api('updateClip', captured.id, { text: edited });
  check('text edit persisted in repository', state.items.find(i => i.id === captured.id).text === edited);

  for (const [type, value] of [['code', 'const answer = 42;'], ['markdown', '# 一条测试笔记\n- 本地保存'], ['config', '{"enabled":true}']]) {
    state = await api('createClip', { type, title: marker(type), text: value, tags: ['验证'] });
    check(`${type} record creation`, state.items.some(i => i.type === type && i.text === value));
  }
  let invalidRejected = false;
  try { await api('createClip', { type: 'config', text: '{invalid-json' }); } catch { invalidRejected = true; }
  check('invalid JSON is rejected', invalidRejected);

  await api('updateSettings', { captureEnabled: false });
  const paused = marker('paused');
  await setClipboardText(paused);
  await delay(1000);
  check('pause stops capture', !(await api('getState')).items.some(i => i.text === paused));
  await api('updateSettings', { captureEnabled: true });
  await delay(800);
  check('resume does not harvest paused clipboard', !(await api('getState')).items.some(i => i.text === paused));
  await setClipboardText(marker('resumed'));
  check('capture resumes', Boolean(await waitText(marker('resumed'))));

  await api('windowAction', 'hide');
  check('window hides without quitting', await app.evaluate(({ BrowserWindow }) => !BrowserWindow.getAllWindows()[0].isVisible()));
  await setClipboardText(marker('hidden'));
  check('hidden window continues capture', Boolean(await waitText(marker('hidden'))));
  await app.evaluate(({ BrowserWindow }) => { const win = BrowserWindow.getAllWindows()[0]; win.show(); win.focus(); });

  const file = join(fixtureDir, '验收文件.txt');
  const image = join(fixtureDir, '验收图片.png');
  await writeFile(file, 'xiaoxiao local clipboard test\n');
  await writeFile(image, await readFile(join(root, 'assets', 'app-icon.png')));
  await app.evaluate(({ dialog }, paths) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: paths }); }, [file, image]);
  state = await api('importFiles');
  const importedFile = state.items.find(i => i.type === 'file' && (i.assetName === '验收文件.txt' || i.title.includes('验收文件')));
  const importedImage = state.items.find(i => i.type === 'image' && (i.assetName === '验收图片.png' || i.title.includes('验收图片')));
  check('native file import', Boolean(importedFile));
  check('native image import', Boolean(importedImage));
  check('files are managed independently of original paths', importedFile.filePaths?.length > 0 && importedFile.filePaths.every(p => p.startsWith(dataDir) && p !== file));
  check('image preview uses confined app protocol', importedImage.previewUrl?.startsWith('xiaoxiao-asset:'));
  const preview = await page.evaluate(async url => { const response = await fetch(url); return { ok: response.ok, bytes: (await response.arrayBuffer()).byteLength }; }, importedImage.previewUrl);
  check('image protocol serves real bytes', preview.ok && preview.bytes > 0);
  const fileCopy = await api('copyClip', importedFile.id);
  check('native Finder file clipboard copy', fileCopy.ok === true);
  const nativeSnapshot = JSON.parse(execFileSync(helper, ['snapshot'], { encoding: 'utf8', timeout: 10000 }));
  check('pasteboard contains managed file URL', nativeSnapshot.filePaths?.some(p => importedFile.filePaths.includes(p)));

  await app.evaluate(({ clipboard, nativeImage }, imagePath) => clipboard.writeImage(nativeImage.createFromPath(imagePath)), image);
  await page.waitForFunction(async () => (await window.xiaoxiao.getState()).items.filter(i => i.type === 'image').length > 0, undefined, { timeout: 10000 });
  check('image capture does not crash monitor', !(await api('getState')).runtime.captureError);

  const search = page.locator('[data-testid="search"]');
  if (await search.count()) {
    await search.fill(edited);
    await page.waitForTimeout(100);
    check('renderer search renders matched content', (await page.locator('body').textContent()).includes(edited));
    await search.fill('no-match-'+nonce);
    await page.waitForTimeout(100);
    check('renderer search hides unmatched record', !(await page.locator('body').textContent()).includes(edited));
    await search.fill('');
  }
  await page.screenshot({ path: join(output, `${suffix}-window.png`) });
  check('no renderer runtime errors', errors.length === 0, errors.join('\n'));
  const durableId = captured.id;
  await app.close(); app = undefined;
  await launch();
  state = await api('getState');
  const durable = state.items.find(i => i.id === durableId);
  check('SQLite restart persistence', durable?.text === edited && durable.archived && durable.tags.includes('工作'));
  check('test data root preserved after restart', state.runtime.dataDir === dataDir);
  await page.screenshot({ path: join(output, `${suffix}-restart.png`) });
} catch (error) {
  fatal = { message: error.message, stack: error.stack };
  try { await page?.screenshot({ path: join(output, `${suffix}-failure.png`) }); } catch { /* may have failed before window creation */ }
} finally {
  // Quit the isolated app before restoring the clipboard, so no private clipboard value can enter test history.
  try {
    if (app && original) {
      await api('updateSettings', { captureEnabled: false }).catch(() => {});
      await app.evaluate(({ clipboard, nativeImage }, saved) => {
        const values = { text: saved.text, html: saved.html, rtf: saved.rtf };
        if (saved.image && saved.image !== 'data:image/png;base64,') values.image = nativeImage.createFromDataURL(saved.image);
        clipboard.write(values);
      }, original);
    }
  } catch { /* app may have exited */ }
  try { await app?.close(); } catch { /* already closed */ }
  if (originalFiles.length) {
    try { spawnSync(helper, ['write-files'], { input: JSON.stringify(originalFiles), encoding: 'utf8', timeout: 10000 }); } catch { /* preserve other formats when native files unavailable */ }
  }
  const report = { mode: suffix, executablePath, isolatedDataDir: dataDir, passed: checks.filter(i => i.passed).length, checks, rendererErrors: errors, fatal: fatal || null };
  await writeFile(join(output, `${suffix}-results.json`), JSON.stringify(report, null, 2)+'\n');
  console.log(JSON.stringify({ mode: suffix, passed: report.passed, fatal: fatal?.message || null, report: join(output, `${suffix}-results.json`) }));
  if (fatal) process.exitCode = 1;
}
