<script setup lang="ts">
import { computed } from 'vue';
import type { ClipItem } from '../../../shared/contract';
import AppIcon from './AppIcon.vue';
const props = defineProps<{ selected: ClipItem | null; disabled: boolean }>();
defineEmits<{ copy: []; archive: []; edit: []; remove: [] }>();
const typeNames = { text: '文本', code: '代码', markdown: 'Markdown', config: 'JSON', image: '图片', file: '文件' };
const context = computed(() => {
  const item = props.selected;
  return item ? `${typeNames[item.type]} · ${item.source} · ${new Date(item.createdAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })} · ${item.archived ? '已归档' : '未归档'}` : '没有选中内容';
});
</script>
<template>
  <footer class="selection-footer">
    <div class="context"><span :title="context">{{ context }}</span><span class="tags" :title="selected?.tags.join(' · ')">{{ selected?.tags.map(tag => `#${tag}`).join(' ') }}</span></div>
    <div class="actionbar"><button class="primary" aria-label="复制所选内容" :disabled="disabled || !selected" @click="$emit('copy')">{{ selected?.type === 'file' ? '复制文件' : selected?.type === 'image' ? '复制图片' : '复制内容' }}<kbd>↵</kbd></button><div class="secondary"><button class="icon-button" :aria-label="selected?.archived ? '取消归档所选内容' : '归档所选内容'" title="归档 / 取消归档 · ⌘D" :disabled="disabled || !selected" :aria-pressed="selected?.archived || false" @click="$emit('archive')"><AppIcon name="archive" /></button><button class="icon-button" aria-label="编辑内容与标签" title="轻编辑与标签 · ⌘E" :disabled="disabled || !selected" @click="$emit('edit')"><AppIcon name="edit" /></button><button class="icon-button" aria-label="删除所选内容" title="删除所选内容" :disabled="disabled || !selected" @click="$emit('remove')"><AppIcon name="trash" /></button></div></div>
  </footer>
</template>
<style scoped>
.selection-footer { flex: none; border-top: 1px solid var(--line); background: #f9fcf461; }.context { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 20px 3px; font-size: 10px; color: var(--muted); min-height: 29px; }.context>span { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }.context .tags { max-width: 35%; flex-shrink: 0; }.actionbar { display: flex; align-items: center; justify-content: space-between; padding: 4px 14px 13px; }.primary { display: flex; align-items: center; gap: 14px; background: var(--accent); color: #f9fcf4; border-radius: 10px; min-height: 34px; padding: 0 13px; font-size: 12px; font-weight: 600; }.primary kbd { font-size: 11px; opacity: .8; }.secondary { display: flex; gap: 4px; }.secondary [aria-pressed=true] { background: var(--selected); color: var(--accent); }
</style>
