import { app, dialog, globalShortcut, ipcMain } from 'electron';
import path from 'node:path';
import {
  getErrorMessage,
  getT,
  type TFunction,
  type TranslationKey,
  type TranslationParams,
} from '../i18n';
import {
  DEFAULT_SETTINGS,
  type HotkeyName,
  type Message,
  type MessageSource,
  type RegionName,
  type Settings,
} from '../shared';
import { applyCorrections } from '../text';
import { findPiperVoice, getDefaultNarrator, getPiperVoices } from '../voices';
import { registerHotkeys } from './hotkeys';
import { LogWatcher, parseLine } from './log';
import { stopOcr } from './ocr';
import { Overlay } from './overlay';
import { QuestReader } from './quests';
import { SettingsStore } from './settings';
import { getVoicesFolder, Piper } from './speech/piper';
import { Translator } from './translation/translator';
import { installUpdate, startUpdater } from './updater';

const TEST_LINE =
  '\\aNPC 1 Guard:Guard\\/a says to you, "Greetings, traveler! Bring me ten wolf pelts."';

const KEPT_ON_RESET: (keyof Settings)[] = [
  'game',
  'folder',
  'lang',
  'uiLang',
  'journal',
  'offer',
  'ddoJournal',
  'dialog',
  'chat',
  'glossary',
  'corrections',
  'roles',
  'bounds',
];

