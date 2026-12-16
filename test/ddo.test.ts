import { describe, expect, it } from 'vitest';
import {
  cleanJournal,
  fixPronoun,
  getMasterLines,
  isRepeat,
  parseDialog,
  type DialogLine,
} from '../src/ddo';

function line(text: string, bottom: number, isGold: boolean, paragraph = 0): DialogLine {
  return { text, bottom, paragraph, height: 16, isGold };
}

describe('parseDialog', () => {
  it('separates the name, the text and the replies', () => {
    const dialog = parseDialog([
      line("MIRA D'ORIN", 20, false),
      line('The bridge is broken, and 1 can', 60, true, 1),
      line('not cross the river.', 82, true, 1),
      line('Will you help me?', 126, true, 2),
      line('» Of course, 1 know a good', 170, false, 3),
      line('carpenter.', 192, false, 3),
      line('Not today.', 225, false, 3),
    ]);
    expect(dialog).toEqual({
      speaker: "Mira D'Orin",
      paragraphs: ['The bridge is broken, and I can not cross the river.', 'Will you help me?'],
      replies: ['Of course, I know a good carpenter.', 'Not today.'],
    });
  });

  it('accepts very short lines', () => {
    const dialog = parseDialog([line('GUARD OF THE GATE', 20, false), line('Halt!', 60, true)]);
    expect(dialog?.speaker).toBe('Guard of the Gate');
    expect(dialog?.paragraphs).toEqual(['Halt!']);
  });

  it('ignores windows without a name or without NPC text', () => {
    expect(parseDialog([line('Some golden text', 20, true)])).toBeNull();
    expect(parseDialog([line('INVENTORY', 20, false), line('Sort', 60, false)])).toBeNull();
    expect(parseDialog([])).toBeNull();
  });
});

describe('fixPronoun', () => {
  it('turns a misread 1 into I', () => {
    expect(fixPronoun("But 1 think 1'll stay. 1 must.")).toBe("But I think I'll stay. I must.");
  });

  it('keeps real numbers', () => {
    for (const text of ['It costs 1 gold.', 'Reach level 1 first.', '1 of them, 10 left', '0/1']) {
      expect(fixPronoun(text)).toBe(text);
    }
  });
});

describe('getMasterLines', () => {
  it('returns only the lines of the Dungeon Master', () => {
    const chat = [
      { text: 'the end of an old message', right: 300 },
      { text: '(Advancement): You gained 20 points!', right: 500 },
      { text: '(Dungeon Master): A cold wind blows out of the', right: 640 },
      { text: 'open crypt.', right: 120 },
      { text: 'You found a rusty key.', right: 260 },
      { text: '(Dungeon Master):', right: 180 },
      { text: '(Dungeon Master): Something moves in the dark.', right: 600 },
      { text: '(Party) Bob: run', right: 240 },
    ];
    expect(getMasterLines(chat, 700)).toEqual([
      'A cold wind blows out of the open crypt.',
      'Something moves in the dark.',
    ]);
  });

  it('does not join the next message to a short line', () => {
    const chat = [
      { text: '(Dungeon Master): The door is locked.', right: 400 },
      { text: 'You found a rusty key.', right: 260 },
    ];
    expect(getMasterLines(chat, 700)).toEqual(['The door is locked.']);
  });

  it('works without any lines', () => {
    expect(getMasterLines([], 700)).toEqual([]);
  });
});

describe('cleanJournal', () => {
  it('leaves only the title, the notes and the story', () => {
    const paragraphs = cleanJournal([
      'THE LOST CARAVAN [LFG] [Share]',
      'Bestowed by: Mira',
      'In: The Harbor',
      'Adventure Notes: Bring a rope.',
      'A caravan has not returned.',
      'Abandon',
    ]);
    expect(paragraphs).toEqual([
      'The Lost Caravan.',
      'Note: Bring a rope.',
      'A caravan has not returned.',
    ]);
  });
});

describe('isRepeat', () => {
  it('allows small recognition mistakes', () => {
    const text = 'I will wait for you near the old mill until the morning';
    expect(isRepeat(text.replace('mill', 'mi11'), text)).toBe(true);
  });

  it('notices another text, even a short one', () => {
    expect(isRepeat('Yes.', 'No.')).toBe(false);
    expect(isRepeat('Hello there, friend.', '')).toBe(false);
    expect(
      isRepeat('I will wait for you. Bring the key and the map.', 'I will wait for you.'),
    ).toBe(false);
  });
});
