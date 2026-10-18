<script setup lang="ts">
import { useTemplateRef, watch } from 'vue';
import type { ClipItem } from '../../../shared/contract';
import ClipRow from './ClipRow.vue';
const props = defineProps<{ items: ClipItem[]; selectedId: string | null; filtered: boolean; archive: boolean }>();
defineEmits<{ select: [id: string]; copy: [id: string]; clearFilters: [] }>();
const list = useTemplateRef<HTMLElement>('list');
watch(() => [props.selectedId, props.items], () => {
  const el = list.value;
  const row = el && [...el.querySelectorAll<HTMLElement>('[data-clip-id]')].find(node => node.dataset.clipId === props.selectedId);
  if (!el || !row) return;
  const box = el.getBoundingClientRect(), bounds = row.getBoundingClientRect();
  if (bounds.top < box.top) el.scrollTop -= box.top - bounds.top;
  else if (bounds.bottom > box.bottom) el.scrollTop += bounds.bottom - box.bottom;
}, { flush: 'post' });
</script>

<template>
  <div ref="list" class="clip-list" role="listbox" aria-label="剪切记录" tabindex="0" :aria-activedescendant="selectedId ? `clip-${selectedId}` : undefined">
    <ClipRow v-for="item in items" :key="item.id" :item="item" :selected="selectedId === item.id" @select="$emit('select', $event)" @copy="$emit('copy', $event)" />
    <div v-if="!items.length" class="empty-state">
      <span class="empty-mark" aria-hidden="true">⌁</span>
      <p>{{ filtered ? '这里还没有匹配的内容' : archive ? '给喜欢的内容一个归处' : '给灵感留一个位置' }}</p>
      <span>{{ filtered ? '换一个关键词，或清除筛选再看看。' : archive ? '在剪切区选一条，按 ⌘D 就能归档。' : '复制过的内容会留在这里，也可以添加或拖入文件。' }}</span>
      <button v-if="filtered" class="outline" @click="$emit('clearFilters')">清除筛选</button>
    </div>
  </div>
</template>

<style scoped>
.clip-list { flex: 1; overflow-y: auto; overscroll-behavior: contain; min-height: 0; padding: 2px 11px 14px; scrollbar-width: thin; scrollbar-color: #62766c33 transparent; }
.empty-state { min-height: 100%; padding: 32px 18px; text-align: center; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.empty-mark { font-size: 35px; color: #769481; }
.empty-state p { font-size: 14px; margin: 12px 0 8px; }
.empty-state > span:last-of-type { font-size: 12px; color: var(--muted); line-height: 1.8; max-width: 280px; }
.empty-state button { margin-top: 18px; }
</style>
