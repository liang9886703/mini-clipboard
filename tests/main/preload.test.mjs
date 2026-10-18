import { test, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
const path=new URL('../../electron/preload.cjs',import.meta.url);
test('sandbox preload exposes exactly typed methods and resolves real File objects without exposing IPC', async () => {
  expect(existsSync(path)).toBe(true);
  let exposed; const calls=[]; const listeners=new Map();
  const ipc={invoke:async(...args)=>{calls.push(args);return {ok:true};},on:(c,fn)=>listeners.set(c,fn),removeListener:(c,fn)=>{if(listeners.get(c)===fn) listeners.delete(c);}};
  vm.runInNewContext(readFileSync(path,'utf8'),{require:name=>{expect(name).toBe('electron');return {contextBridge:{exposeInMainWorld:(key,value)=>{expect(key).toBe('xiaoxiao');exposed=value;}},ipcRenderer:ipc,webUtils:{getPathForFile:f=>f.realPath||''}};}});
  expect(Object.keys(exposed).sort()).toEqual(['getState','createClip','updateClip','deleteClip','copyClip','importFiles','importDropped','captureNow','updateSettings','exportData','openDataFolder','windowAction','onStateChanged','onWindowShown'].sort());
  await exposed.importDropped([{realPath:'/safe/file.txt',path:'/evil/fake.txt'}]);
  expect(calls.at(-1)).toEqual(['xiaoxiao:importDropped',['/safe/file.txt']]);
  await expect(exposed.importDropped([{path:'/evil/fake.txt'}])).rejects.toThrow();
  await exposed.updateClip('id',{text:'hello'}); expect(calls.at(-1)).toEqual(['xiaoxiao:updateClip','id',{text:'hello'}]);
  let state; const unsubscribe=exposed.onStateChanged(value=>state=value);
  listeners.get('xiaoxiao:stateChanged')({sender:'privileged'}, {items:[]}); expect(state).toEqual({items:[]}); unsubscribe(); expect(listeners.size).toBe(0);
  let shown=0; const off=exposed.onWindowShown(()=>shown++); listeners.get('xiaoxiao:windowShown')({}); expect(shown).toBe(1); off(); expect(listeners.size).toBe(0);
});
