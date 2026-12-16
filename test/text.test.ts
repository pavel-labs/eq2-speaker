import { describe, expect, it } from 'vitest';
import {
  applyCorrections,
  isSeen,
  joinLines,
  looksLikeQuest,
  splitSentences,
} from '../src/main/text';

const QUEST =
  'I need to gather ten wolf pelts from the Antonica hills and return to Guard Bo in Qeynos before sunset.';

describe('isSeen', () => {
  it('tolerates OCR errors and scrolled text', () => {
    expect(isSeen(QUEST.replace('wolf', 'wo1f'), [QUEST])).toBe(true);
    expect(isSeen(QUEST.slice(30), [QUEST])).toBe(true);
  });

  it('detects a different quest', () => {
    const other =
      'Speak with the innkeeper about the missing shipment of ale and the strange noises.';
    expect(isSeen(other, [QUEST])).toBe(false);
  });
});

describe('looksLikeQuest', () => {
  it('rejects low confidence and short text', () => {
    expect(looksLikeQuest(QUEST, 90)).toBe(true);
    expect(looksLikeQuest(QUEST, 40)).toBe(false);
    expect(looksLikeQuest('ae x oo', 95)).toBe(false);
  });
});

describe('joinLines', () => {
  it('joins hyphenated words and fixes a misread "I"', () => {
    expect(joinLines(['| must gather ', 'the pel-', 'ts now.'])).toBe(
      'I must gather the pelts now.',
    );
  });
});

describe('splitSentences', () => {
  it('splits on punctuation', () => {
    expect(splitSentences('Hello! Go now')).toEqual(['Hello!', 'Go now']);
  });
});

describe('applyCorrections', () => {
  it('replaces words and skips invalid lines', () => {
    const corrections = 'Кинос = Кейнос\n\ninvalid line';
    expect(applyCorrections('Иди в Кинос', corrections)).toBe('Иди в Кейнос');
  });
});
