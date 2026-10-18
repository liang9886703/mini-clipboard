import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright';
const root=fileURLToPath(new URL('../..',import.meta.url));
const dir=mkdtempSync(join(process.env.TMPDIR,'xiaoxiao-real-electron-'));
const server=createServer((_req,res)=>{res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta charset="utf-8"><title>Backend integration fixture</title><input type="file" multiple id="files"><p>Real isolated preload backend test</p>');});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let app;
try{
  app=await electron.launch({args:[root],cwd:root,env:{...process.env,XIAOXIAO_TEST_MODE:'1',XIAOXIAO_DATA_DIR:join(dir,'data'),VITE_DEV_SERVER_URL:`http://127.0.0.1:${server.address().port}/`},timeout:30000});
  const page=await app.firstWindow();await page.waitForFunction(()=>!!window.xiaoxiao);
  let state=await page.evaluate(()=>window.xiaoxiao.getState());
  assert.equal(state.items.length,0);assert.equal(state.runtime.nativeFiles,true);assert.equal(state.runtime.dataDir,join(dir,'data'));
  assert.equal(await page.evaluate(()=>typeof window.require),'undefined');
  await page.evaluate(()=>window.xiaoxiao.updateSettings({captureEnabled:false}));
  state=await page.evaluate(()=>window.xiaoxiao.createClip({type:'config',title:undefined,text:'{"realSQLite":true}',tags:['smoke']}));const id=state.items[0].id;
  await assert.rejects(page.evaluate(id=>window.xiaoxiao.updateClip(id,{text:'{malformed'}),id));
  state=await page.evaluate(id=>window.xiaoxiao.updateClip(id,{title:'Real IPC',archived:true}),id);assert.equal(state.items[0].archived,true);
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6ZYAAAAASUVORK5CYII=','base64');
  const original=join(dir,'image.png');writeFileSync(original,png);
  await page.locator('#files').setInputFiles(original);
  state=await page.evaluate(()=>window.xiaoxiao.importDropped(Array.from(document.querySelector('#files').files)));
  const image=state.items.find(i=>i.type==='image');assert.ok(image?.previewUrl);rmSync(original);
  const imageLoad=await page.evaluate(url=>new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(image.naturalWidth);image.onerror=()=>resolve(-1);image.src=url;}),image.previewUrl);assert.equal(imageLoad,1);
  const output=join(dir,'export.json');
  await app.evaluate(({dialog},filePath)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath});},output);
  const exported=await page.evaluate(()=>window.xiaoxiao.exportData());assert.equal(exported.canceled,false);assert.equal(JSON.parse(readFileSync(output,'utf8')).assets.length,1);
  const info=await app.evaluate(({BrowserWindow})=>{const win=BrowserWindow.getAllWindows()[0];const p=win.webContents.getLastWebPreferences();return{node:p.nodeIntegration,sandbox:p.sandbox,isolated:p.contextIsolation,top:win.isAlwaysOnTop()};});assert.deepEqual(info,{node:false,sandbox:true,isolated:true,top:true});
  await page.evaluate(()=>window.xiaoxiao.windowAction('hide'));assert.equal(await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isVisible()),false);
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].show());
  await page.evaluate(id=>window.xiaoxiao.deleteClip(id),id);
  console.log(JSON.stringify({ok:true,electron:await app.evaluate(()=>process.versions.electron),node:await app.evaluate(()=>process.versions.node),checks:['sandboxed-preload','empty-SQLite','CRUD+JSON-rejection','real-File-drop','managed-image-protocol','self-contained-export','window-hide'],clipboardModified:false}));
}finally{
  if(app)await app.close();await new Promise(resolve=>server.close(resolve));rmSync(dir,{recursive:true,force:true});
}
