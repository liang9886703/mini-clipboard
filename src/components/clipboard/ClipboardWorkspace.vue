<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import { useWorkspaceKeyboard } from '../../composables/useWorkspaceKeyboard';
import type { ClipItem, CreateClipInput, UpdateClipInput } from '../../../shared/contract';
import { FILE_LIMIT } from '../../domain/validation';
import ClipEditor from './ClipEditor.vue';
import { useClipboard } from '../../composables/useClipboard';
import { filterClips, type WorkspaceMode } from '../../domain/clips';
import WorkspaceHeader from './WorkspaceHeader.vue';
import ClipList from './ClipList.vue';
import SelectionBar from './SelectionBar.vue';
import ModalSheet from './ModalSheet.vue';
import AppIcon from './AppIcon.vue';
import SettingsPanel from './SettingsPanel.vue';
import { useCustomCss } from '../../composables/useCustomCss';
const { state, error, toast, busy, focusRequest, run, mutate, update, copy, notify } = useClipboard();
useCustomCss(state);
const editorOpen = shallowRef(false);
const editorItem = shallowRef<ClipItem | null>(null);
function openEditor(item: ClipItem | null = null) { editorItem.value = item; editorOpen.value = true; }
async function create(input: CreateClipInput) {
  if (await mutate(native => native.createClip(input))) { editorOpen.value = false; mode.value = 'recent'; clearFilters(); }
}
async function saveEdit(id: string, patch: UpdateClipInput) {
  if (await update(id, patch)) editorOpen.value = false;
}
async function importFiles() { if (await mutate(native => native.importFiles())) { editorOpen.value = false; clearFilters(); mode.value = 'recent'; } }
async function capture() { if (await mutate(native => native.captureNow())) { editorOpen.value = false; clearFilters(); mode.value = 'recent'; } }
async function drop(event: DragEvent) {
  const files = Array.from(event.dataTransfer?.files || []);
  if (!files.length) return;
  event.preventDefault();
  if (!connected.value || busy.value) return;
  if (files.some(file => file.size > FILE_LIMIT)) { notify('单个图片 / 文件不能超过 20 MiB。'); return; }
  if (await mutate(native => native.importDropped(files))) { editorOpen.value = false; clearFilters(); mode.value = 'recent'; }
}
const mode = shallowRef<WorkspaceMode>('recent');
const query = shallowRef('');
const tags = shallowRef<string[]>([]);
const selectedId = shallowRef<string | null>(null);
const deletingId = shallowRef<string | null>(null);
const search = useTemplateRef<HTMLInputElement>('search');
const connected = computed(() => !!state.value && !error.value);
const items = computed(() => filterClips(state.value?.items || [], mode.value, query.value, tags.value));
const selected = computed(() => items.value.find(item => item.id === selectedId.value) || null);
const availableTags = computed(() => [...new Set(state.value?.items.filter(item => item.archived).flatMap(item => item.tags))].sort());
watch(items, rows => { if (!rows.some(item => item.id === selectedId.value)) selectedId.value = rows[0]?.id || null; }, { immediate: true });
async function focusSearch() {
  if (editorOpen.value || deletingId.value) return;
  if (mode.value === 'settings') mode.value = 'recent';
  await nextTick(); search.value?.focus();
}
watch(focusRequest, focusSearch);
useWorkspaceKeyboard({
  enabled: () => connected.value && !busy.value, mode: () => mode.value,
  modalOpen: () => editorOpen.value || !!deletingId.value,
  closeModal: () => { if (!busy.value) { editorOpen.value = false; deletingId.value = null; } },
  items: () => items.value, selectedId: () => selectedId.value, select: id => { selectedId.value = id; },
  hasFilters: () => !!query.value || tags.value.length > 0, clearFilters: () => clearFilters(),
  focusSearch: () => { void focusSearch(); }, copy: () => copySelected(), archive: () => archive(),
  edit: () => { if (selected.value) openEditor(selected.value); }, hide: () => { void run(native => native.windowAction('hide')); },
});
const clearFilters = () => { query.value = ''; tags.value = []; };
const toggleTag = (tag: string) => { tags.value = tags.value.includes(tag) ? tags.value.filter(value => value !== tag) : [...tags.value, tag]; };
const archive = () => { if (selected.value) void update(selected.value.id, { archived: !selected.value.archived }); };
const copySelected = () => { if (selected.value) void copy(selected.value.id); };
async function exportData() { await run(async native => { const result = await native.exportData(); if (!result.canceled) notify(`已导出到 ${result.path || '所选位置'}`); }); }
async function remove() { if (deletingId.value && await mutate(native => native.deleteClip(deletingId.value!))) deletingId.value = null; }
</script>
<template>
  <main class="window" aria-label="小小剪切板" data-testid="workspace" @dragover.prevent @drop="drop">
    <WorkspaceHeader :mode="mode" :connected="connected" @mode="mode = $event" @window-action="run(native => native.windowAction($event))" />
    <div v-if="error" class="connection-error" role="alert">{{ error }}</div>
    <template v-if="mode !== 'settings'">
      <section id="content-view" class="content-view" role="tabpanel" :aria-labelledby="mode === 'archive' ? 'archive-tab' : 'recent-tab'">
        <label class="search"><AppIcon name="search" /><input ref="search" v-model="query" data-testid="search" aria-label="搜索剪切内容" placeholder="找回刚才的灵感…" autocomplete="off" spellcheck="false" /><kbd>⌘ F</kbd></label>
        <div class="sectionbar"><span>{{ mode === 'archive' ? '已归档' : '最近剪切' }} · {{ items.length }} 条</span><button aria-label="添加内容" :disabled="!connected || busy" @click="openEditor()"><AppIcon name="plus" />添加</button></div>
        <div v-if="mode === 'archive' && availableTags.length" class="filters" role="group" aria-label="归档标签，多选取交集"><button v-for="tag in availableTags" :key="tag" class="tag-chip" :data-tag="tag" :aria-pressed="tags.includes(tag)" @click="toggleTag(tag)">{{ tag }}</button></div>
        <ClipList :items="items" :selected-id="selectedId" :filtered="!!query || (mode === 'archive' && !!tags.length)" :archive="mode === 'archive'" @select="selectedId = $event" @copy="copy($event)" @clear-filters="clearFilters" />
        <SelectionBar :selected="selected" :disabled="!connected || busy" @copy="copySelected" @archive="archive" @edit="selected && openEditor(selected)" @remove="deletingId = selected?.id || null" />
      </section>
    </template>
    <SettingsPanel v-else-if="state" :settings="state.settings" :runtime="state.runtime" :busy="busy || !connected" @update="mutate(native => native.updateSettings($event))" @export="exportData" @open-folder="run(native => native.openDataFolder())" />
    <ClipEditor v-if="editorOpen" :item="editorItem" :busy="busy" @close="editorOpen = false" @create="create" @update="saveEdit" @import-files="importFiles" @capture="capture" />
    <ModalSheet v-if="deletingId" title="删除这条内容？" :busy="busy" @close="!busy && (deletingId = null)"><p class="help">此操作会从本地记录中移除内容，无法撤销。原始导入文件不会被删除。</p><div class="sheet-actions"><button class="danger-button" data-testid="confirm-delete" :disabled="busy" @click="remove">确认删除</button><button class="outline" :disabled="busy" @click="deletingId = null">取消</button></div></ModalSheet>
    <div v-if="toast" class="toast" role="status" aria-live="polite">{{ toast }}</div>
  </main>
