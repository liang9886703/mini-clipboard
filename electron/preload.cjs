'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');
const invoke = (method, ...args) => ipcRenderer.invoke(`xiaoxiao:${method}`, ...args);
function subscribe(channel, callback, withState) {
  if (typeof callback !== 'function') throw new Error('回调无效');
  const listener = (_event, state) => withState ? callback(state) : callback();
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}
contextBridge.exposeInMainWorld('xiaoxiao', Object.freeze({
  getState: () => invoke('getState'),
  createClip: input => invoke('createClip', input),
  updateClip: (id, input) => invoke('updateClip', id, input),
  deleteClip: id => invoke('deleteClip', id),
  copyClip: id => invoke('copyClip', id),
  importFiles: () => invoke('importFiles'),
  importDropped: async files => {
    if (!Array.isArray(files) || !files.length || files.length > 32) throw new Error('每次请选择 1–32 个文件');
    const paths = files.map(file => { const value = webUtils.getPathForFile(file); if (!value) throw new Error('请拖入本机普通文件，单文件上限 20 MiB'); return value; });
    return invoke('importDropped', paths);
  },
  captureNow: () => invoke('captureNow'),
  updateSettings: patch => invoke('updateSettings', patch),
  exportData: () => invoke('exportData'),
  openDataFolder: () => invoke('openDataFolder'),
  windowAction: action => invoke('windowAction', action),
  onStateChanged: callback => subscribe('xiaoxiao:stateChanged', callback, true),
  onWindowShown: callback => subscribe('xiaoxiao:windowShown', callback, false),
}));
