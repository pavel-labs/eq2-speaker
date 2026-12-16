import type { Language, Settings } from './shared';
import { getDefaultNarrator, getPiperVoices, type Gender, type PiperVoice } from './voices';

interface Sound {
  pitch: number;
  rate: number;
  // share of the echo in the sound, from 0 to 1
  echo: number;
}

export const CHARACTERS = {
  normal: { pitch: 1, rate: 1, echo: 0 },
  giant: { pitch: 0.8, rate: 0.95, echo: 0 },
  small: { pitch: 1.22, rate: 1.08, echo: 0 },
  elder: { pitch: 0.92, rate: 0.85, echo: 0 },
  ghost: { pitch: 0.95, rate: 0.88, echo: 0.5 },
  dragon: { pitch: 0.7, rate: 0.88, echo: 0.3 },
} satisfies Record<string, Sound>;

export type Character = keyof typeof CHARACTERS;

// What the player changed for an NPC, everything else is chosen by the name
export interface CustomRole {
  voiceId?: string;
  character?: Character;
}

export interface Role extends Sound {
  voice: PiperVoice;
  character: Character;
}

const CHARACTER_WORDS: [Character, RegExp][] = [
  ['dragon', /\b(dragon|drake|wyrm|wurm)\b/i],
  ['ghost', /\b(ghost|spirit|spect(er|re)|shade|wraith|phantom|undead|lich|banshee|skeleton)\b/i],
  ['giant', /\b(ogre|troll|giant|golem|treant|minotaur|cyclops)\b/i],
  [
    'small',
    /\b(gnome|fairy|faer(y|ie)|fae|pixie|brownie|halfling|ratonga|goblin|kobold|imp|child)\b/i,
  ],
  ['elder', /\b(elder|ancient|old|grandmother|grandfather|granny)\b/i],
];

const FEMALE_TITLES =
  /\b(lady|queen|princess|priestess|empress|duchess|baroness|countess|dame|mistress|madam|matron|mother|sister|grandmother|granny|aunt|witch|maiden|sorceress|enchantress)\b/i;
const MALE_TITLES =
  /\b(lord|king|prince|priest|emperor|duke|baron|count|sir|master|father|brother|grandfather|uncle|wizard|sorcerer)\b/i;
const FEMALE_ENDINGS = /(a|elle|ette|ine|lyn|lynn|wyn|wen|iel|issa|beth)$/i;

const MISMATCHED_GENDER_PITCH: Record<Gender, number> = { female: 1.15, male: 0.85 };

export function guessGender(name: string): Gender {
  if (FEMALE_TITLES.test(name)) return 'female';
  if (MALE_TITLES.test(name)) return 'male';
  return FEMALE_ENDINGS.test(name) ? 'female' : 'male';
}

export function guessCharacter(name: string): Character {
  return CHARACTER_WORDS.find(([, words]) => words.test(name))?.[0] ?? 'normal';
}

function getHash(text: string): number {
  let hash = 0;
  for (const char of text) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  // without this, names that differ only in the last letter would get similar voices
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  return (hash ^ (hash >>> 12)) >>> 0;
}

function chooseVoice(name: string, lang: Language, gender: Gender): PiperVoice {
  const narrator = getDefaultNarrator(lang);
  const voices = getPiperVoices(lang);
  const others = voices.filter((voice) => voice !== narrator);
  const sameGender = others.filter((voice) => voice.gender === gender);

  const candidates = [sameGender, others, voices].find((list) => list.length > 0)!;
  return candidates[getHash(name) % candidates.length];
}

export function getRole(name: string, lang: Language, roles: Settings['roles']): Role {
  const custom = roles[name];
  const gender = guessGender(name);
  const customVoice = getPiperVoices(lang).find(({ id }) => id === custom?.voiceId);
  const voice = customVoice ?? chooseVoice(name, lang, gender);
  const character = custom?.character ?? guessCharacter(name);
  const sound = CHARACTERS[character];

  // NPCs with the same voice still sound a little different
  const variation = 1 + ((getHash(`${name} pitch`) % 13) - 6) / 60;
  const genderPitch = customVoice || voice.gender === gender ? 1 : MISMATCHED_GENDER_PITCH[gender];

  return { ...sound, voice, character, pitch: sound.pitch * variation * genderPitch };
}
