import { describe, expect, it } from 'vitest';
import { getPiperArchive } from '../src/main/speech/piperModels';
import { LANGUAGES, type Language } from '../src/shared';
import { findPiperVoice, PIPER_VOICES } from '../src/voices';

describe('findPiperVoice', () => {
  it('has a default voice for every language', () => {
    for (const lang of Object.keys(LANGUAGES) as Language[]) {
      expect(findPiperVoice('', lang)?.lang).toBe(lang);
    }
  });

  it('falls back to the default voice after a language change', () => {
    expect(findPiperVoice('piper:ru_RU-denis-medium:0', 'ru')?.name).toBe('Denis');
    expect(findPiperVoice('piper:ru_RU-denis-medium:0', 'pl')?.name).toBe('Gosia');
  });

  it('leaves Windows voices alone', () => {
    expect(findPiperVoice('Microsoft Irina Desktop', 'ru')).toBeNull();
  });
});

describe('getPiperArchive', () => {
  it('has a checksum for every voice', () => {
    for (const { model } of PIPER_VOICES) {
      expect(getPiperArchive(model).integrity).toMatch(/^sha256-/);
    }
  });
});
