import { app, dialog, globalShortcut, ipcMain } from 'electron';
import path from 'node:path';
import { errorText, makeT, type Key, type T, type Vars } from '../i18n';
import { DEFAULTS, type HotkeyName, type Message, type RegionName, type Settings } from '../shared';
import { registerHotkeys } from './hotkeys';
import { parseLine, watchFolder } from './log';
import { stopOcr } from './ocr';
import { createOverlay, type Overlay } from './overlay';
import { createQuests } from './quests';
import { createSettings } from './settings';
import { applyCorrections } from './text';
import { createTranslator } from './translate';

const TEST_LINE = '\\aNPC 1 Guard:Guard\\/a says to you, "Greetings, traveler! Bring me ten wolf pelts."';

function start(): Overlay {
  const dataDir = app.getPath('userData');
  const store = createSettings(path.join(dataDir, 'settings.json'), app.getLocale());
  const settings = store.value;
  const overlay = createOverlay(settings, (bounds) => store.update({ bounds }));
  const t: T = (key, vars) => makeT(settings.uiLang)(key, vars);

  let statusText = '';
  let renderStatus = () => '';
  const status = (key: Key, vars: Vars = {}, error?: unknown) => {
    renderStatus = () => t(key, error === undefined ? vars : { ...vars, error: errorText(error, t) });
    sendStatus();
  };
  const sendStatus = () => {
    const text = renderStatus();
    if (text === statusText) return;
    statusText = text;
    overlay.send('status', text);
  };

  // ---------- Translation ----------
  const translator = createTranslator(dataDir, status, () => settings);
  const prepareTranslator = () => void translator.prepare().catch((e) => status('stError', {}, e));

  let pulling = false;
  async function pullModel() {
    if (pulling) return;
    pulling = true;
    await translator.pull().catch((e) => status('stPullError', {}, e));
    pulling = false;
  }

  let nextId = 1;
  let queue: Promise<unknown> = Promise.resolve(); // messages are shown in the order they arrived
  function show(msg: Pick<Message, 'kind' | 'speaker' | 'urgent'>, paragraphs: string[]): Promise<boolean> {
    const result = queue.then(async () => {
      const { lang } = settings;
      let translation: string | null = null;
      try {
        const out: string[] = [];
        for (const p of paragraphs) out.push(await translator.translate(p));
        translation = applyCorrections(out.join('\n'), settings.corrections[lang] ?? '');
      } catch (e) {
        status('stTranslateError', {}, e);
      }
      overlay.send('message', { ...msg, id: nextId++, text: paragraphs.join('\n'), lang, translation } satisfies Message);
      return translation !== null;
    });
    queue = result;
    return result;
  }

  // ---------- Log ----------
  const handleLine = (line: string) => {
    const msg = parseLine(line, { nearby: settings.nearby });
    if (msg) void show({ kind: 'npc', speaker: msg.speaker, urgent: false }, [msg.text]);
  };
  let stopWatch = () => {};
  function startWatching() {
    stopWatch();
    stopWatch = () => {};
    if (!settings.folder) return status('stChooseFolder');
    stopWatch = watchFolder(settings.folder, {
      onLine: handleLine,
      onFile: (f) => (f ? status('stWatching', { file: path.basename(f) }) : status('stNoLog')),
      onError: (e) => status('stLogError', {}, e),
    });
  }

  // ---------- Settings, quests, hotkeys ----------
  function update(patch: Partial<Settings>) {
    store.update(patch);
    const changed = (...keys: (keyof Settings)[]) => keys.some((k) => k in patch);
    if (changed('opacity')) overlay.win.setOpacity(settings.opacity);
    if (changed('folder')) startWatching();
    if (changed('hotkeys')) applyHotkeys();
    if (changed('lang', 'engine', 'ollamaModel', 'ollamaGpu')) prepareTranslator();
    if (changed('uiLang')) sendStatus();
    overlay.send('settings', settings);
  }

  const quests = createQuests({
    settings, update, overlay, t, status,
    seenFile: path.join(dataDir, 'seen-quests.json'),
    show: (speaker, paragraphs, urgent) => show({ kind: 'quest', speaker, urgent }, paragraphs),
  });

  const actions: Record<HotkeyName, () => void> = {
    quest: () => void quests.readJournal(),
    skip: () => overlay.send('skip'),
    lock: overlay.toggleLock,
    hide: overlay.toggleVisible,
  };
  function applyHotkeys() {
    const busy = registerHotkeys(settings.hotkeys, actions);
    if (busy.length) status('stKeysBusy', { keys: busy.join(', ') });
  }

  // ---------- Requests from the window ----------
  ipcMain.handle('init', () => ({ settings, status: statusText }));
  ipcMain.handle('set', (_e, patch: Partial<Settings>) => update(patch));
  ipcMain.handle('choose-folder', async () => {
    const r = await dialog.showOpenDialog(overlay.win, { title: t('folder'), properties: ['openDirectory'] });
    if (!r.canceled) update({ folder: r.filePaths[0] });
  });
  ipcMain.handle('select-region', async (_e, name: RegionName) => void (await quests.selectRegion(name)));
  ipcMain.handle('clear-region', (_e, name: RegionName) => update({ [name]: null }));
  ipcMain.handle('read-quest', () => quests.readJournal());
  ipcMain.handle('forget-quests', () => quests.forget());
  ipcMain.handle('reset-settings', () => {
    const { folder, lang, uiLang, journal, offer, corrections, bounds } = settings; // set up by hand, so keep them
    update({ ...structuredClone(DEFAULTS), folder, lang, uiLang, journal, offer, corrections, bounds });
  });
  ipcMain.handle('suspend-hotkeys', (_e, on: boolean) => (on ? globalShortcut.unregisterAll() : applyHotkeys()));
  ipcMain.handle('pull-model', () => pullModel());
  ipcMain.handle('test', () => handleLine(TEST_LINE));
  ipcMain.handle('quit', () => app.quit());

  app.on('will-quit', () => {
    stopWatch();
    quests.stop();
    globalShortcut.unregisterAll();
    void stopOcr();
  });

  startWatching();
  applyHotkeys();
  prepareTranslator();
  return overlay;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let overlay: Overlay | undefined;
  app.on('second-instance', () => overlay?.win.show());
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => (overlay = start()));
}
