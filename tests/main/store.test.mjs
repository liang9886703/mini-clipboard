import { test, expect } from 'vitest';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, symlinkSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const require = createRequire(import.meta.url);
function moduleApi() { try { return require('../../electron/store.cjs'); } catch (e) { if (e.code === 'MODULE_NOT_FOUND') return {}; throw e; } }
const dirs = [];
test('rejects untrusted create/edit payloads including malformed JSON and bounded text/tags', () => {
  const db = store();
  expect(moduleApi().MAX_TEXT_BYTES).toBe(1024 * 1024);
  for (const payload of [null, {type:'file',text:'x'}, {type:'text',text:'x'.repeat(1024*1024+1)}, {type:'text',text:'ok',tags:['x'.repeat(41)]}, {type:'config',text:'{ invalid'}, {type:'text',text:'x',title:'x'.repeat(201)}]) {
    expect(() => db.create(payload)).toThrow();
  }
  const clip = db.create({type:'config',text:'{"ok":true}'});
  expect(() => db.update(clip.id, {text:'{bad'})).toThrow(/JSON/);
  expect(db.state().items[0].text).toBe('{"ok":true}');
  db.close();
});
test('settings persist and pruning keeps archived clips while deletes survive reopening', () => {
  let db = store(); const dir = db.dataDir;
  const archived = db.create({type:'text',text:'keep forever'});
  db.update(archived.id, {archived:true,title:'Archive',tags:['keep']});
  db.updateSettings({historyLimit:2,captureEnabled:false,hideOnCopy:false,shortcut:'CommandOrControl+Shift+Space',customCss:'.card { color: red; }'});
  for (let n=0;n<4;n++) db.create({type:'text',text:`entry-${n}`});
  expect(db.state().items.map(i=>i.text).sort()).toEqual(['entry-2','entry-3','keep forever']);
  db.delete(archived.id); db.close(); db = new (moduleApi().Store)(dir);
  expect(db.state().settings.historyLimit).toBe(2);
  expect(db.state().settings.captureEnabled).toBe(false);
  expect(db.state().items).toHaveLength(2);
  for (const patch of [{historyLimit:0},{historyLimit:10001},{captureEnabled:'true'},{shortcut:'bad\nkey'},{customCss:'@import "https://evil.test";'},{customCss:'x {background: u\\\\rl(https://evil.test)}'},{customCss:'x {background: image-set("//evil.test/image.png" 1x)}'},{unexpected:true}]) expect(()=>db.updateSettings(patch)).toThrow();
  expect(db.state().settings.historyLimit).toBe(2); db.close();
});
test('imports durable hashed assets instead of original paths and rejects unsafe/oversized files atomically', () => {
  const db = store(); const original = join(db.dataDir,'original.txt'); writeFileSync(original,'retained bytes');
  expect(moduleApi().MAX_ASSET_BYTES).toBe(20*1024*1024);
  db.importFiles([original]); const item = db.state().items[0];
  expect(item.type).toBe('file'); expect(item.filePaths[0]).not.toBe(original);
  expect(item.assetSize).toBe(14); expect(item.assetName).toMatch(/^[a-f0-9]{64}\.txt$/);
  rmSync(original); expect(readFileSync(item.filePaths[0],'utf8')).toBe('retained bytes');
  const link = join(db.dataDir,'link.txt'); symlinkSync(item.filePaths[0], link);
  const big = join(db.dataDir,'big'); writeFileSync(big,Buffer.alloc(20*1024*1024+1));
  for (const paths of [[link],[db.dataDir],[big],['relative'],[item.filePaths[0],link]]) expect(()=>db.importFiles(paths)).toThrow();
  expect(db.state().items).toHaveLength(1);
  db.delete(item.id); expect(existsSync(item.filePaths[0])).toBe(false); db.close();
});
test('image assets are previewed only through a confined non-executable protocol', () => {
  const db = store();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6ZYAAAAASUVORK5CYII=', 'base64');
  const item = db.createImage(png);
  expect(item.type).toBe('image'); expect(item.previewUrl).toMatch(/^xiaoxiao-asset:\/\/asset\//);
  expect(db.resolveAsset(item.previewUrl)).toEqual({bytes:png,mime:'image/png'});
  for (const url of ['file:///etc/passwd','xiaoxiao-asset://evil/'+item.assetName,'xiaoxiao-asset://asset/../clipboard.sqlite','xiaoxiao-asset://asset/%2e%2e%2fclipboard.sqlite',item.previewUrl+'?x=1',item.previewUrl+'#x']) expect(()=>db.resolveAsset(url)).toThrow();
  expect(()=>db.createImage(Buffer.alloc(20*1024*1024+1))).toThrow(/20 MiB/);
  expect(()=>db.createImage(Buffer.from('<svg onload="alert(1)"/>'))).toThrow();
  const saved = join(db.dataDir,'pixel.png'); writeFileSync(saved,png); db.importFiles([saved]);
  expect(db.state().items[0].type).toBe('image'); db.close();
});
test('exports a self-contained UTF-8 JSON archive with embedded bytes and no machine-local file paths', () => {
  const db=store();db.create({type:'text',text:'portable note',tags:['export']});
  const file=join(db.dataDir,'source.bin');writeFileSync(file,Buffer.from([0,1,2,255]));db.importFiles([file]);
  const output=join(db.dataDir,'export.json');db.exportTo(output);
  const archive=JSON.parse(readFileSync(output,'utf8'));expect(archive.format).toBe('xiaoxiao-clipboard');expect(archive.version).toBe(1);
  expect(archive.items).toHaveLength(2);expect(archive.items.every(item=>!item.filePaths&&!item.previewUrl)).toBe(true);
  expect(Buffer.from(archive.assets[0].base64,'base64')).toEqual(Buffer.from([0,1,2,255]));expect(archive.settings.historyLimit).toBe(300);db.close();
});
test('unarchiving respects the unarchived retention limit and removes orphan managed bytes',()=>{
  const db=store();const source=join(db.dataDir,'pruned.bin');writeFileSync(source,'prune bytes');
  const item=db.importFiles([source])[0];db.update(item.id,{archived:true});db.updateSettings({historyLimit:2});
  db.create({type:'text',text:'newer-1'});db.create({type:'text',text:'newer-2'});
  db.update(item.id,{archived:false});expect(db.state().items).toHaveLength(2);expect(existsSync(item.filePaths[0])).toBe(false);
  const next=db.importFiles([source])[0];db.create({type:'text',text:'newer-3'});db.create({type:'text',text:'newer-4'});
  expect(existsSync(next.filePaths[0])).toBe(false);db.close();
});
test('lowering historyLimit garbage-collects pruned managed files without deleting shared assets',()=>{
  const db=store();const original=join(db.dataDir,'shared.dat');writeFileSync(original,'shared');
  const first=db.importFiles([original])[0];const second=db.importFiles([original])[0];db.update(first.id,{archived:true});
  db.updateSettings({historyLimit:1});db.create({type:'text',text:'replace unarchived file'});
  expect(existsSync(first.filePaths[0])).toBe(true);db.delete(first.id);expect(existsSync(first.filePaths[0])).toBe(false);
  const another=db.importFiles([original])[0];db.create({type:'text',text:'last'});db.updateSettings({historyLimit:2});
  const oldest=db.importFiles([original])[0];db.create({type:'text',text:'newest'});db.updateSettings({historyLimit:1});expect(existsSync(oldest.filePaths[0])).toBe(false);db.close();
});
test('auto-generated Unicode titles stay within the same 200-byte bound as edited titles',()=>{
  const db=store();const text='双叶🍬'.repeat(60);const item=db.create({type:'text',text});expect(Buffer.byteLength(item.title)).toBeLessThanOrEqual(200);expect(item.title).not.toContain('\ufffd');
  db.update(item.id,{title:item.title});expect(db.state().items[0].text).toBe(text);
  const source=join(db.dataDir,'叶'.repeat(70)+'.txt');writeFileSync(source,'data');const imported=db.importFiles([source])[0];expect(Buffer.byteLength(imported.title)).toBeLessThanOrEqual(200);db.close();
});
test('optional contract properties may be explicitly undefined without clearing persisted fields',()=>{
  const db=store();const item=db.create({type:'text',text:'auto title',title:undefined,tags:undefined});expect(item.title).toBe('auto title');expect(item.tags).toEqual([]);
  db.update(item.id,{title:undefined,text:undefined,tags:undefined,archived:undefined});expect(db.state().items[0]).toMatchObject({title:'auto title',text:'auto title',tags:[],archived:false});
  db.updateSettings({captureEnabled:undefined});expect(db.state().settings.captureEnabled).toBe(true);db.close();
});
function store() { const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'xiaoxiao-store-')); dirs.push(dir); return new (moduleApi().Store)(dir); }
test('SQLite stores an empty production history and persists a created clip across reopen', () => {
  expect(moduleApi().Store).toBeTypeOf('function');
  let db = store(); const dir = db.dataDir;
  expect(db.state().items).toEqual([]);
  const item = db.create({ type: 'text', text: 'private test', tags: ['work'] });
  expect(item.title).toBe('private test');
  db.close(); db = new (moduleApi().Store)(dir);
  expect(db.state().items).toEqual([item]); db.close();
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});
