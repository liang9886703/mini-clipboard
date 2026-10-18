// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ClipList from '../../src/components/clipboard/ClipList.vue';
import { clip } from './fixtures';
describe('content-first list', () => {
  it('renders all six types as escaped content without repeating metadata', async () => {
    const items = [clip('text', { text: '<script>alert(1)</script>', tags: ['隐私'], source: '不重复来源' }), clip('code', { type: 'code', text: 'const x = 1;' }), clip('md', { type: 'markdown', text: '# 标题\n- 安全列表' }), clip('json', { type: 'config', text: '{"ok":true}' }), clip('image', { type: 'image', title: '照片.png', previewUrl: 'xiaoxiao-asset://asset/a.png' }), clip('file', { type: 'file', title: '文档.pdf', filePaths: ['/a/文档.pdf'] })];
    const wrapper = mount(ClipList, { props: { items, selectedId: 'text', filtered: false, archive: false } });
    expect(wrapper.findAll('[data-testid="clip-row"]')).toHaveLength(6);
    expect(wrapper.find('script').exists()).toBe(false);
    expect(wrapper.text()).toContain('<script>'); expect(wrapper.text()).toContain('文档.pdf');
    expect(wrapper.text()).not.toContain('隐私'); expect(wrapper.text()).not.toContain('不重复来源');
    expect(wrapper.get('img').attributes('src')).toBe('xiaoxiao-asset://asset/a.png');
    await wrapper.get('[data-clip-id="file"]').trigger('click'); expect(wrapper.emitted('select')?.[0]).toEqual(['file']);
    await wrapper.get('[data-clip-id="file"]').trigger('dblclick'); expect(wrapper.emitted('copy')?.[0]).toEqual(['file']);
    wrapper.unmount();
  });
  it('keeps the selected row visible by adjusting only list scroll, not window scroll', async () => {
    const wrapper = mount(ClipList, { props: { items: [clip('a'), clip('b')], selectedId: 'a', filtered: false, archive: false } });
    const list = wrapper.get('[role="listbox"]').element as HTMLElement;
    const row = wrapper.get('[data-clip-id="b"]').element;
    list.getBoundingClientRect = () => ({ top: 100, bottom: 300 }) as DOMRect;
    row.getBoundingClientRect = () => ({ top: 290, bottom: 360 }) as DOMRect;
    await wrapper.setProps({ selectedId: 'b' });
    expect(list.scrollTop).toBe(60); expect(list.getAttribute('aria-activedescendant')).toBe(row.id);
    wrapper.unmount();
  });
  it('has a helpful empty state and never creates sample rows', () => {
    const wrapper = mount(ClipList, { props: { items: [], selectedId: null, filtered: false, archive: false } });
    expect(wrapper.text()).toContain('给灵感留一个位置'); expect(wrapper.findAll('[role="option"]')).toHaveLength(0); wrapper.unmount();
  });
});
