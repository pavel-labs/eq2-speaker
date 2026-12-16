import { describe, expect, it } from 'vitest';
import { getRole, guessCharacter, guessGender } from '../src/roles';
import { LANGUAGES, type Language } from '../src/shared';
import { getDefaultNarrator, getPiperVoices } from '../src/voices';

const NAMES = [
  'Guard Bo',
  'Captain Garfield',
  'Merchant Novak',
  'Fippy',
  'Tobias',
  'Ulgor',
  'Pete',
];

describe('guessGender', () => {
  it.each([
    ['Lady Vox', 'female'],
    ['Priestess Mara', 'female'],
    ['Queen Antonia Bayle', 'female'],
    ['Elenwyn', 'female'],
    ['Guard Bo', 'male'],
    ['Lord Nagafen', 'male'],
    ['Father Vanya', 'male'],
  ])('%s is %s', (name, gender) => {
    expect(guessGender(name)).toBe(gender);
  });
});

describe('guessCharacter', () => {
  it.each([
    ['an ogre guard', 'giant'],
    ['Spirit of the Forest', 'ghost'],
    ['Ancient Dragon', 'dragon'],
    ['Elder Harald', 'elder'],
    ['Guard Bo', 'normal'],
  ])('%s is %s', (name, character) => {
    expect(guessCharacter(name)).toBe(character);
  });
});

describe('getRole', () => {
  it('always gives the same voice to the same NPC', () => {
    for (const name of NAMES) {
      expect(getRole(name, 'ru', {})).toEqual(getRole(name, 'ru', {}));
    }
  });

  it('gives different voices to different NPCs', () => {
    const roles = NAMES.map((name) => getRole(name, 'ru', {}));
    expect(new Set(roles.map(({ voice }) => voice.name)).size).toBeGreaterThan(1);
    expect(new Set(roles.map(({ pitch }) => pitch)).size).toBeGreaterThan(3);
  });

  it('matches the gender and leaves the narrator alone', () => {
    for (const lang of ['ru', 'pl', 'de', 'es', 'fr'] as Language[]) {
      for (const name of [...NAMES, 'Lady Vox', 'Mara']) {
        const { voice } = getRole(name, lang, {});
        expect(voice.gender).toBe(guessGender(name));
        expect(voice).not.toBe(getDefaultNarrator(lang));
      }
    }
  });

  it('changes the pitch when there is no voice of the right gender', () => {
    expect(getRole('Guard Bo', 'uk', {}).pitch).toBeLessThan(getRole('Lady Vox', 'uk', {}).pitch);
  });

  it('uses the choice of the player', () => {
    const [irina] = getPiperVoices('ru');
    const roles = { 'Guard Bo': { voiceId: irina.id, character: 'ghost' as const } };

    const role = getRole('Guard Bo', 'ru', roles);
    expect(role).toMatchObject({ voice: irina, character: 'ghost', echo: 0.5 });
    expect(getRole('Guard Bo', 'pl', roles).voice.lang).toBe('pl');
  });
});

describe('getDefaultNarrator', () => {
  it('exists in every language', () => {
    for (const lang of Object.keys(LANGUAGES) as Language[]) {
      expect(getDefaultNarrator(lang)?.lang).toBe(lang);
    }
  });
});
