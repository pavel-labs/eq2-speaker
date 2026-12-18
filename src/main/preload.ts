import { contextBridge, ipcRenderer } from 'electron';
import type { Api, RegionApi } from '../shared';

function invoke(channel: string) {
  return (...args: unknown[]) => ipcRenderer.invoke(channel, ...args);
}

function subscribe<T>(channel: string) {
  return (callback: (data: T) => void) => {
    ipcRenderer.on(channel, (_event, data: T) => callback(data));
  };
}

const api: Api = {
  init: invoke('init'),
  updateSettings: invoke('update-settings'),
  resetSettings: invoke('reset-settings'),
  chooseFolder: invoke('choose-folder'),
  selectRegion: invoke('select-region'),
  clearRegion: invoke('clear-region'),
  readQuest: invoke('read-quest'),
  forgetQuests: invoke('forget-quests'),
  suspendHotkeys: invoke('suspend-hotkeys'),
  pullModel: invoke('pull-model'),
  testTranslation: invoke('test-translation'),
  synthesize: invoke('synthesize'),
  installUpdate: invoke('install-update'),
  quit: invoke('quit'),
  onMessage: subscribe('message'),
  onSettings: subscribe('settings'),
  onStatus: subscribe('status'),
  onLocked: subscribe('locked'),
  onSkip: subscribe('skip'),
  onUpdateReady: subscribe('update-ready'),
};

const region: RegionApi = {
  init: invoke('region-init'),
  done: (rect) => ipcRenderer.send('region-done', rect),
};

contextBridge.exposeInMainWorld('questlingo', api);
contextBridge.exposeInMainWorld('region', region);