</template>
<style scoped>
.window { width: 100%; height: 100%; display: flex; flex-direction: column; position: relative; overflow: hidden; border-radius: 25px; background: var(--panel); border: 1px solid #ffffffbd; box-shadow: inset 0 1px 0 #ffffffcf; backdrop-filter: blur(24px); }
.content-view { display: flex; flex-direction: column; flex: 1; min-height: 0; }.connection-error { margin: 0 18px 8px; padding: 10px; font-size: 11px; line-height: 1.6; border-radius: 10px; color: #8d5146; background: #f3e8dd; }.search { display: flex; align-items: center; gap: 9px; margin: 0 19px; padding: 0 12px; height: 40px; flex-shrink: 0; background: #ffffff80; border: 1px solid var(--line); border-radius: 11px; color: var(--muted); }.search input { width: 100%; min-width: 0; border: 0; background: transparent; font-size: 13px; height: 100%; outline-offset: 0; }.search input:focus { outline: none; }.search:focus-within { box-shadow: 0 0 0 2px #356b5333; }.search kbd { flex: none; font-size: 9px; }.sectionbar { display: flex; justify-content: space-between; align-items: center; padding: 11px 20px 9px; color: var(--muted); font-size: 11px; flex-shrink: 0; }.sectionbar button { display: flex; align-items: center; gap: 3px; font-size: 11px; padding: 2px 3px; }.sectionbar :deep(.icon) { width: 13px; height: 13px; }.filters { display: flex; gap: 6px; flex-wrap: wrap; padding: 0 20px 9px; max-height: 78px; overflow: auto; }.tag-chip { border: 1px solid var(--line); border-radius: 20px; padding: 4px 9px; font-size: 10px; color: var(--muted); }.tag-chip[aria-pressed=true] { background: var(--accent); color: var(--surface); border-color: transparent; }.settings-placeholder { padding: 20px; }.toast { position: absolute; z-index: 30; bottom: 91px; left: 50%; transform: translateX(-50%); border: 1px solid #ffffff66; border-radius: 12px; background: #304a40ed; color: #f9fcf4; padding: 11px 15px; font-size: 12px; max-width: calc(100% - 36px); width: max-content; overflow-wrap: anywhere; box-shadow: 0 4px 18px #304a401b; pointer-events: none; }
</style>
