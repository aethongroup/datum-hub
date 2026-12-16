'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hub', {
  loadFeed: force => ipcRenderer.invoke('feed:load', force),
  state: id => ipcRenderer.invoke('product:state', id),
  run: id => ipcRenderer.invoke('product:run', id),
  install: (id, platform) => ipcRenderer.invoke('product:install', id, platform),
  openWeb: (id, url) => ipcRenderer.invoke('product:web', id, url),
  quit: () => ipcRenderer.invoke('hub:quit'),
  fullscreen: () => ipcRenderer.invoke('hub:fullscreen'),
  onProgress: cb => ipcRenderer.on('install:progress', (_e, p) => cb(p))
});
