import { test, expect } from 'vitest';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
const require=createRequire(import.meta.url);
function api(){try{return require('../../electron/backend.cjs');}catch(e){if(e.code==='MODULE_NOT_FOUND')return {};throw e;}}
function fixture(){
  const dir=mkdtempSync(join(process.env.TMPDIR,'xiaoxiao-backend-')); let count=1,text='startup secret';
  const clipboard={availableFormats:()=>['public.utf8-plain-text'],readText:()=>text,readImage:()=>({isEmpty:()=>true}),writeText:value=>{text=value;count++;}};
  const native={available:true,snapshot:async()=>({changeCount:count,formats:clipboard.availableFormats(),filePaths:[],concealed:false})};
  const updates=[]; const hides=[];
  const backend=new (api().ClipboardBackend)({dataDir:dir,clipboard,native,appVersion:'0.1.0',platform:'darwin',onChanged:state=>updates.push(state),hide:()=>hides.push(true),registerShortcut:()=>true});
  return {backend,dir,clipboard,native,updates,hides,external:value=>{text=value;count++;},cleanup:async()=>{await backend.close();rmSync(dir,{recursive:true,force:true});}};
}
test('binary clipboard capture manages image/file bytes and copies native file URLs instead of text paths', async()=>{
  const f=fixture(); const b=f.backend; await b.initialize();
  const original=join(f.dir,'original.txt');writeFileSync(original,'native file bytes');
  let nativePaths=[];
  f.native.snapshot=async()=>({changeCount:10,formats:['public.file-url'],filePaths:[original],concealed:false});
  f.native.writeFiles=async paths=>{nativePaths=paths;};
  await b.captureNow(); const file=b.getState().items[0]; expect(file.type).toBe('file'); rmSync(original);
  expect(await b.copyClip(file.id)).toMatchObject({ok:true}); expect(nativePaths).toEqual(file.filePaths); expect(readFileSync(nativePaths[0],'utf8')).toBe('native file bytes');
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6ZYAAAAASUVORK5CYII=','base64');
  const image={isEmpty:()=>false,getSize:()=>({width:1,height:1}),toPNG:()=>png};
  f.clipboard.readImage=()=>image; f.clipboard.writeImage=value=>expect(value).toBe(image); b.nativeImage={createFromBuffer:()=>image};
  f.native.snapshot=async()=>({changeCount:11,formats:['public.png'],filePaths:[],concealed:false});
  await b.captureNow(); const item=b.getState().items[0];expect(item.type).toBe('image'); expect(item.assetSize).toBe(png.length); expect(await b.copyClip(item.id)).toMatchObject({ok:true});
  f.clipboard.readImage=()=>({isEmpty:()=>false,getSize:()=>({width:100000,height:100000}),toPNG:()=>{throw new Error('should never allocate');}});
  f.native.snapshot=async()=>({changeCount:12,formats:['public.png'],filePaths:[],concealed:false}); await b.captureNow();expect(b.getState().runtime.captureError).toBeTruthy();
  await f.cleanup();
});
test('background timer survives read errors and reports shortcut conflicts without stopping capture', async()=>{
  const f=fixture(); const b=f.backend; b.registerShortcut=()=>false;
  await b.start(10); expect(b.getState().runtime.shortcutRegistered).toBe(false);
  const snapshot=f.native.snapshot;f.native.snapshot=async()=>{throw new Error('sensitive error');};
  await new Promise(resolve=>setTimeout(resolve,30));expect(b.getState().runtime.captureError).toBe('剪贴板读取失败，请重试');
  f.native.snapshot=snapshot; f.external('background while hidden');
  await new Promise(resolve=>setTimeout(resolve,40));expect(b.getState().items[0].text).toBe('background while hidden');expect(b.getState().runtime.captureError).toBeUndefined();
  await f.cleanup();
});
test('backend captures classified clipboard text into durable state, broadcasts, and copies without recapturing itself', async()=>{
  expect(api().ClipboardBackend).toBeTypeOf('function');
  const f=fixture(); const b=f.backend;
  await b.initialize(); expect(b.getState().items).toEqual([]);
  expect(b.getState().runtime).toMatchObject({dataDir:f.dir,platform:'darwin',appVersion:'0.1.0',nativeFiles:true,shortcutRegistered:true});
  f.external('{"answer":42}'); await b.monitor.poll();
  const item=b.getState().items[0]; expect(item.type).toBe('config'); expect(item.source).toBe('剪贴板'); expect(f.updates.at(-1).items[0].id).toBe(item.id);
  const state=b.updateClip(item.id,{title:'JSON note',tags:['config'],archived:true}); expect(state.items[0].archived).toBe(true);
  expect(await b.copyClip(item.id)).toEqual({ok:true,message:'已复制'}); expect(f.hides).toHaveLength(1);
  await b.monitor.poll(); expect(b.getState().items).toHaveLength(1);
  b.deleteClip(item.id); expect(b.getState().items).toEqual([]);
  b.createClip({type:'markdown',text:'# New'}); expect(b.getState().items).toHaveLength(1);
  await b.updateSettings({captureEnabled:false,hideOnCopy:false}); f.external('paused'); await b.monitor.poll();
  await b.updateSettings({captureEnabled:true}); await b.monitor.poll(); expect(b.getState().items).toHaveLength(1);
  await f.cleanup();
});
