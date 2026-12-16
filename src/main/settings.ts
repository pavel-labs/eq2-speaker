import type { UiLanguage } from '../i18n';
import { DEFAULT_SETTINGS, LANGUAGES, type Language, type Settings } from '../shared';
import { readJson, writeJson } from './utils';

type SavedSettings = Partial<Omit<Settings, 'corrections'>> & {
  // a plain string in 0.3
  corrections?: string | Settings['corrections'];
};

function getUiLanguage(code: string): UiLanguage {
  if (code === 'pl') return 'pl';
  return ['ru', 'uk', 'be'].includes(code) ? 'ru' : 'en';
}

export function getDefaultLanguages(locale: string) {
  const code = locale.slice(0, 2).toLowerCase();
  const lang: Language = code in LANGUAGES ? (code as Language) : 'ru';
  return { lang, uiLang: getUiLanguage(code) };
}

export function mergeSettings(saved: SavedSettings | null, locale: string): Settings {
  const defaults = structuredClone(DEFAULT_SETTINGS);
  if (!saved) return { ...defaults, ...getDefaultLanguages(locale) };

  const { corrections = {}, hotkeys, ...rest } = saved;
  return {
    ...defaults,
    ...rest,
    hotkeys: { ...defaults.hotkeys, ...hotkeys },
    corrections: typeof corrections === 'string' ? { ru: corrections } : corrections,
  };
}

export class SettingsStore {
  readonly settings: Settings;

  constructor(
    private file: string,
    locale: string,
  ) {
    this.settings = mergeSettings(readJson(file, null), locale);
  }

  update(patch: Partial<Settings>) {
    Object.assign(this.settings, patch);
    writeJson(this.file, this.settings);
  }
}
