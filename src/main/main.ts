import { app, BrowserWindow, dialog, globalShortcut, ipcMain, screen } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULTS, type Bounds, type HotkeyName, type Message, type RegionName, type Settings } from '../shared';
import { parseLine, watchFolder } from './log';
import { fingerprint, recognize, sameImage, stopOcr } from './ocr';
import { captureRegion, overlaps, pickRegion } from './screen';
import { applyCorrections, isSeen, looksLikeQuest } from './text';
import { createTranslator } from './translate';

const TEST_LINE = '\\aNPC 1 Guard:Guard\\/a says to you, "Greetings, traveler! Bring me ten wolf pelts."';
const MAX_SEEN = 500;

let win: BrowserWindow;
let settings: Settings;
let settingsFile: string;
let seenFile: string;
let seen: string[] = [];
let translator: ReturnType<typeof createTranslator>;
let stopWatch = () => {};
let locked = false;
let picking = false;
let lastStatus = '';
let nextId = 1;
let queue: Promise<void> = Promise.resolve();

const send = (channel: string, data?: unknown) => {
  if (win && !win.isDestroyed()) win.webContents.send(channel, data);
};
const status = (text: string) => {
  if (text === lastStatus) return;
  lastStatus = text;
  send('status', text);
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const readJson = <T>(file: string, fallback: T): T => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
};

function update(patch: Partial<Settings>) {
  Object.assign(settings, patch);
  fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2));
  if ('opacity' in patch) win.setOpacity(settings.opacity);
  if ('folder' in patch) startWatching();
  if ('hotkeys' in patch) registerHotkeys();
  send('settings', settings);
}

// ---------- Перевод ----------
function enqueue(msg: Pick<Message, 'kind' | 'speaker' | 'urgent'>, paragraphs: string[]): Promise<void> {
  queue = queue.then(async () => {
    const text = paragraphs.join('\n');
    let ru: string | null = null;
    try {
      const out: string[] = [];
      for (const p of paragraphs) out.push(await translator.translate(p));
      ru = applyCorrections(out.join('\n'), settings.corrections);
    } catch (e) {
      status(`Ошибка перевода: ${(e as Error).message}`);
    }
    send('message', { ...msg, id: nextId++, text, ru } satisfies Message);
  });
  return queue;
}

function handleLine(line: string) {
  const msg = parseLine(line, { nearby: settings.nearby });
  if (msg) void enqueue({ kind: 'npc', speaker: msg.speaker, urgent: false }, [msg.text]);
}

// ---------- Квесты ----------
function remember(text: string) {
  if (isSeen(text, seen)) return;
  seen = [...seen, text].slice(-MAX_SEEN);
  fs.writeFileSync(seenFile, JSON.stringify(seen));
}

/** Прячет своё окно на время снимка */
async function withoutOverlay<T>(fn: () => Promise<T>): Promise<T> {
  win.setOpacity(0);
  await sleep(150);
  try {
    return await fn();
  } finally {
    win.setOpacity(settings.opacity);
  }
}

async function selectRegion(name: RegionName): Promise<boolean> {
  if (picking) return false;
  picking = true;
  try {
    const region = await withoutOverlay(() => pickRegion(win.getBounds()));
    if (!region) return false;
    update({ [name]: region });
    await sleep(400); // окно выбора должно исчезнуть с экрана до снимка
    return true;
  } catch (e) {
    status(`Ошибка: ${(e as Error).message}`);
    return false;
  } finally {
    picking = false;
  }
}

let reading = false;
async function readJournal() {
  if (reading || picking) return;
  if (!settings.journal && !(await selectRegion('journal'))) return;
  reading = true;
  try {
    const region = settings.journal!;
    status('Читаю квест...');
    const png = overlaps(region, win.getBounds())
      ? await withoutOverlay(() => captureRegion(region))
      : await captureRegion(region);
    const { paragraphs } = await recognize(png);
    if (!paragraphs.length) return status('Текст не найден. Откройте квест или выберите область заново');
    remember(paragraphs.join('\n'));
    await enqueue({ kind: 'quest', speaker: 'Квест', urgent: true }, paragraphs);
    if (lastStatus === 'Читаю квест...') status('Готово');
  } catch (e) {
    status(`Не удалось прочитать квест: ${(e as Error).message}`);
  } finally {
    reading = false;
  }
}

