<script setup lang="ts">
import type { WorkspaceMode } from '../../domain/clips';
import AppIcon from './AppIcon.vue';
defineProps<{ mode: WorkspaceMode; connected: boolean }>();
defineEmits<{ mode: [mode: WorkspaceMode]; windowAction: [action: 'hide' | 'minimize' | 'toggleSize'] }>();
</script>
<template>
  <div class="windowbar"><div class="traffic"><button aria-label="收起小窗" title="收起小窗" :disabled="!connected" @click="$emit('windowAction', 'hide')" /><button aria-label="最小化" title="最小化" :disabled="!connected" @click="$emit('windowAction', 'minimize')" /><button aria-label="切换小窗高度" title="切换小窗高度" :disabled="!connected" @click="$emit('windowAction', 'toggleSize')" /></div><span class="caption">只留住，刚刚好的。</span><span class="balance" /></div>
  <header class="brandbar"><div class="brand"><span class="brand-mark"><AppIcon name="copy" /></span><h1>小小剪切板</h1></div><nav class="nav" role="tablist" aria-label="工作区"><button id="recent-tab" data-testid="recent-tab" role="tab" :aria-selected="mode === 'recent'" aria-controls="content-view" @click="$emit('mode', 'recent')">剪切</button><button id="archive-tab" data-testid="archive-tab" role="tab" :aria-selected="mode === 'archive'" aria-controls="content-view" @click="$emit('mode', 'archive')">归档</button><button id="settings-tab" data-testid="settings-tab" class="icon-button" role="tab" :aria-selected="mode === 'settings'" aria-controls="settings-view" aria-label="设置" title="设置" @click="$emit('mode', 'settings')"><AppIcon name="settings" /></button></nav></header>
</template>
<style scoped>
.windowbar { height: 36px; flex-shrink: 0; padding: 12px 16px 0; display: flex; align-items: flex-start; justify-content: space-between; -webkit-app-region: drag; }
.traffic { display: flex; gap: 7px; padding-top: 4px; -webkit-app-region: no-drag; }
.traffic button { width: 11px; height: 11px; border-radius: 50%; background: #e6aea6; padding: 0; border: 1px solid #304a4007; }
.traffic button:nth-child(2) { background: #e7cf93; }.traffic button:nth-child(3) { background: #abc7a1; }
.traffic button:hover { filter: saturate(1.8); }
.caption { font-size: 10px; color: var(--muted); line-height: 18px; }.balance { width: 47px; }
.brandbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 20px 13px; -webkit-app-region: drag; }
.brand { display: flex; align-items: center; gap: 9px; }.brand h1 { margin: 0; font-size: 16px; letter-spacing: -.5px; font-weight: 650; }
.brand-mark { width: 28px; height: 28px; border-radius: 9px; background: #dcebd9; display: grid; place-items: center; }
.nav { display: flex; align-items: center; gap: 5px; -webkit-app-region: no-drag; }.nav button { min-width: 44px; height: 33px; border-radius: 12px; font-size: 12px; padding: 0 13px; color: var(--muted); }.nav button[aria-selected=true] { color: var(--ink); background: #dce8dd; font-weight: 600; }.nav .icon-button { min-width: 30px; width: 30px; padding: 0; }
</style>
