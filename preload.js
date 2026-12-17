'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hub', {
  loadFeed: force => ipcRenderer.invoke('feed:load', force),
  state: id => ipcRenderer.invoke('product:state', id),
  run: id => ipcRenderer.invoke('product:run', id),
  install: (id, platform) => ipcRenderer.invoke('product:install', id, platform),
  openWeb: (id, url) => ipcRenderer.invoke('product:web', id, url),
  appInfo: () => ipcRenderer.invoke('hub:appinfo'),
  quit: () => ipcRenderer.invoke('hub:quit'),
  fullscreen: () => ipcRenderer.invoke('hub:fullscreen'),
  onProgress: cb => ipcRenderer.on('install:progress', (_e, p) => cb(p)),
  // The hub came back to the front: a program may have been installed, updated or removed while it was behind
  // something else, so the catalogue asks the machine again instead of redrawing what it already had.
  onFocus: cb => ipcRenderer.on('hub:focus', () => cb()),
  // The updater the shell installs (updater.cjs): check asks the shared version route, apply downloads,
  // verifies the checksum and hands off. The panel says what is happening while it does.
  update: {
    check: () => ipcRenderer.invoke('update:check'),
    apply: () => ipcRenderer.invoke('update:apply'),
    onProgress: cb => ipcRenderer.on('update:progress', (_e, p) => cb(p)),
    // The shell asks on launch and on a schedule; this is how the panel hears the answer without
    // asking itself, which is what makes the notice appear while the app just sits there.
    onState: cb => ipcRenderer.on('update:state', (_e, s) => cb(s))
  }
});
