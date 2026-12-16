import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { installArchive } from '../../src/main/downloads';
import { getPiperArchive } from '../../src/main/speech/piperModels';
import { synthesize } from '../../src/main/speech/synthesizer';
import { Bergamot } from '../../src/main/translation/bergamot';
import { TRANSLATION_MODELS } from '../../src/main/translation/models';
import { protectCreature, simplify } from '../../src/main/translation/terms';
import { LANGUAGES, type Language } from '../../src/shared';
import { getDefaultNarrator, getPiperVoices } from '../../src/voices';

const TIMEOUT = 10 * 60 * 1000;

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eq2-models-'));
const bergamot = await Bergamot.create();

// A letter or a word that proves the text is in the right language
const EXPECTED: Record<Language, RegExp> = {
  ru: /охранник.* Бо/i,
  pl: /strażnik.* Bo/i,
  uk: /охорон.* Бо/i,
  de: /Wache.* Bo/i,
  es: /guardia.* Bo/i,
  fr: /garde.* Bo/i,
};

describe.each(Object.keys(LANGUAGES) as Language[])('%s', (lang) => {
  it(
    'translates and reads a quest',
    async () => {
      const modelFolder = path.join(dataDir, 'translation', lang);
      await installArchive(TRANSLATION_MODELS[lang], modelFolder, () => {});
      bergamot.loadModel(modelFolder);

      const translation = bergamot.translate(
        simplify('I must return to Guard Bo in Qeynos.', lang),
      );
      expect(translation).toMatch(EXPECTED[lang]);

      for (const voice of new Set([getPiperVoices(lang)[0], getDefaultNarrator(lang)])) {
        const { model, speakerId } = voice;
        const folder = path.join(dataDir, 'voices', model);
        await installArchive(getPiperArchive(model), folder, () => {});

        const speech = synthesize({ folder, model, speakerId, text: translation, speed: 1 });
        expect(speech.samples.length / speech.sampleRate).toBeGreaterThan(1);
      }
      console.log(`${lang}: ${translation}`);
    },
    TIMEOUT,
  );
});

it('translates creatures with the right endings', () => {
  bergamot.loadModel(path.join(dataDir, 'translation', 'ru'));
  const { text, restore } = protectCreature('I need to kill ten kobolds.', 'ru')!;
  expect(restore(bergamot.translate(text))).toContain('десять кобольдов');
});
