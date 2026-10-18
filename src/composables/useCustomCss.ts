import { onUnmounted, watch, type ShallowRef } from 'vue';
import type { AppState } from '../../shared/contract';
import { cssError } from '../domain/validation';
export function useCustomCss(state: Readonly<ShallowRef<AppState | null>>) {
  const style = document.createElement('style');
  style.id = 'xiaoxiao-custom-css';
  document.head.append(style);
  watch(() => state.value?.settings.customCss, css => { style.textContent = css && !cssError(css) ? css : ''; }, { immediate: true });
  onUnmounted(() => style.remove());
}
