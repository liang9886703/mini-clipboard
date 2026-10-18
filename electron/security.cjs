'use strict';
function assertSender(event, contents, trustedUrl) {
  if (!contents || event.sender !== contents || !event.senderFrame || event.senderFrame !== contents.mainFrame || event.senderFrame.url !== trustedUrl) throw new Error('不受信任的页面请求');
}
function trustedDevUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'http:' || !['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error('开发服务必须使用本机 HTTP 根地址');
  return url.href;
}
function allowRendererRequest(value, {rendererDir,trustedUrl}) {
  try {
    const url=new URL(value),trusted=new URL(trustedUrl);
    if(url.protocol==='xiaoxiao-asset:')return /^xiaoxiao-asset:\/\/asset\/[a-f0-9]{64}\.(png|jpg|gif|webp)$/.test(value);
    if(url.protocol==='data:')return true;
    if(url.protocol==='blob:')return (trusted.protocol==='file:'&&value.startsWith('blob:null/'))||value.startsWith(trusted.protocol==='file:'?'blob:file://'+rendererDir+'/':'blob:'+trusted.origin+'/');
    if(trusted.protocol==='http:'&&['http:','ws:'].includes(url.protocol))return url.hostname===trusted.hostname&&url.port===trusted.port&&!url.username&&!url.password;
    if(url.protocol!=='file:'||trusted.protocol!=='file:')return false;
    const {fileURLToPath}=require('node:url');const path=require('node:path');
    const file=path.resolve(fileURLToPath(url)),root=path.resolve(rendererDir);
    return file.startsWith(root+path.sep);
  }catch{return false;}
}
module.exports = { assertSender, trustedDevUrl, allowRendererRequest };
