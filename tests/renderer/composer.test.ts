// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import App from '../../src/App.vue';
import { bridge, clip, state } from './fixtures';
const MonacoField = defineComponent({ props: ['modelValue'], emits: ['update:modelValue'], template: '<textarea aria-label="内容" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />' });
const wrappers: ReturnType<typeof mount>[] = [];
afterEach(() => { wrappers.splice(0).forEach(w => w.unmount()); delete (window as Partial<Window>).xiaoxiao; });
async function open() { const b = bridge(state([clip()])); window.xiaoxiao = b.api; const w = mount(App, { attachTo: document.body, global: { stubs: { MonacoField } } }); wrappers.push(w); await flushPromises(); return { w, b }; }
describe('native composer integration', () => {
  it('creates through preload and retains editor when native save rejects', async () => {
    const { w, b } = await open(); await w.get('button[aria-label="添加内容"]').trigger('click');
    await w.get('textarea[aria-label="内容"]').setValue('真实保存');
    vi.mocked(b.api.createClip).mockRejectedValueOnce(new Error('保存失败'));
    await w.get('form').trigger('submit'); await flushPromises(); expect(w.find('[role="dialog"]').exists()).toBe(true); expect(w.text()).toContain('保存失败');
    vi.mocked(b.api.createClip).mockResolvedValueOnce(state([clip('new', { text: '真实保存' })]));
    await w.get('form').trigger('submit'); await flushPromises();
    expect(b.api.createClip).toHaveBeenLastCalledWith({ type: 'text', title: undefined, text: '真实保存', tags: [] }); expect(w.find('[role="dialog"]').exists()).toBe(false); expect(w.text()).toContain('真实保存');
  });
  it('opens native import dialog, and explicit capture is never performed on mount', async () => {
    const { w, b } = await open(); expect(b.api.captureNow).not.toHaveBeenCalled();
    await w.get('button[aria-label="添加内容"]').trigger('click');
    await w.findAll('button').find(el => el.text() === '选择图片 / 文件…')!.trigger('click'); await flushPromises(); expect(b.api.importFiles).toHaveBeenCalledOnce();
    await w.get('button[aria-label="添加内容"]').trigger('click'); await w.findAll('button').find(el => el.text() === '读取当前剪切板')!.trigger('click'); await flushPromises(); expect(b.api.captureNow).toHaveBeenCalledOnce();
  });
  it('passes actual dropped File objects to native import without converting into browser downloads', async () => {
    const { w, b } = await open(); const file = new File(['content'], '文件.txt', { type: 'text/plain' });
    const event = new Event('drop', { bubbles: true, cancelable: true }); Object.defineProperty(event, 'dataTransfer', { value: { files: [file], types: ['Files'] } });
    w.get('[data-testid="workspace"]').element.dispatchEvent(event); await flushPromises();
    expect(b.api.importDropped).toHaveBeenCalledWith([file]); expect(event.defaultPrevented).toBe(true);
  });
  it('saves selected edits through updateClip without overwriting new history', async () => {
    const { w, b } = await open(); await w.get('button[aria-label="编辑内容与标签"]').trigger('click');
    await w.get('input[aria-label="名称"]').setValue('我的标题'); await w.get('form').trigger('submit'); await flushPromises();
    expect(b.api.updateClip).toHaveBeenCalledWith('one', { title: '我的标题', tags: [], text: '先留住一点灵感。' });
  });
});
