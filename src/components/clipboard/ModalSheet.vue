<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef } from 'vue';
import AppIcon from './AppIcon.vue';
defineProps<{ title: string; busy?: boolean }>();
const emit = defineEmits<{ close: [] }>();
const dialog = useTemplateRef<HTMLElement>('dialog');
const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
function keydown(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); emit('close'); return; }
  if (event.key !== 'Tab') return;
  const nodes = [...(dialog.value?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),[tabindex="0"]') || [])].filter(el => !el.closest('[hidden]'));
  const first = nodes[0], last = nodes.at(-1);
  if (!first) { event.preventDefault(); dialog.value?.focus(); }
  else if (event.shiftKey && (document.activeElement === first || !dialog.value?.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && (document.activeElement === last || !dialog.value?.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
}
onMounted(() => dialog.value?.querySelector<HTMLElement>('input,textarea,select,button')?.focus());
onUnmounted(() => { if (previous?.isConnected) previous.focus(); });
</script>
<template><div class="sheet-backdrop" @click.self="!busy && $emit('close')"><section ref="dialog" class="sheet" role="dialog" aria-modal="true" :aria-label="title" :aria-busy="busy" tabindex="-1" @keydown="keydown"><div class="sheet-head"><h2>{{ title }}</h2><button class="icon-button" aria-label="关闭对话框" :disabled="busy" @click="$emit('close')"><AppIcon name="close" /></button></div><slot /></section></div></template>
<style scoped>
.sheet-backdrop { position: absolute; z-index: 20; inset: 0; display: flex; align-items: flex-end; background: #304a4036; backdrop-filter: blur(3px); padding: 9px; }.sheet { width: 100%; max-height: 100%; overflow: auto; background: var(--surface); border: 1px solid #ffffffd1; box-shadow: 0 -8px 35px #304a401a; border-radius: 21px; padding: 16px; }.sheet-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: -3px -3px 10px 0; }.sheet-head h2 { font-size: 16px; margin: 0; font-weight: 650; }
</style>
