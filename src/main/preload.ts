import { contextBridge, ipcRenderer } from 'electron';
import type { Api, RegionApi } from '../shared';

const on = <T>(channel: string) => (fn: (data: T) => void) => {
  ipcRenderer.on(channel, (_e, data: T) => fn(data));
};
const call = (channel: string) => (...args: unknown[]) => ipcRenderer.invoke(channel, ...args);

const api: Api = {
  init: call('init'),
  set: call('set'),
  chooseFolder: call('choose-folder'),
  selectRegion: call('select-region'),
  clearRegion: call('clear-region'),
  readQuest: call('read-quest'),
  forgetQuests: call('forget-quests'),
  resetSettings: call('reset-settings'),
  suspendHotkeys: call('suspend-hotkeys'),
  pullModel: call('pull-model'),
  test: call('test'),
  quit: call('quit'),
  onMessage: on('message'),
  onSettings: on('settings'),
  onStatus: on('status'),
  onLocked: on('locked'),
  onSkip: on('skip'),
};
const region: RegionApi = {
  init: call('region-init'),
  done: (rect) => ipcRenderer.send('region-done', rect),
};
contextBridge.exposeInMainWorld('eq2', api);
contextBridge.exposeInMainWorld('region', region);
