<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue';
import { createEditor } from '../../editor/monaco';
const props = defineProps<{ modelValue: string; language: string; readOnly?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: string] }>();
const container = useTemplateRef<HTMLElement>('container');
let instance: ReturnType<typeof createEditor> | undefined;
let listener: { dispose: () => void } | undefined;
let syncing = false;
onMounted(() => {
  if (!container.value) return;
  instance = createEditor(container.value, props.modelValue, props.language);
  instance.editor.updateOptions({ readOnly: !!props.readOnly });
  listener = instance.onChange(() => { if (!syncing && instance) emit('update:modelValue', instance.model.getValue()); });
});
watch(() => props.modelValue, value => {
  if (instance && instance.model.getValue() !== value) {
    syncing = true;
    try { instance.model.setValue(value); } finally { syncing = false; }
  }
});
watch(() => props.language, language => instance?.setLanguage(language));
watch(() => props.readOnly, readOnly => instance?.editor.updateOptions({ readOnly: !!readOnly }));
onUnmounted(() => { listener?.dispose(); instance?.editor.dispose(); instance?.model.dispose(); });
</script>
<template><div ref="container" class="monaco-field" aria-label="内容编辑器" /></template>
<style scoped>.monaco-field { height: 190px; min-height: 110px; overflow: hidden; border: 1px solid var(--line); border-radius: 10px; text-align: left; }</style>
