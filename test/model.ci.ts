// Скачивает настоящую модель, поэтому запускается отдельно: npm run test:model
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from 'vitest';
import { createTranslator } from '../src/main/translate';

test('переводит на русский', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eq2-model-'));
  const { translate } = createTranslator(dir, () => {});
  for (const text of ['Greetings, traveler! Bring me ten wolf pelts.', 'I must return to Guard Bo in Qeynos before sunset.']) {
    const ru = await translate(text);
    console.log(`${text}\n -> ${ru}`);
    expect(ru).toMatch(/[а-яё]{3}/i);
  }
}, 600_000);
