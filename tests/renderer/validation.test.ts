import { describe, expect, it } from 'vitest';
import { validateText, cssError, safePreviewUrl, parseTags } from '../../src/domain/validation';
describe('native input validation', () => {
  it('rejects empty content, invalid JSON and text over native 1 MiB UTF-8 limit', () => {
    expect(validateText('text', '  ')).toContain('内容');
    expect(validateText('config', '{bad}')).toContain('JSON');
    expect(validateText('text', '中'.repeat(350000))).toContain('1 MiB');
    expect(validateText('config', '{"ok":true}')).toBe('');
    expect(parseTags(' 工作,工作， 灵感 ')).toEqual(['工作', '灵感']);
  });
  it('blocks external/executable/escaped CSS and permits local cosmetic rules', () => {
    for (const value of ['@import "https://evil";', 'a{background:url(https://evil)}', 'a{x:expression(alert(1))}', 'a{-moz-binding:x}', 'a{background:u/**/rl(x)}', 'a{background:\\75rl(x)}', '@font-face{font-family:x;src:local(x)}']) expect(cssError(value)).not.toBe('');
    expect(cssError('.window{--accent:#356b53;border-radius:25px}')).toBe('');
  });
  it('only allows backend asset protocol and raster data test previews', () => {
    expect(safePreviewUrl('xiaoxiao-asset://asset/abc.png')).toBe('xiaoxiao-asset://asset/abc.png');
    expect(safePreviewUrl('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA');
    for (const value of ['https://evil/a.png', 'file:///etc/passwd', 'javascript:alert(1)', 'data:image/svg+xml,<svg/>']) expect(safePreviewUrl(value)).toBeUndefined();
  });
});
