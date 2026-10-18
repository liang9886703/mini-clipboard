// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import App from '../../src/App.vue';
import { bridge, clip, state } from './fixtures';
const wrappers: ReturnType<typeof mount>[] = [];
afterEach(() => { wrappers.splice(0).forEach(w => w.unmount()); delete (window as Partial<Window>).xiaoxiao; });
const open = async (b = bridge(state([clip()]))) => { window.xiaoxiao = b.api; const w = mount(App, { attachTo: document.body }); wrappers.push(w); await flushPromises(); return { w, b }; };
describe('desktop workspace', () => {
  it('shows desktop-only error and disabled mutations when bridge is missing', async () => {
    const w = mount(App); wrappers.push(w); await flushPromises();
    expect(w.get('[role="alert"]').text()).toContain('桌面'); expect(w.find('[data-testid="clip-row"]').exists()).toBe(false);
    expect(w.get('button[aria-label="添加内容"]').attributes('disabled')).toBeDefined();
  });
  it('uses real state, search and native copy/archive actions', async () => {
    const { w, b } = await open(bridge(state([clip('one'), clip('two', { text: 'second' })])));
    expect(w.findAll('[data-testid="clip-row"]')).toHaveLength(2);
    await w.get('[data-testid="search"]').setValue('second'); expect(w.findAll('[data-testid="clip-row"]')).toHaveLength(1);
    await w.get('button[aria-label="复制所选内容"]').trigger('click'); await flushPromises(); expect(b.api.copyClip).toHaveBeenCalledWith('two');
    await w.get('button[aria-label="归档所选内容"]').trigger('click'); await flushPromises(); expect(b.api.updateClip).toHaveBeenCalledWith('two', { archived: true });
    b.push(state([clip('one', { archived: true, tags: ['工作', '灵感'] }), clip('two', { archived: true, tags: ['工作'] })]));
    await w.get('[data-testid="archive-tab"]').trigger('click'); await w.get('[data-testid="search"]').setValue('');
    await w.get('button[data-tag="灵感"]').trigger('click'); expect(w.findAll('[data-testid="clip-row"]')).toHaveLength(1);
  });
  it('maps traffic actions to real native window actions', async () => {
    const { w, b } = await open();
    for (const [label, action] of [['收起小窗', 'hide'], ['最小化', 'minimize'], ['切换小窗高度', 'toggleSize']]) {
      await w.get(`button[aria-label="${label}"]`).trigger('click'); await flushPromises(); expect(b.api.windowAction).toHaveBeenCalledWith(action);
    }
  });
  it('confirms removal in a trapped sheet and only removes after confirmation', async () => {
    const { w, b } = await open();
    await w.get('button[aria-label="删除所选内容"]').trigger('click');
    expect(b.api.deleteClip).not.toHaveBeenCalled(); expect(w.get('[role="dialog"]').text()).toContain('删除');
    await w.get('button[data-testid="confirm-delete"]').trigger('click'); await flushPromises();
    expect(b.api.deleteClip).toHaveBeenCalledWith('one'); expect(w.find('[role="dialog"]').exists()).toBe(false);
  });
});
