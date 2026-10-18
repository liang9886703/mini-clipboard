import { vi } from 'vitest';
import type { AppState, ClipItem, ClipboardApi } from '../../shared/contract';
export const clip = (id = 'one', patch: Partial<ClipItem> = {}): ClipItem => ({ id, type: 'text', title: '小想法', text: '先留住一点灵感。', tags: [], archived: false, createdAt: 1, updatedAt: 1, source: '本地添加', ...patch });
export const state = (items: ClipItem[] = []): AppState => ({ items, settings: { captureEnabled: true, shortcut: 'Alt+Space', customCss: '', historyLimit: 500, hideOnCopy: false }, runtime: { platform: 'darwin', appVersion: '0.1.0', dataDir: '/local/data', shortcutRegistered: true, nativeFiles: true } });
export function bridge(initial = state()) {
  let push = (_state: AppState) => {};
  let shown = () => {};
  const unsubscribe = vi.fn(), unsubscribeShown = vi.fn();
  const api: ClipboardApi = {
    getState: vi.fn(async () => initial), createClip: vi.fn(async () => initial), updateClip: vi.fn(async () => initial), deleteClip: vi.fn(async () => initial), copyClip: vi.fn(async () => ({ ok: true, message: '已复制' })), importFiles: vi.fn(async () => initial), importDropped: vi.fn(async () => initial), captureNow: vi.fn(async () => initial), updateSettings: vi.fn(async () => initial), exportData: vi.fn(async () => ({ canceled: false, path: '/export.json' })), openDataFolder: vi.fn(async () => {}), windowAction: vi.fn(async () => {}),
    onStateChanged: vi.fn(callback => { push = callback; return unsubscribe; }), onWindowShown: vi.fn(callback => { shown = callback; return unsubscribeShown; }),
  };
  return { api, push: (next: AppState) => push(next), shown: () => shown(), unsubscribe, unsubscribeShown };
}
