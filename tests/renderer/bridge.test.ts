// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import { mount, flushPromises } from '@vue/test-utils';
import { useClipboard } from '../../src/composables/useClipboard';
import { bridge, clip, state } from './fixtures';
import type { AppState } from '../../shared/contract';
const mounts: ReturnType<typeof mount>[] = [];
afterEach(() => { mounts.splice(0).forEach(w => w.unmount()); vi.restoreAllMocks(); });
function setup(api?: ReturnType<typeof bridge>['api']) {
  let store!: ReturnType<typeof useClipboard>;
  const wrapper = mount(defineComponent({ setup() { store = useClipboard(api); return () => null; } }));
  mounts.push(wrapper); return { store, wrapper };
}
describe('native state owner', () => {
  it('shows an honest desktop-only error without preload instead of seeds', async () => {
    const { store } = setup(); await flushPromises();
    expect(store.state.value).toBeNull(); expect(store.error.value).toContain('桌面');
  });
  it('rejects invalid preload state rather than showing invented history', async () => {
    const b = bridge(); vi.mocked(b.api.getState).mockResolvedValue({ items: [] } as unknown as AppState);
    const { store } = setup(b.api); await flushPromises();
    expect(store.state.value).toBeNull(); expect(store.error.value).toContain('状态');
  });
  it('rejects malformed clip types before rendering and rejects incomplete runtime/settings', async () => {
    for (const invalid of [
      state([clip('one', { type: 'unknown' as never })]),
      { ...state(), runtime: { platform: 'darwin' } },
      { ...state(), settings: { ...state().settings, hideOnCopy: 'yes' } },
    ]) {
      const b = bridge(); vi.mocked(b.api.getState).mockResolvedValue(invalid as AppState);
      const { store, wrapper } = setup(b.api); await flushPromises();
      expect(store.state.value).toBeNull(); expect(store.error.value).toContain('状态');
      wrapper.unmount(); mounts.pop();
    }
  });
  it('subscribes before initial load, protects pushed state from late initial response and unsubscribes', async () => {
    const b = bridge(); let resolve!: (value: AppState) => void;
    vi.mocked(b.api.getState).mockImplementation(() => new Promise(done => { resolve = done; }));
    const { store, wrapper } = setup(b.api);
    b.push(state([clip()])); resolve(state()); await flushPromises();
    expect(store.state.value?.items).toHaveLength(1);
    b.shown(); expect(store.focusRequest.value).toBe(1);
    wrapper.unmount(); expect(b.unsubscribe).toHaveBeenCalledOnce(); expect(b.unsubscribeShown).toHaveBeenCalledOnce(); mounts.pop();
  });
  it('awaits authoritative mutation result and keeps prior data on rejection', async () => {
    const b = bridge(state([clip()])); const { store } = setup(b.api); await flushPromises();
    let resolve!: (value: AppState) => void;
    vi.mocked(b.api.updateClip).mockImplementationOnce(() => new Promise(done => { resolve = done; }));
    const request = store.update('one', { archived: true });
    expect(store.state.value?.items[0].archived).toBe(false); expect(store.busy.value).toBe(true);
    resolve(state([clip('one', { archived: true })])); await request;
    expect(store.state.value?.items[0].archived).toBe(true);
    vi.mocked(b.api.updateClip).mockRejectedValueOnce(new Error('磁盘只读'));
    expect(await store.update('one', { title: 'changed' })).toBe(false);
    expect(store.state.value?.items[0].title).toBe('小想法'); expect(store.toast.value).toContain('磁盘只读');
  });
  it('uses native copy result for files and reports a rejected copy', async () => {
    const b = bridge(state([clip('file', { type: 'file' })])); const { store } = setup(b.api); await flushPromises();
    vi.mocked(b.api.copyClip).mockResolvedValueOnce({ ok: false, message: '原文件不存在' });
    expect(await store.copy('file')).toBe(false); expect(b.api.copyClip).toHaveBeenCalledWith('file'); expect(store.toast.value).toContain('原文件不存在');
  });
});