/** Следит за окном нового квеста: читает, когда картинка сменилась и замерла */
async function watchOffers() {
  let previous: Buffer | null = null;
  let done: Buffer | null = null;
  for (;;) {
    await sleep(settings.autoInterval * 1000);
    const region = settings.offer;
    if (!settings.autoQuest || !region || picking || reading) continue;
    if (win.isVisible() && overlaps(region, win.getBounds())) {
      status('Окно программы закрывает область нового квеста, сдвиньте его');
      continue;
    }
    try {
      const png = await captureRegion(region);
      const now = await fingerprint(png);
      const still = sameImage(previous, now);
      previous = now;
      if (!still || sameImage(done, now)) continue;
      done = now;
      const { paragraphs, confidence } = await recognize(png);
      const text = paragraphs.join('\n');
      if (!looksLikeQuest(text, confidence) || isSeen(text, seen)) continue;
      remember(text);
      void enqueue({ kind: 'quest', speaker: 'Новый квест', urgent: false }, paragraphs);
    } catch (e) {
      status(`Автоперевод квестов: ${(e as Error).message}`);
    }
  }
}

// ---------- Лог ----------
function startWatching() {
  stopWatch();
  stopWatch = () => {};
  if (!settings.folder) return status('Выберите папку EverQuest II в настройках');
  stopWatch = watchFolder(settings.folder, {
    onLine: handleLine,
    onFile: (f) => status(f ? `Слежу: ${path.basename(f)}` : 'Лог не найден. Введите /log в игре'),
    onError: (e) => status(`Не удалось прочитать лог: ${e.message}`),
  });
}

// ---------- Окно и клавиши ----------
function setLocked(on: boolean) {
  locked = on;
  win.setIgnoreMouseEvents(on);
  send('locked', on);
}

const ACTIONS: Record<HotkeyName, () => void> = {
  quest: () => void readJournal(),
  skip: () => send('skip'),
  lock: () => setLocked(!locked),
  hide: () => (win.isVisible() ? win.hide() : win.showInactive()),
};

function registerHotkeys() {
  globalShortcut.unregisterAll();
  const failed = (Object.keys(ACTIONS) as HotkeyName[]).filter((name) => {
    const key = settings.hotkeys[name];
    if (!key) return false;
    try {
      return !globalShortcut.register(key, ACTIONS[name]);
    } catch {
      return true;
    }
  });
  if (failed.length) status(`Клавиши заняты: ${failed.map((n) => settings.hotkeys[n]).join(', ')}`);
}

function visibleBounds(b: Bounds | null): Partial<Bounds> {
  const fits = b && screen.getAllDisplays().some(({ workArea: a }) =>
    b.x < a.x + a.width - 50 && b.x + b.width > a.x + 50 && b.y >= a.y && b.y < a.y + a.height - 50);
  return fits ? b : { width: 560, height: 440 };
}

function createWindow() {
  win = new BrowserWindow({
    ...visibleBounds(settings.bounds),
    minWidth: 440, minHeight: 220,
    frame: false, alwaysOnTop: true, fullscreenable: false, maximizable: false,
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
    fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2));
  });
  void win.loadFile(path.join(import.meta.dirname, 'index.html'));
}

function registerIpc() {
  ipcMain.handle('init', () => ({ settings, status: lastStatus }));
  ipcMain.handle('set', (_e, patch: Partial<Settings>) => update(patch));
  ipcMain.handle('choose-folder', async () => {
    const r = await dialog.showOpenDialog(win, { title: 'Папка EverQuest II', properties: ['openDirectory'] });
    if (!r.canceled) update({ folder: r.filePaths[0] });
  });
  ipcMain.handle('select-region', async (_e, name: RegionName) => void (await selectRegion(name)));
  ipcMain.handle('clear-region', (_e, name: RegionName) => update({ [name]: null }));
  ipcMain.handle('read-quest', () => readJournal());
  ipcMain.handle('forget-quests', () => {
    seen = [];
    fs.writeFileSync(seenFile, '[]');
    status('Список прочитанных квестов очищен');
  });
  ipcMain.handle('reset-settings', () => {
    const { folder, journal, offer, corrections } = settings; // это настраивали руками
    update({ ...structuredClone(DEFAULTS), folder, journal, offer, corrections, bounds: settings.bounds });
  });
  ipcMain.handle('suspend-hotkeys', (_e, on: boolean) => (on ? globalShortcut.unregisterAll() : registerHotkeys()));
  ipcMain.handle('test', () => handleLine(TEST_LINE));
  ipcMain.handle('quit', () => app.quit());
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => win?.show());
  void app.whenReady().then(() => {
    const dataDir = app.getPath('userData');
    settingsFile = path.join(dataDir, 'settings.json');
    seenFile = path.join(dataDir, 'seen-quests.json');
    const saved = readJson<Partial<Settings>>(settingsFile, {});
    settings = { ...structuredClone(DEFAULTS), ...saved, hotkeys: { ...DEFAULTS.hotkeys, ...saved.hotkeys } };
    seen = readJson<string[]>(seenFile, []);
    translator = createTranslator(dataDir, status);

    registerIpc();
    createWindow();
    startWatching();
    registerHotkeys();
    translator.loadModel().catch((e: Error) => status(`Ошибка: ${e.message}`));
    void watchOffers();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => {
    stopWatch();
    globalShortcut.unregisterAll();
    void stopOcr();
  });
}
