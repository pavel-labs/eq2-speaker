import { describe, expect, it } from 'vitest';
import {
  parseGlossary,
  protectCreature,
  protectGlossary,
  simplify,
} from '../src/main/translation/terms';

describe('simplify', () => {
  it.each([
    ['Hail, traveler!', 'Greetings, traveler!'],
    ['Bring me ten wolf pelts.', 'Bring me ten wolf hides.'],
    ['Return to Guard Bo in Qeynos.', 'Return to the guard named Bo in Qeynos.'],
    ['Done. Guard Bo waits.', 'Done. The guard named Bo waits.'],
    ['Talk to the Merchant Novak.', 'Talk to the merchant named Novak.'],
    ['Your party is ready.', 'Your group is ready.'],
    ['Close Window.', 'Close this window.'],
  ])('%s', (text, expected) => {
    expect(simplify(text, 'ru')).toBe(expected);
  });

  it.each(['The Qeynos Guard sent me.', 'Ask Guard Captain Smith.', 'Go to Elder Grove.'])(
    'leaves "%s" unchanged',
    (text) => {
      expect(simplify(text, 'ru')).toBe(text);
    },
  );
});

it('uses language-specific synonyms', () => {
  expect(simplify('The caravans left.', 'ru')).toBe('The caravans left.');
  expect(simplify('The caravans left.', 'pl')).toBe('The wagons left.');
});

describe('protectGlossary', () => {
  const glossary = parseGlossary('Qeynos = Кейнос\nQeynos Guard = Стража Кейноса\nbroken line');

  it('prefers longer names', () => {
    const { text, restore } = protectGlossary('The Qeynos Guard is in Qeynos.', glossary);
    expect(text).toBe('The XQ1 is in XQ2.');
    expect(restore('XQ1 в XQ2.')).toBe('Стража Кейноса в Кейнос.');
  });

  it('detects lost and repeated names', () => {
    const { restore } = protectGlossary('The Qeynos Guard is in Qeynos.', glossary);
    expect(restore('XQ1 здесь.')).toBeNull();
    expect(restore('XQ1 в XQ1.')).toBeNull();
  });
});

describe('protectCreature', () => {
  it('swaps the creature and restores its ending', () => {
    const protectedText = protectCreature('Kobolds! Kill ten kobolds.', 'ru');
    expect(protectedText?.text).toBe('Goblins! Kill ten goblins.');
    expect(protectedText?.restore('Гоблины! Убей десять гоблинов.')).toBe(
      'Кобольды! Убей десять кобольдов.',
    );
  });

  it('does nothing when the result would be ambiguous', () => {
    expect(protectCreature('Kobolds and goblins.', 'ru')).toBeNull();
    expect(protectCreature('Kobolds and gnolls.', 'ru')).toBeNull();
    expect(protectCreature('Kill ten kobolds.', 'de')).toBeNull();
  });
});
