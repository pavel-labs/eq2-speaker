import type { Language, Settings } from './shared';

export const PIPER_PREFIX = 'piper:';

export interface PiperVoice {
  id: string;
  lang: Language;
  name: string;
  model: string;
  speakerId: number;
}

function voice(model: string, name: string, speakerId = 0): PiperVoice {
  return {
    id: `${PIPER_PREFIX}${model}:${speakerId}`,
    lang: model.slice(0, 2) as Language,
    name,
    model,
    speakerId,
  };
}

// The first voice of each language is the default one
export const PIPER_VOICES: PiperVoice[] = [
  voice('ru_RU-irina-medium', 'Irina'),
  voice('ru_RU-dmitri-medium', 'Dmitri'),
  voice('ru_RU-denis-medium', 'Denis'),
  voice('pl_PL-gosia-medium', 'Gosia'),
  voice('pl_PL-darkman-medium', 'Darkman'),
  voice('uk_UA-lada-x_low', 'Lada'),
  voice('de_DE-thorsten-medium', 'Thorsten'),
  voice('de_DE-eva_k-x_low', 'Eva'),
  voice('es_ES-davefx-medium', 'Dave'),
  voice('es_ES-sharvard-medium', 'Sharvard 1', 0),
  voice('es_ES-sharvard-medium', 'Sharvard 2', 1),
  voice('fr_FR-siwis-medium', 'Siwis'),
  voice('fr_FR-upmc-medium', 'Jessica', 0),
  voice('fr_FR-upmc-medium', 'Pierre', 1),
];

export function getVoiceId(settings: Settings, kind: 'npc' | 'quest') {
  return (kind === 'quest' && settings.questVoice) || settings.voice;
}

// Returns null for voices installed in Windows
export function findPiperVoice(voiceId: string, lang: Language): PiperVoice | null {
  const voices = PIPER_VOICES.filter((item) => item.lang === lang);
  if (voiceId && !voiceId.startsWith(PIPER_PREFIX)) return null;
  return voices.find((item) => item.id === voiceId) ?? voices[0];
}
