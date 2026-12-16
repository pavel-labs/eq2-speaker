import { describe, expect, it } from 'vitest';
import {
  applyCorrections,
  compareQuests,
  isSeen,
  joinLines,
  looksLikeQuest,
  splitSentences,
} from '../src/text';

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

describe('compareQuests', () => {
  const firstPart = [
    'A Lost Shipment',
    'The innkeeper asked me to find the missing shipment of ale. She heard strange noises below the cellar. I should ask Guard',
  ];

  it('returns only the text that appeared after scrolling', () => {
    const scrolled = [
      'She heard strange noises below the cel1ar. I should ask Guard Bo about the old tunnels near the gate.',
      'My reward will be waiting in Qeynos.',
    ];
    expect(compareQuests(scrolled, firstPart.join('\n'))).toEqual({
      kind: 'continued',
      paragraphs: [
        'I should ask Guard Bo about the old tunnels near the gate.',
        'My reward will be waiting in Qeynos.',
      ],
    });
  });

  it('keeps the whole text when nothing was scrolled', () => {
    expect(compareQuests(firstPart, firstPart.join('\n'))).toEqual({
      kind: 'same',
      paragraphs: firstPart,
    });
  });

  it('keeps the whole text of another quest, even with a shared sentence', () => {
    const other = [
      'Wolves at the Gate',
      'I must kill ten wolves in the hills. She heard strange noises below the cellar.',
    ];
    expect(compareQuests(other, firstPart.join('\n'))).toEqual({
      kind: 'different',
      paragraphs: other,
    });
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
