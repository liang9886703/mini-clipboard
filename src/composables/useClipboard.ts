import { onMounted, onUnmounted, shallowReadonly, shallowRef } from 'vue';
import type { AppState, ClipboardApi, UpdateClipInput } from '../../shared/contract';

function assertState(value: AppState): void {
  if (!value || !Array.isArray(value.items) || !value.settings || !value.runtime ||
      typeof value.settings.captureEnabled !== 'boolean' || typeof value.settings.customCss !== 'string' ||
      typeof value.settings.shortcut !== 'string' || typeof value.settings.hideOnCopy !== 'boolean' ||
      !Number.isInteger(value.settings.historyLimit) || value.settings.historyLimit < 1 ||
      typeof value.runtime.platform !== 'string' || typeof value.runtime.appVersion !== 'string' ||
      typeof value.runtime.dataDir !== 'string' || typeof value.runtime.shortcutRegistered !== 'boolean' ||
      typeof value.runtime.nativeFiles !== 'boolean' ||
      value.items.some(item => !item || typeof item.id !== 'string' || typeof item.text !== 'string' ||
        typeof item.title !== 'string' || !Array.isArray(item.tags) || !item.tags.every(tag => typeof tag === 'string') ||
        !['text', 'code', 'markdown', 'config', 'image', 'file'].includes(item.type) ||
        typeof item.archived !== 'boolean' || typeof item.source !== 'string' ||
        !Number.isFinite(item.createdAt) || !Number.isFinite(item.updatedAt)) ||
      new Set(value.items.map(item => item.id)).size !== value.items.length) {
    throw new Error('桌面服务返回了无效状态，请重新打开应用。');
  }
}
export function useClipboard(api: ClipboardApi | undefined = window.xiaoxiao) {
  const state = shallowRef<AppState | null>(null);
  const error = shallowRef('');
  const toast = shallowRef('');
  const busy = shallowRef(false);
  const focusRequest = shallowRef(0);
  let disposed = false;
  let pushVersion = 0;
  let pending = 0;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let unsubscribe: (() => void) | undefined;
  let unsubscribeShown: (() => void) | undefined;
  function notify(message: string) {
    if (disposed) return;
    toast.value = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.value = ''; }, 4000);
  }
  function accept(next: AppState) {
    assertState(next);
    if (!disposed) { state.value = next; error.value = ''; }
  }
  async function run(operation: (native: ClipboardApi) => Promise<unknown>, success = ''): Promise<boolean> {
    if (!api) { notify('仅桌面版可用：未连接本地剪切板服务。'); return false; }
    pending++; busy.value = true;
    try {
      await operation(api);
      if (success) notify(success);
      return true;
    } catch (reason) {
      notify(reason instanceof Error ? reason.message : '操作失败，请重试。');
      return false;
    } finally { pending--; if (!disposed) busy.value = pending > 0; }
  }
  const mutate = (operation: (native: ClipboardApi) => Promise<AppState>, success = '') =>
    run(async native => accept(await operation(native)), success);
  const update = (id: string, patch: UpdateClipInput) => mutate(native => native.updateClip(id, patch));
  const copy = (id: string) => run(async native => {
    const result = await native.copyClip(id);
    if (!result.ok) throw new Error(result.message || '复制失败。');
    notify(result.message || '已复制。');
  });
  onMounted(async () => {
    if (!api) { error.value = '请在桌面版打开小小剪切板；此页面未连接本地服务。'; return; }
    try {
      unsubscribe = api.onStateChanged(next => {
        pushVersion++;
        try { accept(next); } catch (reason) { error.value = (reason as Error).message; }
      });
      unsubscribeShown = api.onWindowShown(() => { if (!disposed) focusRequest.value++; });
      const version = pushVersion;
      const initial = await api.getState();
      if (!disposed && pushVersion === version) accept(initial);
    } catch (reason) { if (!disposed) error.value = reason instanceof Error ? reason.message : '无法连接桌面服务。'; }
  });
  onUnmounted(() => { disposed = true; unsubscribe?.(); unsubscribeShown?.(); clearTimeout(toastTimer); });
  return { state: shallowReadonly(state), error: shallowReadonly(error), toast: shallowReadonly(toast), busy: shallowReadonly(busy), focusRequest: shallowReadonly(focusRequest), notify, run, mutate, update, copy };
}
