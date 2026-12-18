import { describe, expect, it } from 'vitest';
import { getDefaultLanguages, mergeSettings } from '../src/main/settings';

describe('getDefaultLanguages', () => {
  it.each([
    ['pl', { lang: 'pl', uiLang: 'pl' }],
    ['ru-RU', { lang: 'ru', uiLang: 'ru' }],
    ['de', { lang: 'de', uiLang: 'de' }],
    ['cs-CZ', { lang: 'cs', uiLang: 'cs' }],
    ['be-BY', { lang: 'ru', uiLang: 'be' }],
    ['it', { lang: 'ru', uiLang: 'en' }],
    ['en-US', { lang: 'ru', uiLang: 'en' }],
  ])('%s', (locale, expected) => {
    expect(getDefaultLanguages(locale)).toEqual(expected);
  });
});

describe('mergeSettings', () => {
  it('migrates settings from 0.3', () => {
    const saved = { folder: 'C:/EQ2', rate: 1.5, corrections: 'Кинос = Кейнос' };
    const settings = mergeSettings(saved, 'pl');

    expect(settings).toMatchObject({
      folder: 'C:/EQ2',
      rate: 1.5,
      lang: 'ru',
      uiLang: 'ru',
      corrections: { ru: 'Кинос = Кейнос' },
    });
    expect(settings.hotkeys.quest).toBe('Control+Alt+Q');
  });

  it('moves the areas selected before 0.6', () => {
    const journal = { displayId: '1', x: 0, y: 0, w: 0.5, h: 0.5 };
    const settings = mergeSettings({ journal, offer: null }, 'pl');

    expect(settings.regions).toEqual({ 'eq2.journal': journal });
    expect(settings).not.toHaveProperty('journal');
  });
});
