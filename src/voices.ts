import type { Language } from './shared';

const PIPER_PREFIX = 'piper:';

export type Gender = 'female' | 'male';

export interface PiperVoice {
  id: string;
  lang: Language;
  name: string;
  gender: Gender;
  model: string;
  speakerId: number;
}

function voice(model: string, name: string, gender: Gender, speakerId = 0): PiperVoice {
  return {
    id: `${PIPER_PREFIX}${model}:${speakerId}`,
    lang: model.slice(0, 2) as Language,
    name,
    gender,
    model,
    speakerId,
  };
}

// Changing the order or the number of voices gives new voices to NPCs the player already knows
export const PIPER_VOICES: PiperVoice[] = [
  voice('ru_RU-irina-medium', 'Irina', 'female'),
  voice('ru_RU-dmitri-medium', 'Dmitri', 'male'),
  voice('ru_RU-denis-medium', 'Denis', 'male'),
  voice('ru_RU-ruslan-medium', 'Ruslan', 'male'),
  voice('pl_PL-gosia-medium', 'Gosia', 'female'),
  voice('pl_PL-darkman-medium', 'Darkman', 'male'),
  voice('pl_PL-mc_speech-medium', 'MC Speech', 'male'),
  voice('uk_UA-lada-x_low', 'Lada', 'female'),
  voice('cs_CZ-jirka-medium', 'Jirka', 'male'),
  voice('de_DE-thorsten-medium', 'Thorsten', 'male'),
  voice('de_DE-eva_k-x_low', 'Eva', 'female'),
  voice('de_DE-karlsson-low', 'Karlsson', 'male'),
  voice('de_DE-kerstin-low', 'Kerstin', 'female'),
  voice('es_ES-davefx-medium', 'Dave', 'male'),
  voice('es_ES-sharvard-medium', 'Sharvard 1', 'male', 0),
  voice('es_ES-sharvard-medium', 'Sharvard 2', 'female', 1),
  voice('es_ES-carlfm-x_low', 'Carl', 'male'),
  voice('fr_FR-siwis-medium', 'Siwis', 'female'),
  voice('fr_FR-upmc-medium', 'Jessica', 'female', 0),
  voice('fr_FR-upmc-medium', 'Pierre', 'male', 1),
  voice('fr_FR-gilles-low', 'Gilles', 'male'),
];

const NARRATORS: Record<Language, string> = {
  ru: 'Ruslan',
  pl: 'MC Speech',
  uk: 'Lada',
  cs: 'Jirka',
  de: 'Thorsten',
  es: 'Dave',
  fr: 'Gilles',
};

export function getPiperVoices(lang: Language): PiperVoice[] {
  return PIPER_VOICES.filter((item) => item.lang === lang);
}

export function getDefaultNarrator(lang: Language): PiperVoice {
  return getPiperVoices(lang).find(({ name }) => name === NARRATORS[lang])!;
}

// Returns null for voices installed in Windows
export function findPiperVoice(
  voiceId: string,
  lang: Language,
  defaultVoice = getPiperVoices(lang)[0],
): PiperVoice | null {
  if (voiceId && !voiceId.startsWith(PIPER_PREFIX)) return null;
  return getPiperVoices(lang).find((item) => item.id === voiceId) ?? defaultVoice;
}
