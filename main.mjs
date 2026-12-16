import { app, BrowserWindow, dialog, globalShortcut, ipcMain, screen } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { createTranslator, parseLine, watchFolder } from './core.mjs';

const DEFAULTS = {
  folder: '', nearby: false, muted: false, voice: '', rate: 1.1, fontSize: 16, opacity: 0.92, bounds: null,
};
const TEST_LINE =
  '\\aNPC 1 Guard:Guard\\/a says to you, "Greetings, traveler! Bring me ten wolf pelts."';

let win;
let settings;
let settingsFile;
let translator;
let stopWatch = () => {};
let clickThrough = false;
let queue = Promise.resolve();
let lastStatus = '';

const send = (channel, data) => {
  if (win && !win.isDestroyed()) win.webContents.send(channel, data);
};
const status = (text) => {
  lastStatus = text;
  send('status', text);
};
const save = () => fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2));

function handleLine(line) {
  const msg = parseLine(line, { nearby: settings.nearby });
  if (!msg) return;
  queue = queue.then(async () => {
    try {
      send('message', { ...msg, ru: await translator.translate(msg.text) });
    } catch (e) {
      send('message', { ...msg, ru: null });
      status(`Ошибка перевода: ${e.message}`);
    }
  });
}

function startWatching() {
  stopWatch();
  if (!settings.folder) return status('Выберите папку EverQuest II в настройках');
  stopWatch = watchFolder(settings.folder, {
    onLine: handleLine,
    onFile: (f) => status(f ? `Слежу: ${path.basename(f)}` : 'Лог не найден. Введите /log в игре'),
    onError: (e) => status(`Не удалось прочитать лог: ${e.message}`),
  });
}

function setClickThrough(on) {
  clickThrough = on;
  win.setIgnoreMouseEvents(on);
  send('click-through', on);
}

function visibleBounds(b) {
  const fits = b && screen.getAllDisplays().some(({ workArea: a }) =>
    b.x < a.x + a.width - 50 && b.x + b.width > a.x + 50 && b.y >= a.y && b.y < a.y + a.height - 50);
  return fits ? b : { width: 540, height: 400 };
}

function createWindow() {
  win = new BrowserWindow({
    ...visibleBounds(settings.bounds),
    minWidth: 360,
    minHeight: 200,
    frame: false,
    alwaysOnTop: true,
    fullscreenable: false,
    maximizable: false,
    backgroundColor: '#14171c',
    title: 'EQ2 Speaker',
    webPreferences: {
      preload: path.join(import.meta.dirname, 'preload.cjs'),
      autoplayPolicy: 'no-user-gesture-required',
      backgroundThrottling: false,
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setOpacity(settings.opacity);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.on('close', () => {
    settings.bounds = win.getNormalBounds();
    save();
  });
  win.loadFile(path.join(import.meta.dirname, 'index.html'));
}

ipcMain.handle('init', () => ({ settings, status: lastStatus }));
ipcMain.handle('set', (_e, patch) => {
  for (const key of ['nearby', 'muted', 'voice', 'rate', 'fontSize', 'opacity'])
    if (key in patch) settings[key] = patch[key];
  if ('opacity' in patch) win.setOpacity(settings.opacity);
  save();
});
ipcMain.handle('choose-folder', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Папка EverQuest II',
    properties: ['openDirectory'],
  });
  if (!r.canceled) {
    settings.folder = r.filePaths[0];
    save();
    startWatching();
  }
  return settings.folder;
});
ipcMain.handle('test', () => handleLine(TEST_LINE));
ipcMain.handle('quit', () => app.quit());

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => win?.show());
  app.whenReady().then(() => {
    const dataDir = app.getPath('userData');
    settingsFile = path.join(dataDir, 'settings.json');
    settings = { ...DEFAULTS };
    try {
      Object.assign(settings, JSON.parse(fs.readFileSync(settingsFile, 'utf8')));
    } catch {
      // первый запуск
    }
    translator = createTranslator({ dataDir, onStatus: status });
    createWindow();

    const keys = {
      'Control+Alt+T': () => setClickThrough(!clickThrough),
      'Control+Alt+S': () => send('skip'),
      'Control+Alt+H': () => (win.isVisible() ? win.hide() : win.showInactive()),
    };
    const busy = Object.entries(keys).filter(([k, fn]) => !globalShortcut.register(k, fn));

    translator
      .loadModel()
      .catch((e) => status(`Ошибка: ${e.message}`))
      .then(() => {
        if (busy.length) status(`Клавиши заняты другой программой: ${busy.map(([k]) => k).join(', ')}`);
      });
    startWatching();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => {
    stopWatch();
    globalShortcut.unregisterAll();
  });
}
