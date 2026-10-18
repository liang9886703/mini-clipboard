// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import App from '../../src/App.vue';
import { bridge, state } from './fixtures';
const wrappers: ReturnType<typeof mount>[] = [];
afterEach(() => { wrappers.splice(0).forEach(w => w.unmount()); delete (window as Partial<Window>).xiaoxiao; });
async function open() { const initial = state(); initial.runtime.shortcutRegistered = false; initial.runtime.captureError = '读取剪切板失败'; const b = bridge(initial); window.xiaoxiao = b.api; const w = mount(App, { attachTo: document.body }); wrappers.push(w); await flushPromises(); await w.get('[data-testid="settings-tab"]').trigger('click'); return { w, b, initial }; }
describe('real native settings', () => {
  it('shows actual runtime/shortcut/capture status and calls real pause, copy behavior, export and folder actions', async () => {
    const { w, b } = await open(); expect(w.text()).toContain('darwin'); expect(w.text()).toContain('/local/data'); expect(w.text()).toContain('0.1.0'); expect(w.text()).toContain('未注册'); expect(w.text()).toContain('读取剪切板失败');
    await w.get('[data-testid="capture-toggle"]').trigger('click'); await flushPromises(); expect(b.api.updateSettings).toHaveBeenCalledWith({ captureEnabled: false });
    await w.get('input[aria-label="复制后收起小窗"]').setValue(true); await flushPromises(); expect(b.api.updateSettings).toHaveBeenCalledWith({ hideOnCopy: true });
    await w.get('button[data-testid="open-data"]').trigger('click'); await w.get('button[data-testid="export-data"]').trigger('click'); await flushPromises(); expect(b.api.openDataFolder).toHaveBeenCalledOnce(); expect(b.api.exportData).toHaveBeenCalledOnce(); expect(w.text()).toContain('/export.json');
  });
  it('rejects unsafe CSS and only applies safe CSS from authoritative native response', async () => {
    const { w, b, initial } = await open();
    await w.get('textarea[aria-label="自定义 CSS"]').setValue('@import "https://evil";'); await w.get('[data-testid="apply-css"]').trigger('click'); await flushPromises(); expect(b.api.updateSettings).not.toHaveBeenCalled(); expect(w.text()).toContain('不允许');
    const css = '.window { --accent: #667744; }'; await w.get('textarea[aria-label="自定义 CSS"]').setValue(css);
    vi.mocked(b.api.updateSettings).mockResolvedValueOnce({ ...initial, settings: { ...initial.settings, customCss: css } });
    await w.get('[data-testid="apply-css"]').trigger('click'); await flushPromises();
    expect(b.api.updateSettings).toHaveBeenCalledWith({ customCss: css }); expect(document.getElementById('xiaoxiao-custom-css')?.textContent).toBe(css);
    await w.get('[data-testid="reset-css"]').trigger('click'); await flushPromises(); expect(b.api.updateSettings).toHaveBeenCalledWith({ customCss: '' });
  });
});
