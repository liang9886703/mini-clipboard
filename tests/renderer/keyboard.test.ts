// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, nextTick } from 'vue';
import { flushPromises, mount } from '@vue/test-utils';
import App from '../../src/App.vue';
import { bridge, clip, state } from './fixtures';
const wrappers: ReturnType<typeof mount>[] = [];
afterEach(() => { wrappers.splice(0).forEach(w => w.unmount()); delete (window as Partial<Window>).xiaoxiao; });
async function open() { const b = bridge(state([clip('a'), clip('b')])); window.xiaoxiao = b.api; const w = mount(App, { attachTo: document.body, global: { stubs: { MonacoField: defineComponent({ template: '<textarea aria-label="内容" />' }) } } }); wrappers.push(w); await flushPromises(); return { w, b }; }
async function key(key: string, options: KeyboardEventInit = {}, target: EventTarget = document) { const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options }); target.dispatchEvent(event); await nextTick(); await flushPromises(); return event; }
describe('workspace keyboard', () => {
  it('moves selection, copies on Enter and supports CmdD/CmdE/CmdF', async () => {
    const { w, b } = await open(); (w.get('[role="listbox"]').element as HTMLElement).focus();
    await key('ArrowDown'); expect(w.get('[data-clip-id="b"]').attributes('aria-selected')).toBe('true');
    await key('Enter'); expect(b.api.copyClip).toHaveBeenCalledWith('b');
    await key('d', { metaKey: true }); expect(b.api.updateClip).toHaveBeenCalledWith('b', { archived: true });
    await key('f', { metaKey: true }); expect(document.activeElement).toBe(w.get('[data-testid="search"]').element);
    await key('e', { metaKey: true }); expect(w.find('[role="dialog"]').exists()).toBe(true);
  });
  it('does not hijack focused buttons or IME composition', async () => {
    const { w, b } = await open(); const add = w.get('button[aria-label="添加内容"]').element as HTMLElement; add.focus();
    expect((await key('Enter', {}, add)).defaultPrevented).toBe(false); expect(b.api.copyClip).not.toHaveBeenCalled();
    const search = w.get('[data-testid="search"]').element as HTMLInputElement; search.focus();
    await key('Enter', { isComposing: true }, search); expect(b.api.copyClip).not.toHaveBeenCalled();
  });
  it('Esc clears filters before hiding, and native show focuses search', async () => {
    const { w, b } = await open(); await w.get('[data-testid="search"]').setValue('query');
    await key('Escape'); expect((w.get('[data-testid="search"]').element as HTMLInputElement).value).toBe(''); expect(b.api.windowAction).not.toHaveBeenCalled();
    await key('Escape'); expect(b.api.windowAction).toHaveBeenCalledWith('hide');
    await w.get('[data-testid="settings-tab"]').trigger('click'); b.shown(); await nextTick(); await flushPromises();
    expect(document.activeElement).toBe(w.get('[data-testid="search"]').element);
  });
  it('traps sheet Tab and closes/restores focus on Escape', async () => {
    const { w, b } = await open(); const add = w.get('button[aria-label="添加内容"]').element as HTMLElement; add.focus(); await w.get('button[aria-label="添加内容"]').trigger('click');
    const dialog = w.get('[role="dialog"]'); const buttons = dialog.findAll('button'); const last = buttons.at(-1)!.element as HTMLElement; const first = buttons[0].element as HTMLElement;
    last.focus(); await key('Tab', {}, last); expect(document.activeElement).toBe(first);
    await key('Escape', {}, first); expect(w.find('[role="dialog"]').exists()).toBe(false); expect(document.activeElement).toBe(add); expect(b.api.windowAction).not.toHaveBeenCalled();
  });
  it('removes keyboard listener when workspace is unmounted', async () => {
    const { w, b } = await open(); w.unmount(); wrappers.pop(); await key('Escape'); expect(b.api.windowAction).not.toHaveBeenCalled();
  });
});
