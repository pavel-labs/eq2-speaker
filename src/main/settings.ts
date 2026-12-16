import fs from 'node:fs';
import type { UiLang } from '../i18n';
import { DEFAULTS, LANGS, type Lang, type Settings } from '../shared';

export function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

/** Languages for the first launch, based on the Windows locale */
export function languagesFor(locale: string): { lang: Lang; uiLang: UiLang } {
  const code = locale.slice(0, 2).toLowerCase();
  const lang = code in LANGS ? (code as Lang) : 'ru';
  return { lang, uiLang: code === 'pl' ? 'pl' : ['ru', 'uk', 'be'].includes(code) ? 'ru' : 'en' };
}

type Saved = Partial<Omit<Settings, 'corrections'>> & { corrections?: string | Settings['corrections'] };

/** Fills in settings added since the file was saved and migrates the 0.3 format */
export function mergeSettings(saved: Saved | null, locale: string): Settings {
  const base = structuredClone(DEFAULTS);
  if (!saved) return { ...base, ...languagesFor(locale) };
  const { corrections = {}, hotkeys, ...rest } = saved;
  return {
    ...base, // 0.3 only had Russian, so it stays the default when lang is missing
    ...rest,
    hotkeys: { ...base.hotkeys, ...hotkeys },
    corrections: typeof corrections === 'string' ? { ru: corrections } : corrections,
  };
}

export function createSettings(file: string, locale: string) {
  const value = mergeSettings(readJson<Saved | null>(file, null), locale);
  const save = () => fs.writeFileSync(file, JSON.stringify(value, null, 2));
  return {
    value,
    save,
    update(patch: Partial<Settings>) {
      Object.assign(value, patch);
      save();
    },
  };
}
