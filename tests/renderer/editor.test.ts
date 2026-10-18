// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { defineComponent } from 'vue';
import { mount } from '@vue/test-utils';
import ClipEditor from '../../src/components/clipboard/ClipEditor.vue';
import { clip } from './fixtures';
const MonacoField = defineComponent({ props: ['modelValue'], emits: ['update:modelValue'], template: '<textarea aria-label="内容" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />' });
const options = { global: { stubs: { MonacoField } } };
describe('isolated editor draft', () => {
  it('retains a dirty draft when native history pushes a changed item', async () => {
    const w = mount(ClipEditor, { ...options, props: { item: clip(), busy: false } });
    await w.get('input[aria-label="名称"]').setValue('我的草稿'); await w.get('textarea[aria-label="内容"]').setValue('draft');
    await w.setProps({ item: clip('one', { title: '后台标题', text: '后台内容' }) });
    expect((w.get('input[aria-label="名称"]').element as HTMLInputElement).value).toBe('我的草稿');
    await w.get('form').trigger('submit');
    expect(w.emitted('update')?.[0]).toEqual(['one', { title: '我的草稿', text: 'draft', tags: [] }]); w.unmount();
  });
  it('validates config live and only emits valid create payload', async () => {
    const w = mount(ClipEditor, { ...options, props: { item: null, busy: false } });
    await w.get('select[aria-label="内容类型"]').setValue('config'); await w.get('textarea[aria-label="内容"]').setValue('{bad}'); await w.get('form').trigger('submit');
    expect(w.emitted('create')).toBeUndefined(); expect(w.get('[role="alert"]').text()).toContain('JSON');
    await w.get('textarea[aria-label="内容"]').setValue('{"ok":true}'); await w.get('input[aria-label="标签"]').setValue('工作, 工作，灵感'); await w.get('form').trigger('submit');
    expect(w.emitted('create')?.[0]).toEqual([{ type: 'config', text: '{"ok":true}', title: undefined, tags: ['工作', '灵感'] }]);
    expect(w.text()).toContain('20 MiB'); w.unmount();
  });
  it.each([
    ['text', '一段文本'], ['code', 'const x = 1;'], ['markdown', '# 标题\n- 列表'], ['config', '{"ok":true}'],
  ] as const)('creates %s without losing the selected type', async (type, text) => {
    const w = mount(ClipEditor, { ...options, props: { item: null, busy: false } });
    await w.get('select[aria-label="内容类型"]').setValue(type); await w.get('textarea[aria-label="内容"]').setValue(text); await w.get('form').trigger('submit');
    expect(w.emitted('create')?.[0]).toEqual([{ type, text, title: undefined, tags: [] }]); w.unmount();
  });
  it('limits image/file edits to name/tags and never mutates binary payloads', async () => {
    const w = mount(ClipEditor, { ...options, props: { item: clip('image', { type: 'image', previewUrl: 'xiaoxiao-asset://asset/a.png', assetName: 'a.png' }), busy: false } });
    expect(w.find('textarea[aria-label="内容"]').exists()).toBe(false);
    await w.get('input[aria-label="名称"]').setValue('改名'); await w.get('form').trigger('submit');
    expect(w.emitted('update')?.[0]).toEqual(['image', { title: '改名', tags: [] }]); w.unmount();
  });
});
