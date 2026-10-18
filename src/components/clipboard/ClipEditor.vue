<script setup lang="ts">
import { computed, defineAsyncComponent, shallowRef } from 'vue';
import type { ClipItem, ClipType, CreateClipInput, UpdateClipInput } from '../../../shared/contract';
import { parseTags, safePreviewUrl, validateText } from '../../domain/validation';
import ModalSheet from './ModalSheet.vue';
import AppIcon from './AppIcon.vue';
const MonacoField = defineAsyncComponent(() => import('./MonacoField.vue'));
const props = defineProps<{ item: ClipItem | null; busy: boolean }>();
const emit = defineEmits<{ close: []; create: [input: CreateClipInput]; update: [id: string, input: UpdateClipInput]; importFiles: []; capture: [] }>();
// Snapshot once on opening: clipboard pushes must never overwrite an in-flight draft.
const original = props.item;
const title = shallowRef(original?.title || '');
const text = shallowRef(original?.text || '');
const tagText = shallowRef(original?.tags.join(', ') || '');
const type = shallowRef<ClipType>(original?.type || 'text');
const submitted = shallowRef(false);
const binary = computed(() => type.value === 'image' || type.value === 'file');
const validation = computed(() => binary.value ? '' : validateText(type.value, text.value));
const error = computed(() => original && !title.value.trim() ? '请给这条内容一个名称。' : (submitted.value || type.value === 'config') ? validation.value : '');
const language = computed(() => type.value === 'config' ? 'json' : type.value === 'code' ? 'javascript' : type.value === 'markdown' ? 'markdown' : 'plaintext');
const image = computed(() => safePreviewUrl(original?.previewUrl));
function submit() {
  submitted.value = true;
  if (props.busy || error.value || validation.value) return;
  const tags = parseTags(tagText.value);
  if (original) emit('update', original.id, { title: title.value.trim(), tags, ...(binary.value ? {} : { text: text.value }) });
  else emit('create', { type: type.value as CreateClipInput['type'], title: title.value.trim() || undefined, text: text.value, tags });
}
</script>
<template>
  <ModalSheet :title="original ? '轻轻改一下' : '留住一点什么'" :busy="busy" @close="!busy && $emit('close')">
    <form @submit.prevent="submit" @keydown.meta.enter.prevent="submit" @keydown.ctrl.enter.prevent="submit">
      <label v-if="!original" class="field"><span>内容类型</span><select v-model="type" aria-label="内容类型" :disabled="busy"><option value="text">文本</option><option value="code">代码</option><option value="markdown">Markdown</option><option value="config">配置（JSON）</option></select></label>
      <label class="field"><span>名称{{ original ? '' : ' · 可选' }}</span><input v-model="title" aria-label="名称" maxlength="140" :disabled="busy" placeholder="给这点灵感起个名字" /></label>
      <div v-if="!binary" class="field"><span>内容{{ type === 'config' ? ' · JSON' : '' }}</span><MonacoField v-model="text" :language="language" :read-only="busy" /><small>文本最大 1 MiB · ⌘Enter 保存</small></div>
      <template v-else><img v-if="image" class="image-preview" :src="image" :alt="original?.title" /><p class="help">{{ original?.assetName || original?.title }}<br />图片与文件仅支持修改名称和标签，不修改文件本体。</p></template>
      <label class="field"><span>标签 · 用逗号分隔</span><input v-model="tagText" aria-label="标签" :disabled="busy" placeholder="工作, 灵感" /></label>
      <template v-if="!original"><div class="import-actions"><button type="button" class="outline" :disabled="busy" @click="$emit('capture')"><AppIcon name="paste" />读取当前剪切板</button><button type="button" class="outline" :disabled="busy" @click="$emit('importFiles')">选择图片 / 文件…</button></div><p class="help import-help">也可以把真实文件拖进小窗。单个图片 / 文件最大 20 MiB，仅保存在这台电脑。</p></template>
      <p v-if="error" class="status-error" role="alert">{{ error }}</p>
      <div class="sheet-actions"><button type="submit" class="solid" data-testid="save-clip" :disabled="busy">{{ busy ? '正在保存…' : original ? '保存修改' : '收进剪切板' }}</button><button type="button" class="outline" :disabled="busy" @click="$emit('close')">取消</button></div>
    </form>
  </ModalSheet>
</template>
<style scoped>
.import-actions { display: flex; flex-wrap: wrap; gap: 7px; }.import-actions button { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; padding: 7px 9px; }.import-actions :deep(.icon) { width: 14px; height: 14px; }.import-help { margin: 8px 0 0; }.image-preview { display: block; max-width: 100%; max-height: 155px; border-radius: 10px; margin: 10px auto; object-fit: contain; }.field small { font-size: 10px; }
</style>
