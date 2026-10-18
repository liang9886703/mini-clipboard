import { test, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync, symlinkSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
function adapter() {try{return require('../../electron/native.cjs');}catch(e){if(e.code==='MODULE_NOT_FOUND')return {};throw e;}}
test('native adapter resolves packaged resource path and bounds calls without a shell', async () => {
  expect(adapter().NativeFiles).toBeTypeOf('function');
  expect(adapter().helperPath({isPackaged:true,resourcesPath:'/bundle/Resources',appPath:'/ignored'})).toBe('/bundle/Resources/native/clipboard-files');
  expect(adapter().helperPath({isPackaged:false,resourcesPath:'/ignored',appPath:root})).toBe(helper);
  const native=new (adapter().NativeFiles)(helper,{...process.env,XIAOXIAO_TEST_MODE:'1',XIAOXIAO_TEST_PASTEBOARD:`xiaoxiao-tests-adapter-${process.pid}`});
  expect(native.available).toBe(true); expect(await native.snapshot()).toMatchObject({changeCount:expect.any(Number),filePaths:[],formats:[]});
  await expect(native.writeFiles(['relative'])).rejects.toThrow(/文件/);
  const unavailable=new (adapter().NativeFiles)('/not/a/helper'); expect(unavailable.available).toBe(false); await expect(unavailable.snapshot()).rejects.toThrow();
});
const root = new URL('../..', import.meta.url).pathname;
const helper = join(root,'native/bin/clipboard-files');
test('native helper snapshots changeCount/formats without text and round-trips file URLs on an isolated pasteboard', () => {
  expect(existsSync(helper)).toBe(true);
  const env = {...process.env, XIAOXIAO_TEST_MODE:'1',XIAOXIAO_TEST_PASTEBOARD:`xiaoxiao-tests-${process.pid}`};
  const run = (command,input) => spawnSync(helper,[command],{env,input,encoding:'utf8',timeout:5000});
  const before = JSON.parse(run('snapshot').stdout);
  expect(before).toEqual({changeCount:expect.any(Number),formats:expect.any(Array),filePaths:[],concealed:false});
  const dir=mkdtempSync(join(process.env.TMPDIR,'xiaoxiao-native-')); const file=join(dir,'space 中文.txt'); writeFileSync(file,'test');
  const written = run('write-files',JSON.stringify([file])); expect(written.status).toBe(0);
  const after=JSON.parse(run('snapshot').stdout); expect(after.changeCount).not.toBe(before.changeCount); expect(after.filePaths).toEqual([file]); expect(after.formats).toContain('public.file-url');
  expect(Object.hasOwn(after,'text')).toBe(false);
  const link=join(dir,'link'); symlinkSync(file,link);
  for (const input of ['{}','not JSON',JSON.stringify([link]),JSON.stringify([dir]),JSON.stringify(['relative']), ' '.repeat(140000)]) expect(run('write-files',input).status).not.toBe(0);
  expect(JSON.parse(run('snapshot').stdout).changeCount).toBe(after.changeCount);
  rmSync(dir,{recursive:true,force:true});
});
