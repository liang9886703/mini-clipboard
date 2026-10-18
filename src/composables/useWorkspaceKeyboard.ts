import { onMounted, onUnmounted } from 'vue';
import type { ClipItem } from '../../shared/contract';
import type { WorkspaceMode } from '../domain/clips';
interface WorkspaceKeyboard {
  enabled: () => boolean;
  mode: () => WorkspaceMode;
  modalOpen: () => boolean;
  closeModal: () => void;
  items: () => ClipItem[];
  selectedId: () => string | null;
  select: (id: string) => void;
  hasFilters: () => boolean;
  clearFilters: () => void;
  focusSearch: () => void;
  copy: () => void;
  archive: () => void;
  edit: () => void;
  hide: () => void;
}
export function useWorkspaceKeyboard(options: WorkspaceKeyboard) {
  function keydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return;
    if (options.modalOpen()) {
      if (event.key === 'Escape') { event.preventDefault(); options.closeModal(); }
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      if (options.hasFilters()) options.clearFilters();
      else if (options.enabled()) options.hide();
      return;
    }
    const modifier = event.metaKey || event.ctrlKey;
    if (modifier && event.key.toLowerCase() === 'f') { event.preventDefault(); options.focusSearch(); return; }
    if (!options.enabled() || options.mode() === 'settings') return;
    const active = document.activeElement;
    const target = event.target instanceof HTMLElement ? event.target : active instanceof HTMLElement ? active : null;
    const field = target?.closest('input,textarea,select,[contenteditable="true"],.monaco-editor') || active?.closest('input,textarea,select,[contenteditable="true"],.monaco-editor');
    const inSearch = field?.getAttribute('data-testid') === 'search';
    if (field && !inSearch) return;
    if (modifier && event.key.toLowerCase() === 'd') { event.preventDefault(); options.archive(); return; }
    if (modifier && event.key.toLowerCase() === 'e') { event.preventDefault(); options.edit(); return; }
    if (!modifier && !event.altKey && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const items = options.items();
      const index = items.findIndex(item => item.id === options.selectedId());
      const next = items[Math.max(0, Math.min(items.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))];
      if (next) options.select(next.id);
      return;
    }
    if (event.key === 'Enter' && !modifier && !event.altKey && !target?.closest('button,a,[role="button"]') && !active?.closest('button,a,[role="button"]')) {
      event.preventDefault(); options.copy();
    }
  }
  onMounted(() => document.addEventListener('keydown', keydown));
  onUnmounted(() => document.removeEventListener('keydown', keydown));
}
