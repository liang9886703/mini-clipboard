// Real Chromium renderer smoke with an explicitly injected test-only preload fixture.
// Start `vite preview --host 127.0.0.1 --port 4177 --strictPort` after vite build.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const errors = [];
const page = await browser.newPage({ viewport: { width: 448, height: 640 }, deviceScaleFactor: 2 });
page.on('pageerror', error => errors.push(error.message));
page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
try {
  const base = process.env.RENDERER_URL || 'http://127.0.0.1:4177';
  await page.route('**/favicon.ico', route => route.fulfill({ status: 204 }));
  await page.goto(base);
  await page.getByRole('alert').filter({ hasText: '桌面' }).waitFor();
  assert.equal(await page.getByTestId('clip-row').count(), 0);
  await page.addInitScript(() => {
    const make = (id, type, text, patch = {}) => ({ id, type, text, title: id, tags: [], archived: false, createdAt: Date.now(), updatedAt: Date.now(), source: '本地添加', ...patch });
    const state = {
      items: [make('想法', 'text', '想法不用急着变成计划。\n先留在这里，等下一次想起。'), make('代码', 'code', 'const saved = clips.filter(clip => clip.archived);\nreturn saved.sort((a, b) => b.updatedAt - a.updatedAt);', { archived: true }), make('Markdown', 'markdown', '# 留住一点灵感\n- 小窗，不要管理后台\n- 内容先行，其他的藏起来'), make('JSON', 'config', '{\n  "window": "small",\n  "platform": "macOS"\n}'), make('链接', 'text', 'https://developer.apple.com/design/human-interface-guidelines'), make('交互草稿.pdf', 'file', '', { assetName: '交互草稿.pdf' })],
      settings: { captureEnabled: true, shortcut: 'Alt+Space', customCss: '', historyLimit: 300, hideOnCopy: false },
      runtime: { platform: 'darwin', appVersion: '0.1.0', dataDir: '/test-only/clipboard', shortcutRegistered: true, nativeFiles: true },
    };
    const calls = window.__nativeCalls = []; let push;
    window.xiaoxiao = {
      getState: async () => state,
      onStateChanged: callback => { push = callback; return () => {}; }, onWindowShown: () => () => {},
      createClip: async input => { calls.push(['createClip', input]); state.items.unshift(make(`new-${state.items.length}`, input.type, input.text, { title: input.title || input.text.slice(0, 30), tags: input.tags || [] })); push?.(structuredClone(state)); return structuredClone(state); },
      updateClip: async (id, patch) => { calls.push(['updateClip', id, patch]); Object.assign(state.items.find(item => item.id === id), patch); push?.(structuredClone(state)); return structuredClone(state); },
      copyClip: async id => { calls.push(['copyClip', id]); return { ok: true, message: '已复制' }; },
      deleteClip: async id => { state.items = state.items.filter(item => item.id !== id); return structuredClone(state); },
      importFiles: async () => structuredClone(state), importDropped: async () => structuredClone(state), captureNow: async () => structuredClone(state),
      updateSettings: async patch => { Object.assign(state.settings, patch); return structuredClone(state); },
      exportData: async () => ({ canceled: true }), openDataFolder: async () => {}, windowAction: async action => calls.push(['windowAction', action]),
    };
  });
  await page.reload(); await page.getByTestId('clip-row').first().waitFor();
  assert.equal(await page.getByTestId('clip-row').count(), 6);
  const dimensions = await page.getByTestId('workspace').boundingBox(); assert.equal(dimensions.width, 448); assert.equal(dimensions.height, 640);
  await mkdir('tests/renderer/artifacts', { recursive: true });
  await page.screenshot({ path: 'tests/renderer/artifacts/candy-window.png' });
  await page.getByTestId('search').fill('小窗'); assert.equal(await page.getByTestId('clip-row').count(), 1);
  await page.getByTestId('search').press('Escape');
  await page.getByRole('button', { name: '添加内容', exact: true }).click();
  await page.locator('.monaco-editor textarea').waitFor();
  await page.screenshot({ path: 'tests/renderer/artifacts/candy-editor.png' });
  await page.locator('.monaco-editor').click({ position: { x: 100, y: 30 } }); await page.keyboard.type('a real editor draft');
  await page.getByTestId('save-clip').click(); await page.getByRole('dialog').waitFor({ state: 'hidden' });
  const calls = await page.evaluate(() => window.__nativeCalls);
  assert.ok(calls.some(([method, value]) => method === 'createClip' && value.text === 'a real editor draft'));
  await page.getByRole('button', { name: '添加内容', exact: true }).click();
  const jsonWorker = page.waitForEvent('worker', { predicate: worker => worker.url().includes('json.worker'), timeout: 15000 });
  await page.getByLabel('内容类型', { exact: true }).selectOption('config');
  await page.locator('.monaco-editor').click({ position: { x: 100, y: 30 } });
  await page.keyboard.type('{"ok":true}');
  await jsonWorker;
  await page.getByTestId('save-clip').click(); await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.getByTestId('settings-tab').click();
  await page.getByTestId('capture-toggle').click();
  await page.screenshot({ path: 'tests/renderer/artifacts/candy-settings.png' });
  assert.deepEqual(errors, [], `Browser errors: ${errors.join('\n')}`);
  console.log(JSON.stringify({ ok: true, viewport: dimensions, rows: 6, monacoRealInput: true, jsonWorkerStarted: true, nativeCreateFixtureCall: true, browserErrors: errors }, null, 2));
} catch (error) {
  console.error(JSON.stringify({ errors, nativeCalls: await page.evaluate(() => window.__nativeCalls), dialogText: await page.getByRole('dialog').textContent().catch(() => ''), textareas: await page.locator('textarea').evaluateAll(nodes => nodes.map(node => ({ value: node.value, label: node.getAttribute('aria-label') }))) }, null, 2));
  await page.screenshot({ path: 'tests/renderer/artifacts/candy-failure.png' });
  throw error;
} finally { await browser.close(); }
