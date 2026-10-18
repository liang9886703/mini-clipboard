import { test, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
function api() { try { return require('../../electron/security.cjs'); } catch(e) { if(e.code==='MODULE_NOT_FOUND') return {}; throw e; } }
test('renderer request filter confines local files to built renderer and denies all remote resources',()=>{
  expect(api().allowRendererRequest).toBeTypeOf('function');
  const options={rendererDir:'/app/dist',trustedUrl:'file:///app/dist/index.html'};
  for(const url of ['file:///app/dist/index.html','file:///app/dist/assets/worker.js','xiaoxiao-asset://asset/'+ 'a'.repeat(64)+'.png','data:font/woff;base64,AA','blob:file:///app/dist/abcd'])expect(api().allowRendererRequest(url,options)).toBe(true);
  for(const url of ['file:///etc/passwd','file:///app/dist-other/private','file:///app/dist/../private','https://evil.test/style.css','http://localhost:5173/','xiaoxiao-asset://evil/a.png','javascript:alert(1)','blob:https://evil.test/abcd'])expect(api().allowRendererRequest(url,options)).toBe(false);
  expect(api().allowRendererRequest('http://127.0.0.1:5173/src/main.ts',{...options,trustedUrl:'http://127.0.0.1:5173/'})).toBe(true);
  expect(api().allowRendererRequest('blob:null/monaco-worker',{...options})).toBe(true);
  expect(api().allowRendererRequest('blob:null/foreign',{...options,trustedUrl:'http://127.0.0.1:5173/'})).toBe(false);
  expect(api().allowRendererRequest('ws://127.0.0.1:5173/',{...options,trustedUrl:'http://127.0.0.1:5173/'})).toBe(true);
});
test('IPC accepts only the exact trusted main frame, never another window/subframe or arbitrary file/dev URL', () => {
  expect(api().assertSender).toBeTypeOf('function');
  const frame={url:'file:///Applications/Xiao.app/Contents/Resources/app.asar/dist/index.html'};
  const contents={mainFrame:frame}; const event={sender:contents,senderFrame:frame};
  const url=frame.url;
  expect(()=>api().assertSender(event,contents,url)).not.toThrow();
  for (const bad of [{...event,sender:{}},{...event,senderFrame:{url}},{...event,senderFrame:{url:'https://evil.test'}},{...event,senderFrame:null}]) expect(()=>api().assertSender(bad,contents,url)).toThrow();
  frame.url=url+'?evil=true'; expect(()=>api().assertSender(event,contents,url)).toThrow();
  expect(api().trustedDevUrl('http://127.0.0.1:5173/')).toBe('http://127.0.0.1:5173/');
  for (const bad of ['https://evil.test/','http://localhost.evil.test:5173/','file:///etc/passwd','http://user@localhost:5173/']) expect(()=>api().trustedDevUrl(bad)).toThrow();
});
