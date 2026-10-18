'use strict';
const { app, BrowserWindow, ipcMain, clipboard, nativeImage, globalShortcut, Tray, Menu, protocol, dialog, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { ClipboardBackend } = require('./backend.cjs');
const { NativeFiles, helperPath } = require('./native.cjs');
const { assertSender, trustedDevUrl, allowRendererRequest } = require('./security.cjs');
let win, tray, backend, quitting = false, activeShortcut, closing;
let trustedUrl;
protocol.registerSchemesAsPrivileged([{scheme:'xiaoxiao-asset',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}]);
function showWindow() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show(); win.focus(); win.webContents.send('xiaoxiao:windowShown');
}
function toggleWindow() { if (win?.isVisible()) win.hide(); else showWindow(); }
function registerShortcut(value) {
  if (activeShortcut) globalShortcut.unregister(activeShortcut);
  activeShortcut = undefined;
  try { if(globalShortcut.register(value,toggleWindow)){activeShortcut=value;return true;} } catch {}
  return false;
}
function updateTray() {
  if(!tray || !backend)return;
  const state=backend.getState();
  tray.setContextMenu(Menu.buildFromTemplate([
    {label:'显示 / 隐藏小小剪切板',click:toggleWindow},
    {label:state.settings.captureEnabled?'暂停自动记录':'继续自动记录',click:()=>{void backend.updateSettings({captureEnabled:!backend.store.settings.captureEnabled}).catch(()=>{});}},
    {type:'separator'},
    {label:'退出小小剪切板',click:()=>app.quit()},
  ]));
}
function pushState(state) { if(win&&!win.isDestroyed())win.webContents.send('xiaoxiao:stateChanged',state);updateTray(); }
async function shutdown() {
  if(!closing)closing=(async()=>{globalShortcut.unregisterAll();if(backend)await backend.close();tray?.destroy();})();
  return closing;
}
function safeFailure(error) {
  if (error?.message === 'JSON 格式无效') return new Error('JSON 格式无效');
  return new Error('操作失败，请检查输入或文件权限后重试（文本上限 1 MiB，单个附件上限 20 MiB）');
}
function registerIpc() {
  const handlers={
    getState:()=>backend.getState(),createClip:input=>backend.createClip(input),updateClip:(id,input)=>backend.updateClip(id,input),deleteClip:id=>backend.deleteClip(id),copyClip:id=>backend.copyClip(id),
    importDropped:paths=>backend.importDropped(paths),captureNow:()=>backend.captureNow(),updateSettings:patch=>backend.updateSettings(patch),
    importFiles:async()=>{
      const result=await dialog.showOpenDialog(win,{title:'导入普通文件（单个最大 20 MiB）',properties:['openFile','multiSelections'],buttonLabel:'导入'});
      return result.canceled?backend.getState():backend.importDropped(result.filePaths);
    },
    exportData:async()=>{
      const result=await dialog.showSaveDialog(win,{title:'导出完整剪贴板（包含附件，可能含敏感内容）',defaultPath:'小小剪切板备份.json',filters:[{name:'JSON 完整备份',extensions:['json']}],buttonLabel:'导出'});
      if(result.canceled||!result.filePath)return {canceled:true};
      backend.store.exportTo(result.filePath);return {canceled:false,path:result.filePath};
    },
    openDataFolder:async()=>{const error=await shell.openPath(backend.store.dataDir);if(error)throw new Error('打开数据目录失败');},
    windowAction:async action=>{
      switch(action){
        case 'hide':win.hide();break;
        case 'minimize':win.minimize();break;
        case 'toggleSize':{const wide=win.getBounds().width>500;win.setSize(wide?458:860,wide?660:720,true);break;}
        case 'quit':app.quit();break;
        default:throw new Error('窗口操作无效');
      }
    },
  };
  for(const [name,handler]of Object.entries(handlers))ipcMain.handle('xiaoxiao:'+name,async(event,...args)=>{
    assertSender(event,win?.webContents,trustedUrl);
    try{return await handler(...args);}catch(error){throw safeFailure(error);}
  });
}
async function bootstrap() {
  const appPath=app.getAppPath();
  trustedUrl=!app.isPackaged&&process.env.VITE_DEV_SERVER_URL?trustedDevUrl(process.env.VITE_DEV_SERVER_URL):pathToFileURL(path.join(appPath,'dist','index.html')).href;
  win=new BrowserWindow({width:458,height:660,minWidth:420,minHeight:540,frame:false,transparent:true,vibrancy:'popover',visualEffectState:'active',backgroundColor:'#00000000',hasShadow:true,alwaysOnTop:true,show:false,resizable:true,skipTaskbar:true,title:'小小剪切板',icon:path.join(appPath,'assets','app-icon.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,allowRunningInsecureContent:false,backgroundThrottling:false,spellcheck:false}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',event=>event.preventDefault());
  win.webContents.on('will-frame-navigate',event=>event.preventDefault());
  win.webContents.on('will-attach-webview',event=>event.preventDefault());
  win.webContents.session.webRequest.onBeforeRequest((details,callback)=>callback({cancel:!allowRendererRequest(details.url,{rendererDir:path.join(appPath,'dist'),trustedUrl})}));
  win.webContents.session.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
  win.webContents.session.setPermissionCheckHandler(()=>false);
  win.on('close',event=>{if(!quitting){event.preventDefault();win.hide();}});
  win.on('show',()=>{win.webContents.send('xiaoxiao:windowShown');});
  win.once('ready-to-show',showWindow);
  const native=new NativeFiles(helperPath({isPackaged:app.isPackaged,resourcesPath:process.resourcesPath,appPath}));
  backend=new ClipboardBackend({dataDir:process.env.XIAOXIAO_DATA_DIR||app.getPath('userData'),clipboard,native,nativeImage,appVersion:app.getVersion(),platform:process.platform,onChanged:pushState,hide:()=>win.hide(),registerShortcut});
  protocol.handle('xiaoxiao-asset',request=>{
    try{
      if(request.method!=='GET')return new Response(null,{status:405});
      const {bytes,mime}=backend.store.resolveAsset(request.url);
      return new Response(bytes,{headers:{'Content-Type':mime,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; sandbox"}});
    }catch{return new Response(null,{status:404});}
  });
  let icon;
  const trayPath=path.join(appPath,'assets','trayTemplate.png');
  if(fs.existsSync(trayPath))icon=nativeImage.createFromPath(trayPath);
  if(!icon||icon.isEmpty())icon=nativeImage.createFromBuffer(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6ZYAAAAASUVORK5CYII=','base64'));
  if(icon.resize)icon=icon.resize({width:18,height:18});
  icon.setTemplateImage(true);tray=new Tray(icon);tray.setToolTip('小小剪切板 · ⌥ Space');tray.on('click',toggleWindow);updateTray();
  Menu.setApplicationMenu(null);
  app.dock?.hide();
  registerIpc();await backend.start();
  if(trustedUrl.startsWith('file:'))await win.loadFile(path.join(appPath,'dist','index.html'));else await win.loadURL(trustedUrl);
}
app.on('second-instance',showWindow);app.on('activate',showWindow);app.on('window-all-closed',()=>{});
app.on('before-quit',event=>{if(!quitting){event.preventDefault();quitting=true;void shutdown().finally(()=>app.quit());}});
module.exports.shutdown=shutdown;
if(process.env.XIAOXIAO_TEST_MODE!=='1'&&!app.requestSingleInstanceLock()){app.quit();module.exports.ready=Promise.resolve();}
else module.exports.ready=app.whenReady().then(bootstrap).catch(()=>{dialog.showErrorBox?.('小小剪切板无法启动','请检查应用数据目录是否可写，或重新安装应用。');quitting=true;app.quit();});
