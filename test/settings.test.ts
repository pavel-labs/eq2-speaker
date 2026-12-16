import { expect, test } from 'vitest';
import { languagesFor, mergeSettings } from '../src/main/settings';

test('picks languages from the Windows locale', () => {
  expect(languagesFor('pl')).toEqual({ lang: 'pl', uiLang: 'pl' });
  expect(languagesFor('ru-RU')).toEqual({ lang: 'ru', uiLang: 'ru' });
  expect(languagesFor('de')).toEqual({ lang: 'de', uiLang: 'en' });
  expect(languagesFor('en-US')).toEqual({ lang: 'ru', uiLang: 'en' });
});

test('keeps settings from version 0.3', () => {
  const s = mergeSettings({ folder: 'C:/EQ2', rate: 1.5, corrections: 'Кинос = Кейнос' }, 'pl');
  expect(s).toMatchObject({ folder: 'C:/EQ2', rate: 1.5, lang: 'ru', uiLang: 'ru', corrections: { ru: 'Кинос = Кейнос' } });
  expect(s.hotkeys.quest).toBe('Control+Alt+Q');
});
