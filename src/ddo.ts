import { joinLines } from './text';

const REPEAT_SIMILARITY = 0.8;
const REPLY_GAP = 1.6;
const FULL_LINE_SHARE = 0.75;

export interface DialogLine {
  text: string;
  paragraph: number;
  bottom: number;
  height: number;
  // NPC lines are golden, the name is white, replies of the player are grey or blue
  isGold: boolean;
}

export interface Dialog {
  speaker: string;
  paragraphs: string[];
  replies: string[];
}

export interface ChatLine {
  text: string;
  right: number;
}

// The capital "I" of the dialog font looks like "1" to Tesseract
export function fixPronoun(text: string): string {
  return text
    .replace(/\b1(?='(?:m|ll|ve|d)\b)/g, 'I')
    .replace(
      /(?<!\d[\s,.]|\b(?:level|part|chapter|tier|day)\s)\b1(?=\s(?!(?:gold|platinum|silver|copper|of|or|to|x|day|hour|minute)\b)[a-z])/gi,
      'I',
    );
}

function formatName(text: string): string {
  return text
    .toLowerCase()
    .replace(/(?<![a-z'])[a-z]|(?<=(?<![a-z])[a-z]')[a-z]/g, (letter) => letter.toUpperCase())
    .replace(/(?<= )(?:Of|The|And)(?= )/g, (word) => word.toLowerCase());
}

function isUpperCase(text: string): boolean {
  const letters = text.match(/[a-z]/gi) ?? [];
  const capitals = text.match(/[A-Z]/g) ?? [];
  return letters.length >= 2 && capitals.length / letters.length >= 0.8;
}

function joinGroups(
  lines: DialogLine[],
  isContinued: (line: DialogLine, previous: DialogLine) => boolean,
): string[] {
  const groups: string[][] = [];
  for (const [index, line] of lines.entries()) {
    if (index > 0 && isContinued(line, lines[index - 1])) {
      groups.at(-1)!.push(line.text);
    } else {
      groups.push([line.text]);
    }
  }
  return groups.map((group) => fixPronoun(joinLines(group)));
}

export function parseDialog(lines: DialogLine[]): Dialog | null {
  const nameIndex = lines.findIndex((line) => !line.isGold && isUpperCase(line.text));
  if (nameIndex < 0) return null;

  const rest = lines.slice(nameIndex + 1);
  const npcLines = rest.filter((line) => line.isGold);
  if (npcLines.length === 0) return null;

  const replyLines = rest.slice(rest.indexOf(npcLines.at(-1)!) + 1);
  const replies = joinGroups(
    replyLines,
    (line, previous) => line.bottom - previous.bottom < previous.height * REPLY_GAP,
  );

  return {
    speaker: formatName(joinLines([lines[nameIndex].text])),
    paragraphs: joinGroups(npcLines, (line, previous) => line.paragraph === previous.paragraph),
    // An arrow in front of the selected reply is recognized as random characters
    replies: replies.map((reply) => reply.replace(/^[^a-z("'[]+/i, '')).filter(Boolean),
  };
}

// Returns only the text of the Dungeon Master, the chat also has loot, experience and players
export function getMasterLines(lines: ChatLine[], chatWidth: number): string[] {
  const entries: string[][] = [];
  let isMaster = false;

  for (const [index, { text }] of lines.entries()) {
    const masterText = text.match(/^\W*Dungeon\s+Master\W*[:;]\s*(.*)$/i);
    const isWrapped =
      index > 0 && lines[index - 1].right >= chatWidth * FULL_LINE_SHARE && !/^[([]/.test(text);

    if (masterText) {
      isMaster = true;
      entries.push([masterText[1]]);
    } else if (isMaster && isWrapped) {
      entries.at(-1)!.push(text);
    } else {
      isMaster = false;
    }
  }
  return entries.map(joinLines).filter((text) => /[a-z]{2}/i.test(text));
}

// Leaves only the title, the notes and the story, without buttons, names and places
export function cleanJournal(paragraphs: string[]): string[] {
  return paragraphs
    .map((paragraph) => fixPronoun(paragraph.replace(/\s*\[\w{2,8}\]/g, '')).trim())
    .filter((paragraph) => !/^(?:LFG|Share|Abandon|Quest Details|)$/i.test(paragraph))
    .filter((paragraph) => !/^(?:Bestowed by|In|Contact):/.test(paragraph))
    .map((paragraph) => paragraph.replace(/^Adventure Notes:/, 'Note:'))
    .map((paragraph) => (isUpperCase(paragraph) ? `${formatName(paragraph)}.` : paragraph));
}

// OCR output differs a little on every run
export function isRepeat(text: string, previousText: string): boolean {
  const words = text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
  const previousWords = previousText.toLowerCase().match(/[a-z0-9']+/g) ?? [];
  const length = Math.max(words.length, previousWords.length);
  if (length === 0) return true;

  const unmatched = [...previousWords];
  const common = words.filter((word) => {
    const index = unmatched.indexOf(word);
    if (index < 0) return false;
    unmatched.splice(index, 1);
    return true;
  });
  return common.length / length >= REPEAT_SIMILARITY;
}
