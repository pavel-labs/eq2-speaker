const { contextBridge, ipcRenderer } = require('electron');

const on = (channel) => (fn) => ipcRenderer.on(channel, (_e, data) => fn(data));

contextBridge.exposeInMainWorld('eq2', {
  init: () => ipcRenderer.invoke('init'),
  set: (patch) => ipcRenderer.invoke('set', patch),
  chooseFolder: () => ipcRenderer.invoke('choose-folder'),
  test: () => ipcRenderer.invoke('test'),
  quit: () => ipcRenderer.invoke('quit'),
  onMessage: on('message'),
  onStatus: on('status'),
  onSkip: on('skip'),
  onClickThrough: on('click-through'),
});
