import { test, expect } from 'vitest';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
function api() { try { return require('../../electron/capture.cjs'); } catch(e) { if(e.code==='MODULE_NOT_FOUND') return {}; throw e; } }
test('pause/resume and own copies reset baseline; concealed data never enters history; errors recover visibly', async () => {
  let current={token:1,text:'old',formats:[]}; let throws=false; const captured=[], errors=[];
  const monitor=new (api().CaptureMonitor)({readMeta:async()=>{if(throws) throw new Error('secret payload'); return {...current};},readContent:async(meta)=>({text:meta.text}),capture:async(data)=>captured.push(data.text),onError:e=>errors.push(e)});
  await monitor.start(); await monitor.setEnabled(false);
  current={...current,token:2,text:'while paused'}; await monitor.poll(); await monitor.setEnabled(true); await monitor.poll(); expect(captured).toEqual([]);
  await monitor.copy(async()=>{current={...current,token:3,text:'own copy'};}); await monitor.poll(); expect(captured).toEqual([]);
  current={...current,token:4,text:'password',formats:['org.nspasteboard.ConcealedType']}; await monitor.poll(true); expect(captured).toEqual([]);
  throws=true; await monitor.poll(); expect(errors.at(-1)).toBe('剪贴板读取失败，请重试');
  throws=false; current={token:5,text:'recovered',formats:[]}; await monitor.poll(); expect(captured).toEqual(['recovered']); expect(errors.at(-1)).toBe(undefined);
});
test('classifies clipboard JSON, fenced/structured Markdown, code and plain text', () => {
  for (const [text,type] of [['{"x":1}','config'],['# Heading\n\n- one','markdown'],['```ts\nconst x = 1\n```','markdown'],['const answer = () => 42;','code'],['hello from clipboard','text']]) expect(api().classifyText(text)).toBe(type);
});
test('monitor skips startup and serializes background changes including A→B→A', async () => {
  expect(api().CaptureMonitor).toBeTypeOf('function');
  let current={token:1,text:'startup',formats:[]}; let running=0,maxRunning=0;
  const captured=[]; const errors=[];
  const monitor=new (api().CaptureMonitor)({
    readMeta:async()=>{running++; maxRunning=Math.max(maxRunning,running); await new Promise(r=>setTimeout(r,2)); running--; return {...current};},
    readContent:async(meta)=>({type:'text',text:meta.text}),
    capture:async(data)=>captured.push(data.text),onError:e=>errors.push(e)
  });
  await monitor.start(); expect(captured).toEqual([]);
  current={...current,token:2,text:'A'}; await Promise.all([monitor.poll(),monitor.poll(),monitor.poll()]);
  current={...current,token:3,text:'B'}; await monitor.poll();
  current={...current,token:4,text:'A'}; await monitor.poll();
  expect(captured).toEqual(['A','B','A']); expect(maxRunning).toBe(1); expect(errors).toEqual([]);
});
