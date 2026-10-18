// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
const handles = vi.hoisted(() => ({ dispose: vi.fn(), modelDispose: vi.fn(), listenerDispose: vi.fn(), getValue: vi.fn(() => 'edited'), setValue: vi.fn(), setLanguage: vi.fn(), updateOptions: vi.fn(), change: null as null | (() => void) }));
vi.mock('../../src/editor/monaco', () => ({ createEditor: vi.fn(() => ({ model: { dispose: handles.modelDispose, getValue: handles.getValue, setValue: handles.setValue }, editor: { dispose: handles.dispose, updateOptions: handles.updateOptions }, onChange: (callback: () => void) => { handles.change = callback; return { dispose: handles.listenerDispose }; }, setLanguage: handles.setLanguage })) }));
import MonacoField from '../../src/components/clipboard/MonacoField.vue';
describe('bundled editor lifecycle', () => {
  it('syncs user edits and releases listener, editor and model on close', async () => {
    const w = mount(MonacoField, { props: { modelValue: 'original', language: 'json' } });
    handles.change?.(); expect(w.emitted('update:modelValue')?.[0]).toEqual(['edited']);
    await w.setProps({ modelValue: 'external', language: 'markdown' }); expect(handles.setValue).toHaveBeenCalledWith('external'); expect(handles.setLanguage).toHaveBeenCalledWith('markdown');
    await w.setProps({ readOnly: true }); expect(handles.updateOptions).toHaveBeenLastCalledWith({ readOnly: true });
    w.unmount(); expect(handles.dispose).toHaveBeenCalledOnce(); expect(handles.modelDispose).toHaveBeenCalledOnce(); expect(handles.listenerDispose).toHaveBeenCalledOnce();
  });
});
