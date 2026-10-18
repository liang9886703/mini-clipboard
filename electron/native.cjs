'use strict';
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
function helperPath({ isPackaged, resourcesPath, appPath }) { return isPackaged ? path.join(resourcesPath,'native','clipboard-files') : path.join(appPath,'native','bin','clipboard-files'); }
class NativeFiles {
  constructor(binary, env = process.env) { this.binary = binary; this.env = env; this.available = false; try { fs.accessSync(binary, fs.constants.X_OK); this.available = true; } catch {} }
  run(command, input) {
    if (!this.available) return Promise.reject(new Error('原生文件剪贴板组件不可用'));
    return new Promise((resolve,reject)=>{
      const child = execFile(this.binary, [command], {env:this.env,timeout:3000,maxBuffer:256*1024,encoding:'utf8',windowsHide:true}, (error,stdout)=> {
        if (error) { reject(new Error('原生文件剪贴板操作失败')); return; }
        try { resolve(JSON.parse(stdout)); } catch { reject(new Error('原生剪贴板响应无效')); }
      });
      child.stdin.on('error',()=>{});
      child.stdin.end(input || '');
    });
  }
  async snapshot() {
    const value = await this.run('snapshot');
    if (!Number.isInteger(value.changeCount) || !Array.isArray(value.formats) || value.formats.length > 256 || value.formats.some(f=>typeof f!=='string'||f.length>1024) || !Array.isArray(value.filePaths) || value.filePaths.length>33 || value.filePaths.some(p=>typeof p!=='string'||p.length>4096) || typeof value.concealed !== 'boolean') throw new Error('原生剪贴板响应无效');
    return value;
  }
  async writeFiles(paths) {
    if (!Array.isArray(paths) || !paths.length || paths.length>32 || paths.some(p=>typeof p!=='string'||p.length>4096||!path.isAbsolute(p))) throw new Error('文件路径无效');
    const input=JSON.stringify(paths); if (Buffer.byteLength(input)>128*1024) throw new Error('文件列表过长');
    const result = await this.run('write-files',input); if (!result.ok) throw new Error('文件复制失败'); return result;
  }
}
module.exports = { NativeFiles, helperPath };
