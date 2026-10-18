<script setup lang="ts">
import { computed } from 'vue';
import type { ClipItem } from '../../../shared/contract';
import { safePreviewUrl } from '../../domain/validation';
const props = defineProps<{ item: ClipItem; selected: boolean }>();
defineEmits<{ select: [id: string]; copy: [id: string] }>();
const preview = computed(() => safePreviewUrl(props.item.previewUrl));
const markdown = computed(() => {
  const [heading = '', ...body] = props.item.text.split('\n');
  return { heading: heading.replace(/^#{1,6}\s*/, ''), body: body.map(line => line.replace(/^\s*[-*+]\s+/, '')).filter(Boolean).join(' · ') };
});
const extension = computed(() => (props.item.assetName || props.item.title).split('.').pop()?.slice(0, 4).toUpperCase() || 'FILE');
</script>

<template>
  <div :id="`clip-${item.id}`" class="clip-row" :class="{ selected }" role="option" :aria-selected="selected" :aria-label="item.title" tabindex="-1" data-testid="clip-row" :data-clip-id="item.id" @click="$emit('select', item.id)" @dblclick="$emit('copy', item.id)">
    <div v-if="item.type === 'image'" class="image-row">
      <img v-if="preview" :src="preview" :alt="item.title" loading="lazy" draggable="false" />
      <span v-else class="file-tile" aria-hidden="true">图片</span>
      <span class="filename">{{ item.title || item.assetName }}</span>
    </div>
    <div v-else-if="item.type === 'file'" class="file-row">
      <span class="file-tile" aria-hidden="true">{{ extension }}</span>
      <span class="filename">{{ item.title || item.assetName }}<small v-if="(item.filePaths?.length || 0) > 1">等 {{ item.filePaths?.length }} 个文件</small></span>
    </div>
    <div v-else-if="item.type === 'markdown'" class="markdown-row"><strong>{{ markdown.heading }}</strong><p>{{ markdown.body }}</p></div>
    <div v-else class="text-preview" :class="{ mono: item.type === 'code' || item.type === 'config' }">{{ item.text }}</div>
    <span v-if="selected" class="row-return" aria-hidden="true">↵</span>
  </div>
</template>

<style scoped>
.clip-row { position: relative; min-height: 68px; padding: 14px 16px; border: 1px solid transparent; border-radius: 13px; cursor: default; margin: 0 0 4px; }
.clip-row.selected { background: var(--selected); border-color: #42674e16; }
.clip-row:not(.selected):hover { background: #dce8dd55; }
.text-preview { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.65; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 13px; padding-right: 10px; }
.mono { font-family: var(--mono); font-size: 11px; line-height: 1.75; }
.row-return { position: absolute; top: 15px; right: 15px; font-size: 12px; color: var(--muted); }
.image-row, .file-row { display: flex; align-items: center; gap: 12px; min-height: 48px; }
.image-row img { width: 74px; height: 48px; border-radius: 8px; object-fit: cover; background: var(--wash); }
.filename { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; min-width: 0; }
.filename small { display: block; margin-top: 4px; color: var(--muted); }
.file-tile { width: 44px; height: 48px; flex-shrink: 0; display: grid; place-items: center; border: 1px solid var(--line); background: #edf3e8; border-radius: 8px; font-family: var(--mono); font-size: 10px; }
.markdown-row { line-height: 1.7; overflow: hidden; }
.markdown-row strong { font-size: 13px; }
.markdown-row p { margin: 2px 0 0; color: var(--muted); font-size: 12px; white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
</style>
