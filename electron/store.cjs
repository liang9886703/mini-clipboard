'use strict';
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');
const DEFAULT_SETTINGS = Object.freeze({ captureEnabled: true, shortcut: 'Alt+Space', customCss: '', historyLimit: 300, hideOnCopy: true });
const MAX_TEXT_BYTES = 1024 * 1024;
const MAX_ASSET_BYTES = 20 * 1024 * 1024;
function truncateTitle(value) { let result='',size=0;for(const char of value){const bytes=Buffer.byteLength(char);if(size+bytes>200)break;result+=char;size+=bytes;}return result; }
function object(value) { if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('参数必须是对象'); }
function bounded(value, max, label) { if (typeof value !== 'string' || Buffer.byteLength(value) > max) throw new Error(`${label}超出限制`); return value; }
function validateInput(input, type) {
  object(input);
  if ('title' in input) bounded(input.title, 200, '标题（200 字节）');
  if ('text' in input) {
    bounded(input.text, MAX_TEXT_BYTES, '文本（1 MiB）');
    if (type === 'config') { try { JSON.parse(input.text); } catch { throw new Error('JSON 格式无效'); } }
  }
  if ('tags' in input && (!Array.isArray(input.tags) || input.tags.length > 20 || input.tags.some(t => typeof t !== 'string' || !t.trim() || Buffer.byteLength(t) > 40))) throw new Error('标签最多 20 个，每个 40 字节');
  if ('archived' in input && typeof input.archived !== 'boolean') throw new Error('归档值无效');
}
function imageFormat(bytes) {
  if (bytes.length >= 24 && bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return {ext:'.png',mime:'image/png'};
  if (bytes.length >= 4 && bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return {ext:'.jpg',mime:'image/jpeg'};
  if (bytes.length >= 10 && /^GIF8[79]a/.test(bytes.subarray(0,6).toString('ascii'))) return {ext:'.gif',mime:'image/gif'};
  if (bytes.length >= 12 && bytes.subarray(0,4).toString()==='RIFF' && bytes.subarray(8,12).toString()==='WEBP') return {ext:'.webp',mime:'image/webp'};
  return null;
}
class Store {
  constructor(dataDir) {
    this.dataDir = path.resolve(dataDir);
    fs.mkdirSync(this.dataDir, { recursive: true, mode: 0o700 });
    this.assetDir = path.join(this.dataDir, 'assets');
    fs.mkdirSync(this.assetDir, { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path.join(this.dataDir, 'clipboard.sqlite'));
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS clips(id TEXT PRIMARY KEY, payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS settings(id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL);');
    this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(this.db.prepare('SELECT payload FROM settings WHERE id=1').get()?.payload || '{}') };
  }
  state() { return { items: this.db.prepare('SELECT payload FROM clips ORDER BY json_extract(payload,\'$.createdAt\') DESC, rowid DESC').all().map(row => JSON.parse(row.payload)), settings: { ...this.settings } }; }
  get(id) { bounded(id, 100, '记录 ID'); const row = this.db.prepare('SELECT payload FROM clips WHERE id=?').get(id); if (!row) throw new Error('记录不存在'); return JSON.parse(row.payload); }
  update(id, input) {
    const old = this.get(id);object(input);
    if (Object.keys(input).some(key => !['title','text','tags','archived'].includes(key))) throw new Error('不支持的编辑字段');
    input=Object.fromEntries(Object.entries(input).filter(([,value])=>value!==undefined));validateInput(input, old.type);
    if (['file','image'].includes(old.type) && 'text' in input) throw new Error('附件不能编辑为文本');
    const item = { ...old, ...input, updatedAt: Date.now() };
    this.transaction(()=>{this.db.prepare('UPDATE clips SET payload=? WHERE id=?').run(JSON.stringify(item), id);this.prune();});this.cleanupAssets();return item;
  }
  create(input, source = '手动创建') {
    object(input);
    if (!['text','code','markdown','config'].includes(input.type) || typeof input.text !== 'string') throw new Error('文本类型无效');
    if (Object.keys(input).some(key => !['type','title','text','tags'].includes(key))) throw new Error('不支持的创建字段');
    input=Object.fromEntries(Object.entries(input).filter(([,value])=>value!==undefined));
    validateInput(input, input.type);
    const now = Date.now();
    const item = { id: randomUUID(), type: input.type, title: input.title || truncateTitle(input.text.split('\n')[0]) || '未命名', text: input.text, tags: input.tags || [], archived: false, createdAt: now, updatedAt: now, source };
    this.transaction(() => { this.db.prepare('INSERT INTO clips(id,payload) VALUES (?,?)').run(item.id, JSON.stringify(item)); this.prune(); });
    this.cleanupAssets(); return item;
  }
  createImage(bytes, title = '剪贴板图片') {
    if (!Buffer.isBuffer(bytes) || bytes.length > MAX_ASSET_BYTES) throw new Error('图片上限 20 MiB');
    const format = imageFormat(bytes); if (!format) throw new Error('不支持的图片格式');
    bounded(title, 200, '图片标题');
    let item;
    this.transaction(() => { item = this.insertAsset(bytes, title, format.ext, 'image', format.mime, '剪贴板'); this.prune(); });
    this.cleanupAssets(); return item;
  }
  resolveAsset(url) {
    if (typeof url !== 'string' || !/^xiaoxiao-asset:\/\/asset\/[a-f0-9]{64}\.(png|jpg|gif|webp)$/.test(url)) throw new Error('资源地址无效');
    const name = url.slice('xiaoxiao-asset://asset/'.length);
    const item = this.state().items.find(i=>i.assetName===name && i.type==='image');
    if (!item) throw new Error('资源不存在');
    const {bytes} = this.readImport(path.join(this.assetDir,name));
    const format = imageFormat(bytes); if (!format || format.mime !== item.mime || createHash('sha256').update(bytes).digest('hex') !== name.split('.')[0]) throw new Error('资源校验失败');
    return {bytes,mime:format.mime};
  }
  assetPath(name) { if (typeof name !== 'string' || !/^[a-f0-9]{64}\.[a-z0-9]{1,12}$/.test(name)) throw new Error('资源名称无效'); return path.join(this.assetDir,name); }
  readManagedAsset(item) {
    const {bytes}=this.readImport(this.assetPath(item.assetName));
    if(createHash('sha256').update(bytes).digest('hex') !== item.assetName.split('.')[0])throw new Error('资源校验失败');
    return bytes;
  }
  readImport(filePath) {
    if (typeof filePath !== 'string' || filePath.length > 4096 || filePath.includes('\0') || !path.isAbsolute(filePath)) throw new Error('文件路径无效');
    let fd;
    try {
      const stat = fs.lstatSync(filePath);
      if (!stat.isFile() || stat.isSymbolicLink()) throw new Error();
      // O_NOFOLLOW closes the final-component race; fstat checks the opened inode.
      fd = fs.openSync(filePath, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
      const opened = fs.fstatSync(fd);
      if (!opened.isFile() || opened.size > MAX_ASSET_BYTES) throw new Error();
      const bytes = Buffer.alloc(opened.size); let offset = 0;
      while (offset < bytes.length) { const n = fs.readSync(fd, bytes, offset, bytes.length-offset, offset); if (!n) break; offset += n; }
      if (offset !== bytes.length || fs.fstatSync(fd).size !== opened.size) throw new Error();
      return { bytes, title: truncateTitle(path.basename(filePath)), ext: /^\.[a-z0-9]{1,12}$/i.test(path.extname(filePath)) ? path.extname(filePath).toLowerCase() : '.bin' };
    } catch { throw new Error('无法导入：只接受普通文件（非符号链接），单个文件上限 20 MiB'); }
    finally { if (fd !== undefined) fs.closeSync(fd); }
  }
  importFiles(paths) {
    if (!Array.isArray(paths) || !paths.length || paths.length > 32) throw new Error('每次请选择 1–32 个文件');
    const files = paths.map(p => this.readImport(p));
    if (files.reduce((total,f)=>total+f.bytes.length,0) > 100*1024*1024) throw new Error('单次导入总量上限 100 MiB');
    const items = [];
    try {
      this.transaction(() => { for (const file of files) { const format = imageFormat(file.bytes); items.push(this.insertAsset(file.bytes, file.title, format?.ext || file.ext, format ? 'image' : 'file', format?.mime || 'application/octet-stream', '文件导入')); } this.prune(); });
    } catch (error) { this.cleanupAssets(); throw error; }
    this.cleanupAssets(); return items;
  }
  insertAsset(bytes, title, ext, type, mime, source) {
    const hash = createHash('sha256').update(bytes).digest('hex'); const assetName = hash + ext;
    const destination = path.join(this.assetDir, assetName);
    if (!fs.existsSync(destination)) fs.writeFileSync(destination, bytes, { flag: 'wx', mode: 0o600 });
    const now = Date.now();
    const item = { id: randomUUID(), type, title, text: '', mime, assetName, assetSize: bytes.length, filePaths: [destination], tags: [], archived: false, createdAt: now, updatedAt: now, source };
    if (type === 'image') item.previewUrl = 'xiaoxiao-asset://asset/' + assetName;
    this.db.prepare('INSERT INTO clips(id,payload) VALUES (?,?)').run(item.id, JSON.stringify(item)); return item;
  }
  cleanupAssets() {
    const used = new Set(this.state().items.map(i=>i.assetName).filter(Boolean));
    for (const name of fs.readdirSync(this.assetDir)) if (/^[a-f0-9]{64}\.[a-z0-9]{1,12}$/.test(name) && !used.has(name)) { try { fs.unlinkSync(path.join(this.assetDir, name)); } catch { /* Retry on the next cleanup; do not leak paths. */ } }
  }
  exportTo(destination) {
    const temp = destination + '.' + randomUUID() + '.partial'; let fd;
    try {
      fd=fs.openSync(temp,'wx',0o600);
      const write=value=>fs.writeSync(fd,value);
      const state=this.state();
      write('{"format":"xiaoxiao-clipboard","version":1,"exportedAt":'+Date.now()+',"settings":'+JSON.stringify(state.settings)+',"items":[');
      state.items.forEach((item,index)=>{const {filePaths,previewUrl,...portable}=item;write((index?',':'')+JSON.stringify(portable));});
      write('],"assets":[');let first=true;const seen=new Set();
      for(const item of state.items)if(item.assetName&&!seen.has(item.assetName)){
        const bytes=this.readManagedAsset(item);write((first?'':',')+JSON.stringify({name:item.assetName,mime:item.mime,base64:bytes.toString('base64')}));first=false;seen.add(item.assetName);
      }
      write(']}');fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;fs.renameSync(temp,destination);
    } catch {throw new Error('导出失败，请检查目标位置是否可写');}
    finally {if(fd!==undefined)fs.closeSync(fd);try{fs.unlinkSync(temp);}catch{}}
  }
  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); this.db.exec('COMMIT'); return result; } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }
  prune() {
    this.db.prepare("DELETE FROM clips WHERE id IN (SELECT id FROM clips WHERE json_extract(payload,'$.archived')=0 ORDER BY json_extract(payload,'$.createdAt') DESC, rowid DESC LIMIT -1 OFFSET ?)").run(this.settings.historyLimit);
  }
  updateSettings(patch) {
    object(patch);
    if(Object.keys(patch).some(key=>!Object.hasOwn(DEFAULT_SETTINGS,key)))throw new Error('不支持的设置字段');
    patch=Object.fromEntries(Object.entries(patch).filter(([,value])=>value!==undefined));
    for (const [key,value] of Object.entries(patch)) {
      if (!Object.hasOwn(DEFAULT_SETTINGS, key)) throw new Error('不支持的设置字段');
      if (['captureEnabled','hideOnCopy'].includes(key) && typeof value !== 'boolean') throw new Error('设置值无效');
      if (key === 'historyLimit' && (!Number.isInteger(value) || value < 1 || value > 10000)) throw new Error('历史条数应为 1–10000');
      if (key === 'shortcut' && (typeof value !== 'string' || value.length > 100 || !/^(?:(?:CommandOrControl|CmdOrCtrl|Command|Cmd|Control|Ctrl|Alt|Option|Shift|Super)\+)+(?:[A-Za-z0-9]|Space|Tab|Enter|Escape|F(?:[1-9]|1[0-9]|2[0-4]))$/.test(value))) throw new Error('快捷键格式无效');
      if (key === 'customCss') {
        bounded(value, 64*1024, '样式（64 KiB）');
        // Reject escape/comment obfuscation as well as any network/execution primitives.
        if (/[\\\\<>@]|\/\*|url\s*\(|(?:image-set|image|cross-fade|paint|element)\s*\(|expression\s*\(|javascript\s*:|behavior\s*:|-moz-binding|https?\s*:|file\s*:/i.test(value)) throw new Error('样式只允许本地静态规则，不支持外部资源');
      }
    }
    const next = { ...this.settings, ...patch };
    this.transaction(() => {
      this.db.prepare('INSERT INTO settings(id,payload) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload').run(JSON.stringify(next));
      const previous = this.settings; this.settings = next;
      try { this.prune(); } catch (error) { this.settings = previous; throw error; }
    });
    this.cleanupAssets(); return { ...this.settings };
  }
  delete(id) { this.get(id); this.transaction(() => this.db.prepare('DELETE FROM clips WHERE id=?').run(id)); this.cleanupAssets(); }
  close() { this.db.close(); }
}
module.exports = { Store, DEFAULT_SETTINGS, MAX_TEXT_BYTES, MAX_ASSET_BYTES };
