import { UI_LANGUAGES, type UiLanguage } from '../i18n';
import { DEFAULT_SETTINGS, LANGUAGES, type Language, type Region, type Settings } from '../shared';
import { readJson, writeJson } from './utils';

type SavedSettings = Partial<Omit<Settings, 'corrections'>> & {
  // moved to regions in 0.6
  journal?: Region | null;
  offer?: Region | null;
  // a plain string in 0.3
  corrections?: string | Settings['corrections'];
};

export function getDefaultLanguages(locale: string) {
  const code = locale.slice(0, 2).toLowerCase();
  const lang: Language = code in LANGUAGES ? (code as Language) : 'ru';
  const uiLang: UiLanguage = code in UI_LANGUAGES ? (code as UiLanguage) : 'en';
  return { lang, uiLang };
}

export function mergeSettings(saved: SavedSettings | null, locale: string): Settings {
  const defaults = structuredClone(DEFAULT_SETTINGS);
  if (!saved) return { ...defaults, ...getDefaultLanguages(locale) };

  const { corrections = {}, hotkeys, journal, offer, regions, ...rest } = saved;
  return {
    ...defaults,
    ...rest,
    regions: {
      ...(journal && { 'eq2.journal': journal }),
      ...(offer && { 'eq2.offer': offer }),
      ...regions,
    },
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
