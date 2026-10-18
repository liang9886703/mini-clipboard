<script setup lang="ts">
import { shallowRef, watch } from 'vue';
import type { AppSettings, RuntimeInfo } from '../../../shared/contract';
import { cssError } from '../../domain/validation';
const props = defineProps<{ settings: AppSettings; runtime: RuntimeInfo; busy: boolean }>();
const emit = defineEmits<{ update: [patch: Partial<AppSettings>]; export: []; openFolder: [] }>();
const css = shallowRef(props.settings.customCss);
const cssDirty = shallowRef(false);
const validation = shallowRef('');
const shortcut = shallowRef(props.settings.shortcut);
const historyLimit = shallowRef(props.settings.historyLimit);
watch(() => props.settings.customCss, next => { if (!cssDirty.value || next === css.value) { css.value = next; cssDirty.value = false; } });
watch(() => props.settings.shortcut, next => { shortcut.value = next; });
watch(() => props.settings.historyLimit, next => { historyLimit.value = next; });
function applyCss() { validation.value = cssError(css.value); if (!validation.value) emit('update', { customCss: css.value }); }
function resetCss() { css.value = ''; cssDirty.value = false; validation.value = ''; emit('update', { customCss: '' }); }
function saveHabits() {
  if (!shortcut.value.trim() || !Number.isInteger(historyLimit.value) || historyLimit.value < 1) { validation.value = '请填写快捷键和正整数的记录上限。'; return; }
  validation.value = ''; emit('update', { shortcut: shortcut.value.trim(), historyLimit: historyLimit.value });
}
</script>
<template>
  <section id="settings-view" class="settings" role="tabpanel" aria-labelledby="settings-tab">
    <h2 class="settings-title">轻一点，刚刚好。</h2>
    <div class="setting-group"><h3>小窗习惯</h3><div class="setting-row"><span>自动留住复制内容<small>{{ settings.captureEnabled ? '正在监听这台电脑的剪切板' : '已暂停；仍可手动添加与读取' }}</small></span><button class="outline" data-testid="capture-toggle" :disabled="busy" @click="$emit('update', { captureEnabled: !settings.captureEnabled })">{{ settings.captureEnabled ? '暂停' : '继续' }}</button></div><label class="setting-row"><span>复制后收起小窗</span><input type="checkbox" aria-label="复制后收起小窗" :checked="settings.hideOnCopy" :disabled="busy" @change="$emit('update', { hideOnCopy: ($event.target as HTMLInputElement).checked })" /></label><div class="setting-row"><span>选择 / 复制 / 归档</span><code>↑↓ / ↵ / ⌘D</code></div><div class="setting-row"><span>查找 / 轻编辑</span><code>⌘F / ⌘E</code></div><p v-if="runtime.captureError" class="status-error" role="alert">{{ runtime.captureError }}</p></div>
    <form class="setting-group" @submit.prevent="saveHabits"><h3>呼出与记录</h3><label class="field"><span>全局快捷键（Electron 格式）</span><input v-model="shortcut" aria-label="全局快捷键" :disabled="busy" placeholder="Alt+Space" /></label><p class="help" :class="{ 'status-error': !runtime.shortcutRegistered }">{{ runtime.shortcutRegistered ? '快捷键已注册' : '快捷键未注册，可能已被其他应用占用。请更换后保存。' }}</p><label class="field"><span>最近剪切记录上限 · 归档不受影响</span><input v-model.number="historyLimit" type="number" min="1" step="1" aria-label="最近记录上限" :disabled="busy" /></label><button class="outline" :disabled="busy">保存习惯</button></form>
    <div class="setting-group"><h3>自己的样子</h3><p class="help">薄荷软糖 · 轻盈、半透明、柔和。</p><label class="field"><span>自定义 CSS · 仅使用信任的本地样式</span><textarea v-model="css" aria-label="自定义 CSS" spellcheck="false" :disabled="busy" placeholder=".window { --accent: #356b53; }" @input="cssDirty = true" /></label><div class="sheet-actions"><button class="outline" data-testid="apply-css" :disabled="busy" @click="applyCss">应用 CSS</button><button class="outline" data-testid="reset-css" :disabled="busy" @click="resetCss">恢复样式</button></div><p v-if="validation" class="status-error" role="alert">{{ validation }}</p></div>
    <div class="setting-group"><h3>只在这台电脑</h3><dl class="runtime"><dt>运行环境</dt><dd>{{ runtime.platform }} · {{ runtime.appVersion }}</dd><dt>数据目录</dt><dd>{{ runtime.dataDir }}</dd><dt>文件剪切板</dt><dd>{{ runtime.nativeFiles ? '原生文件复制可用' : '原生文件复制不可用' }}</dd></dl><p class="help">文本最大 1 MiB；单个图片 / 文件最大 20 MiB。没有账号、云同步或网络上传。</p><div class="sheet-actions"><button class="outline" data-testid="open-data" :disabled="busy" @click="$emit('openFolder')">打开数据目录</button><button class="outline" data-testid="export-data" :disabled="busy" @click="$emit('export')">导出本地数据…</button></div></div>
  </section>
</template>
<style scoped>
.settings { flex: 1; min-height: 0; overflow: auto; padding: 8px 21px 24px; scrollbar-width: thin; scrollbar-color: #62766c33 transparent; }.settings-title { font-size: 18px; font-weight: 600; letter-spacing: -.5px; margin: 3px 0 22px; }.setting-group { margin: 0 0 22px; padding-bottom: 19px; border-bottom: 1px solid var(--line); }.setting-group:last-child { border: 0; margin-bottom: 0; padding: 0; }.setting-group h3 { font-size: 12px; font-weight: 650; margin: 0 0 12px; }.setting-row { display: flex; justify-content: space-between; align-items: center; gap: 14px; min-height: 34px; margin: 8px 0; font-size: 12px; }.setting-row small { display: block; font-size: 10px; color: var(--muted); margin-top: 4px; }.setting-row input { accent-color: var(--accent); width: 15px; height: 15px; }.runtime { display: grid; grid-template-columns: 65px 1fr; gap: 9px 8px; font-size: 11px; line-height: 1.6; }.runtime dt { color: var(--muted); }.runtime dd { margin: 0; overflow-wrap: anywhere; }.setting-group .field { margin: 11px 0; }.setting-group textarea { min-height: 120px; }
</style>