function startApp() {
  const dataDir = app.getPath('userData');
  const store = new SettingsStore(path.join(dataDir, 'settings.json'), app.getLocale());
  const { settings } = store;
  const overlay = new Overlay(settings, (bounds) => store.update({ bounds }));
  const t: TFunction = (key, params) => getT(settings.uiLang)(key, params);

  let getStatus = () => '';
  const setStatus = (key: TranslationKey, params: TranslationParams = {}, error?: unknown) => {
    getStatus = () => t(key, error ? { ...params, error: getErrorMessage(error, t) } : params);
    overlay.send('status', getStatus());
  };

  const translator = new Translator(dataDir, settings, setStatus);

  function prepareTranslator() {
    translator.prepare().catch((error) => setStatus('status.error', {}, error));
  }

  const piper = new Piper(getVoicesFolder(dataDir), setStatus);

  function prepareVoices() {
    const { lang, voice, questVoice, castNpc } = settings;
    const narrator = findPiperVoice(questVoice, lang, getDefaultNarrator(lang));
    const npcVoices = castNpc ? getPiperVoices(lang) : [findPiperVoice(voice, lang)];

    for (const item of [narrator, ...npcVoices]) {
      if (item) piper.install(item);
    }
  }

  let nextMessageId = 1;
  let messageQueue: Promise<unknown> = Promise.resolve();

  async function translateParagraphs(paragraphs: string[]) {
    const corrections = settings.corrections[settings.lang] ?? '';
    try {
      const translated: string[] = [];
      for (const paragraph of paragraphs) {
        translated.push(applyCorrections(await translator.translate(paragraph), corrections));
      }
      return translated;
    } catch (error) {
      setStatus('status.translateError', {}, error);
      return null;
    }
  }

  function showMessage(
    source: MessageSource,
    paragraphs: string[],
    replies: string[] = [],
  ): Promise<boolean> {
    const result = messageQueue.then(async () => {
      const { lang } = settings;
      const translated = await translateParagraphs(paragraphs);
      const message: Message = {
        ...source,
        id: nextMessageId++,
        text: paragraphs.join('\n'),
        lang,
        translation: translated && translated.join('\n'),
        replies: translated ? ((await translateParagraphs(replies)) ?? replies) : replies,
      };
      overlay.send('message', message);
      return translated !== null;
    });
    messageQueue = result;
    return result;
  }

  function handleLogLine(line: string) {
    const npcLine = parseLine(line, settings.nearby);
    if (!npcLine) return;
    showMessage({ kind: 'npc', speaker: npcLine.speaker, urgent: false }, [npcLine.text]);
  }

  let logWatcher: LogWatcher | null = null;

  function watchGame() {
    logWatcher?.stop();
    logWatcher = null;

    if (settings.game === 'ddo') {
      setStatus(settings.dialog ? 'status.watchingScreen' : 'status.chooseDialog');
      return;
    }
    if (!settings.folder) {
      setStatus('status.chooseFolder');
      return;
    }
    logWatcher = new LogWatcher(settings.folder, {
      onLine: handleLogLine,
      onFileChange: (file) => {
        if (file) {
          setStatus('status.watching', { file: path.basename(file) });
        } else {
          setStatus('status.noLog');
        }
      },
      onError: (error) => setStatus('status.logError', {}, error),
    });
    logWatcher.start();
  }

  function updateSettings(patch: Partial<Settings>) {
    store.update(patch);

    if ('opacity' in patch) overlay.window.setOpacity(settings.opacity);
    if ('folder' in patch || 'game' in patch || 'dialog' in patch) watchGame();
    if ('lang' in patch) piper.unloadVoices();
    if ('hotkeys' in patch) applyHotkeys();
    if ('lang' in patch || 'engine' in patch || 'ollamaModel' in patch || 'ollamaGpu' in patch) {
      prepareTranslator();
    }
    if ('lang' in patch || 'voice' in patch || 'questVoice' in patch || 'castNpc' in patch) {
      prepareVoices();
    }
    if ('uiLang' in patch) overlay.send('status', getStatus());
    overlay.send('settings', settings);
  }

  const questReader = new QuestReader({
    settings,
    overlay,
    seenFile: path.join(dataDir, 'seen-quests.json'),
    t,
    updateSettings,
    onStatus: setStatus,
    onMessage: showMessage,
  });

  const hotkeyActions: Record<HotkeyName, () => void> = {
    quest: () => questReader.readJournal(),
    skip: () => overlay.send('skip'),
    lock: () => overlay.toggleLock(),
    hide: () => overlay.toggleVisibility(),
  };

  function applyHotkeys() {
    const taken = registerHotkeys(settings.hotkeys, hotkeyActions);
    if (taken.length > 0) setStatus('status.keysBusy', { keys: taken.join(', ') });
  }

  async function chooseFolder() {
    const { canceled, filePaths } = await dialog.showOpenDialog(overlay.window, {
      title: t('settings.folder'),
      properties: ['openDirectory'],
    });
    if (!canceled) updateSettings({ folder: filePaths[0] });
  }

  function resetSettings() {
    const kept = Object.fromEntries(KEPT_ON_RESET.map((key) => [key, settings[key]]));
    updateSettings({ ...structuredClone(DEFAULT_SETTINGS), ...kept });
  }

  let downloading = false;

  async function downloadModel() {
    if (downloading) return;
    downloading = true;
    try {
      await translator.downloadModel();
    } catch (error) {
      setStatus('status.pullError', {}, error);
    } finally {
      downloading = false;
    }
  }

  ipcMain.handle('init', () => ({ settings, status: getStatus(), version: app.getVersion() }));
  ipcMain.handle('update-settings', (_event, patch: Partial<Settings>) => updateSettings(patch));
  ipcMain.handle('reset-settings', resetSettings);
  ipcMain.handle('choose-folder', chooseFolder);
  ipcMain.handle('select-region', (_event, name: RegionName) => questReader.selectRegion(name));
  ipcMain.handle('clear-region', (_event, name: RegionName) => updateSettings({ [name]: null }));
  ipcMain.handle('read-quest', () => questReader.readJournal());
  ipcMain.handle('forget-quests', () => questReader.forgetQuests());
  ipcMain.handle('suspend-hotkeys', (_event, suspended: boolean) => {
    if (suspended) {
      globalShortcut.unregisterAll();
    } else {
      applyHotkeys();
    }
  });
  ipcMain.handle('pull-model', downloadModel);
  ipcMain.handle('test-translation', () => handleLogLine(TEST_LINE));
  ipcMain.handle('synthesize', (_event, voiceIds: string[], text: string, speed: number) =>
    piper.synthesize(voiceIds, text, speed),
  );
  ipcMain.handle('install-update', installUpdate);
  ipcMain.handle('quit', () => app.quit());

  app.on('will-quit', () => {
    logWatcher?.stop();
    questReader.stopWatching();
    translator.stop();
    piper.stop();
    globalShortcut.unregisterAll();
    stopOcr();
  });

  watchGame();
  applyHotkeys();
  prepareTranslator();
  prepareVoices();
  questReader.watchScreen();
  startUpdater({
    isEnabled: () => settings.autoUpdate,
    onReady: (version) => overlay.send('update-ready', version),
  });

  return overlay;
}

if (app.requestSingleInstanceLock()) {
  let overlay: Overlay | undefined;

  app.on('second-instance', () => overlay?.window.show());
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(() => {
    overlay = startApp();
  });
} else {
  app.quit();
}
