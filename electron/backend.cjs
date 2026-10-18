'use strict';
const { Store, MAX_TEXT_BYTES } = require('./store.cjs');
const { CaptureMonitor, classifyText, concealed } = require('./capture.cjs');
class ClipboardBackend {
  constructor({dataDir,clipboard,native,nativeImage,appVersion,platform,onChanged=()=>{},hide=()=>{},registerShortcut=()=>false}) {
    this.store = new Store(dataDir); Object.assign(this,{clipboard,native,nativeImage,onChanged,hide,registerShortcut});
    this.runtime={platform,appVersion,dataDir:this.store.dataDir,shortcutRegistered:false,nativeFiles:!!native?.available};
    this.monitor=new CaptureMonitor({readMeta:()=>this.readMeta(),readContent:meta=>this.readContent(meta),capture:data=>this.capture(data),onError:message=>{this.runtime.captureError=message;this.emit();}});
  }
  getState(){return {...this.store.state(),runtime:{...this.runtime}};}
  emit(){const state=this.getState();this.onChanged(state);return state;}
  async initialize(){this.runtime.shortcutRegistered=!!this.registerShortcut(this.store.settings.shortcut); await this.monitor.setEnabled(this.store.settings.captureEnabled);return this.getState();}
  async readMeta(){
    const formats=this.clipboard.availableFormats();
    const snapshot=await this.native.snapshot();
    return {...snapshot,formats:[...new Set([...formats,...snapshot.formats])],token:snapshot.changeCount};
  }
  async readContent(meta){
    if (concealed(meta)) return null;
    let content;
    if (meta.filePaths.length) {
      if(meta.filePaths.length>32) throw new Error('文件过多');
      content={type:'file',filePaths:meta.filePaths};
    } else {
      const image=this.clipboard.readImage();
      if (!image.isEmpty()) {
        const {width,height}=image.getSize();
        if(width*height>40*1000*1000) throw new Error('图片像素过多');
        content={type:'image',bytes:image.toPNG()};
      } else {
        const text=this.clipboard.readText();
        if (Buffer.byteLength(text)>MAX_TEXT_BYTES) throw new Error('文本上限 1 MiB');
        content=text ? {type:classifyText(text),text} : null;
      }
    }
    const after=await this.readMeta(); if(after.token!==meta.token || concealed(after)) throw new Error('剪贴板已变化');
    return content;
  }
  capture(data){
    if(data.type==='file')this.store.importFiles(data.filePaths);
    else if(data.type==='image')this.store.createImage(data.bytes);
    else this.store.create({type:data.type,text:data.text},'剪贴板');
    return this.emit();
  }
  async captureNow(){await this.monitor.poll(true);return this.getState();}
  importDropped(paths){this.store.importFiles(paths);return this.emit();}
  createClip(input){this.store.create(input);return this.emit();}
  updateClip(id,input){this.store.update(id,input);return this.emit();}
  deleteClip(id){this.store.delete(id);return this.emit();}
  async copyClip(id){
    const item=this.store.get(id);
    try {await this.monitor.copy(async()=>{
      if(item.type==='file') { this.store.readManagedAsset(item); await this.native.writeFiles([this.store.assetPath(item.assetName)]); }
      else if(item.type==='image') { const bytes=this.store.readManagedAsset(item); const image=this.nativeImage.createFromBuffer(bytes); if(image.isEmpty())throw new Error('图片不可读');this.clipboard.writeImage(image); }
      else this.clipboard.writeText(item.text);
    }); if(this.store.settings.hideOnCopy)this.hide(); return {ok:true,message:'已复制'};}
    catch {return {ok:false,message:'复制失败，请重试'};}
  }
  async updateSettings(patch){const old=this.store.settings;this.store.updateSettings(patch);if('shortcut' in patch)this.runtime.shortcutRegistered=!!this.registerShortcut(this.store.settings.shortcut);if(old.captureEnabled!==this.store.settings.captureEnabled)await this.monitor.setEnabled(this.store.settings.captureEnabled);return this.emit();}
  async start(interval = 450){
    clearTimeout(this.timer);this.stopped=false;await this.initialize();
    const tick=async()=>{if(this.stopped)return;await this.monitor.poll();if(!this.stopped)this.timer=setTimeout(tick,interval);};
    this.timer=setTimeout(tick,interval);return this.getState();
  }
  async close(){clearTimeout(this.timer);this.stopped=true;await this.monitor.queue;this.store.close();}
}
module.exports={ClipboardBackend};
