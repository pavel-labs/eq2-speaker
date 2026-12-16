// Downloads the real models, so it runs separately: npm run test:model
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
import type { Lang } from '../src/shared';
import { createTranslator } from '../src/main/translate';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eq2-model-'));
let lang: Lang = 'ru';
const { translate } = createTranslator(dir, () => {}, () => ({ lang, engine: 'local', ollamaModel: '', ollamaGpu: false }));

test.each([
  ['ru', /[а-яё]{3}/i],
  ['pl', /[ąćęłńóśźż]/i],
] as const)('translates into %s', async (code, letters) => {
  lang = code;
  let all = '';
  for (const text of ['Greetings, traveler! Bring me ten wolf pelts.', 'I must return to Guard Bo in Qeynos before sunset.']) {
    const out = await translate(text);
    console.log(`${text}\n -> ${out}`);
    all += out;
  }
  expect(all).toMatch(letters);
}, 600_000);
