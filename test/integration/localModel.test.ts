import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { LocalModel } from '../../src/main/localModel';

const TIMEOUT = 10 * 60 * 1000;
const PHRASES = [
  'Greetings, traveler! Bring me ten wolf pelts.',
  'I must return to Guard Bo in Qeynos before sunset.',
];

const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eq2-models-'));
const model = new LocalModel(cacheDir, () => {});

it.each([
  { lang: 'ru', letters: /[а-яё]{3}/i },
  { lang: 'pl', letters: /[ąćęłńóśźż]/i },
] as const)(
  'translates into $lang',
  async ({ lang, letters }) => {
    const translations: string[] = [];
    for (const phrase of PHRASES) {
      translations.push(await model.translate(phrase, lang));
    }
    console.log(translations.join('\n'));
    expect(translations.join(' ')).toMatch(letters);
  },
  TIMEOUT,
);
