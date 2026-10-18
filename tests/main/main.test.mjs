import { test, expect } from 'vitest';
import { existsSync, readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { EventEmitter } from 'node:events';
import vm from 'node:vm';
const mainPath=new URL('../../electron/main.cjs',import.meta.url);const require=createRequire(mainPath);
test('main boots secure local window, validates every IPC sender, and wires native dialogs/tray/lifecycle',async()=>{
  expect(existsSync(mainPath)).toBe(true);
  const dir=mkdtempSync(join(process.env.TMPDIR,'xiaoxiao-main-'));const calls=new Map();let win,tray,menu,protocol;
  class Window extends EventEmitter {
    constructor(options){super();win=this;this.options=options;this.visible=false;this.bounds={width:458,height:660};this.webContents=new EventEmitter();Object.assign(this.webContents,{mainFrame:{url:''},send:()=>{},setWindowOpenHandler:fn=>this.openHandler=fn,isDestroyed:()=>false,session:{webRequest:{onBeforeRequest:fn=>this.requestFilter=fn},setPermissionRequestHandler:fn=>this.permission=fn,setPermissionCheckHandler:()=>{}}});}
    async loadFile(file){this.webContents.mainFrame.url=new URL('file://'+file).href;this.emit('ready-to-show');}
    async loadURL(url){this.webContents.mainFrame.url=url;this.emit('ready-to-show');}
    isDestroyed(){return false;}show(){this.visible=true;this.emit('show');}hide(){this.visible=false;}isVisible(){return this.visible;}focus(){}isMinimized(){return false;}restore(){}setAlwaysOnTop(){}minimize(){this.minimized=true;}getBounds(){return this.bounds;}setSize(width,height){this.bounds={width,height};}
  }
  const app=new EventEmitter();Object.assign(app,{isPackaged:false,whenReady:async()=>{},getAppPath:()=>new URL('../..',import.meta.url).pathname,getPath:()=>dir,getVersion:()=> '0.1.0',requestSingleInstanceLock:()=>true,quit:()=>{app.quitCalled=true;},dock:{hide:()=>{}}});
  const dialog={showOpenDialog:async()=>({canceled:true,filePaths:[]}),showSaveDialog:async()=>({canceled:true})};
  const electron={app,BrowserWindow:Window,ipcMain:{handle:(c,fn)=>calls.set(c,fn)},clipboard:{availableFormats:()=>[],readText:()=>'',readImage:()=>({isEmpty:()=>true})},nativeImage:{createFromPath:()=>({isEmpty:()=>false,resize(){return this;},setTemplateImage:()=>{}}),createFromBuffer:()=>({isEmpty:()=>false,setTemplateImage:()=>{}})},globalShortcut:{register:()=>false,unregister:()=>{},unregisterAll:()=>{}},Tray:class extends EventEmitter{constructor(){super();tray=this;}setToolTip(){}setContextMenu(value){menu=value;}destroy(){}},Menu:{buildFromTemplate:items=>items,setApplicationMenu:()=>{}},protocol:{registerSchemesAsPrivileged:()=>{},handle:(scheme,handler)=>{expect(scheme).toBe('xiaoxiao-asset');protocol=handler;}},dialog,shell:{openPath:async()=>''},screen:{getDisplayMatching:()=>({workArea:{x:0,y:0,width:1440,height:900}})}};
  const native={NativeFiles:class{available=true;async snapshot(){return {changeCount:1,formats:[],filePaths:[],concealed:false};}},helperPath:()=>'/helper'};
  const mod={exports:{}};
  vm.runInNewContext(readFileSync(mainPath,'utf8'),{require:name=>name==='electron'?electron:name==='./native.cjs'?native:require(name),module:mod,exports:mod.exports,__dirname:new URL('../../electron',import.meta.url).pathname,process:{env:{...process.env,XIAOXIAO_DATA_DIR:dir,XIAOXIAO_TEST_MODE:'1'},platform:'darwin',resourcesPath:'/resources'},console,Buffer,setTimeout,clearTimeout,URL,Response});
  await mod.exports.ready;
  expect(win.options).toMatchObject({width:458,height:660,frame:false,transparent:true,alwaysOnTop:true,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}});
  expect(win.visible).toBe(true);expect(win.openHandler({url:'https://evil.test'})).toEqual({action:'deny'});
  let prevented=false;win.webContents.emit('will-navigate',{preventDefault:()=>prevented=true},'https://evil.test');expect(prevented).toBe(true);
  expect(win.requestFilter).toBeTypeOf('function');
  let canceled;win.requestFilter({url:'file:///etc/passwd'},result=>canceled=result.cancel);expect(canceled).toBe(true);
  win.requestFilter({url:win.webContents.mainFrame.url},result=>canceled=result.cancel);expect(canceled).toBe(false);
  const event={sender:win.webContents,senderFrame:win.webContents.mainFrame};
  const invoke=(method,...args)=>calls.get('xiaoxiao:'+method)(event,...args);
  expect((await invoke('getState')).items).toEqual([]);expect((await invoke('getState')).runtime.shortcutRegistered).toBe(false);
  await expect(calls.get('xiaoxiao:getState')({...event,senderFrame:{url:event.senderFrame.url}})).rejects.toThrow();
  const created=await invoke('createClip',{type:'text',text:'route works'});expect(created.items).toHaveLength(1);
  expect(await invoke('importFiles')).toMatchObject({items:expect.any(Array)});expect(await invoke('exportData')).toEqual({canceled:true});await invoke('openDataFolder');
  await invoke('windowAction','hide');expect(win.visible).toBe(false);tray.emit('click');expect(win.visible).toBe(true);
  await invoke('windowAction','toggleSize');expect(win.bounds.width).toBeGreaterThan(458);
  await invoke('windowAction','minimize');expect(win.minimized).toBe(true);
  await expect(invoke('windowAction','arbitrary')).rejects.toThrow();
  expect((await protocol({url:'xiaoxiao-asset://asset/../../etc/passwd',method:'GET'})).status).toBe(404);
  let closed=false;win.emit('close',{preventDefault:()=>closed=true});expect(closed).toBe(true);expect(win.visible).toBe(false);
  expect(menu.some(i=>i.label?.includes('暂停'))).toBe(true);
  await mod.exports.shutdown();rmSync(dir,{recursive:true,force:true});
});
