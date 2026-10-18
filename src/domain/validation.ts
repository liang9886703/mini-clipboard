import type { ClipType } from '../../shared/contract';
export const TEXT_LIMIT = 1024 * 1024;
export const FILE_LIMIT = 20 * 1024 * 1024;
export function validateText(type: ClipType, text: string): string {
  if (!text.trim()) return '先写一点内容吧。';
  if (new TextEncoder().encode(text).byteLength > TEXT_LIMIT) return '文本不能超过 1 MiB。';
  if (type === 'config') {
    try { JSON.parse(text); } catch { return 'JSON 格式有误，请检查引号、逗号和括号。'; }
  }
  return '';
}
export function parseTags(value: string): string[] {
  return [...new Set(value.split(/[,，]/).map(tag => tag.trim()).filter(Boolean))];
}
export function cssError(value: string): string {
  const plain = value.replace(/\/\*[\s\S]*?\*\//g, '').toLowerCase();
  return /@|url\s*\(|expression\s*\(|javascript\s*:|behavior\s*:|-moz-binding|\\|<|>/i.test(plain)
    ? '样式只支持本地外观规则；不允许 @ 规则、外部资源、转义或可执行内容。' : '';
}
export function safePreviewUrl(value?: string): string | undefined {
  if (!value) return undefined;
  if (/^xiaoxiao-asset:\/\//i.test(value) || /^data:image\/(png|jpeg|gif|webp|bmp);base64,[a-z0-9+/=]+$/i.test(value)) return value;
  return undefined;
}
