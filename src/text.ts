const MIN_CONFIDENCE = 70;
const MIN_WORDS = 8;
const SEEN_SIMILARITY = 0.6;
const KNOWN_SENTENCE_SIMILARITY = 0.8;
const MIN_COMMON_PAIRS = 3;

export function splitSentences(text: string): string[] {
  const sentences = text.match(/[^.!?]+(?:[.!?]+["']?|$)/g) ?? [text];
  return sentences.map((sentence) => sentence.trim()).filter(Boolean);
}

export function applyCorrections(text: string, corrections: string): string {
  return corrections.split('\n').reduce((result, line) => {
    const separator = line.indexOf('=');
    if (separator < 1) return result;

    const from = line.slice(0, separator).trim();
    const to = line.slice(separator + 1).trim();
    return from ? result.replaceAll(from, to) : result;
  }, text);
}

export function joinLines(lines: string[]): string {
  return (
    lines
      .map((line) => line.trim())
      .filter(Boolean)
      .join('\n')
      .replace(/([a-z])-\n([a-z])/g, '$1$2')
      .replace(/\s+/g, ' ')
      // Tesseract often reads a standalone "I" as "|"
      .replace(/(^|\s)\|(?=\s|')/g, '$1I')
      .trim()
  );
}

function getWords(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
}

function getWordPairs(text: string): Set<string> {
  const words = getWords(text);
  return new Set(words.slice(1).map((word, index) => `${words[index]} ${word}`));
}

// OCR output differs slightly on every run, so an exact comparison would not work here
export function isSeen(text: string, seenTexts: string[]): boolean {
  const pairs = [...getWordPairs(text)];
  if (pairs.length === 0) return true;

  return seenTexts.some((seenText) => {
    const seenPairs = getWordPairs(seenText);
    const common = pairs.filter((pair) => seenPairs.has(pair));
    return common.length / pairs.length >= SEEN_SIMILARITY;
  });
}

export function looksLikeQuest(text: string, confidence: number): boolean {
  const words = getWords(text).filter((word) => word.length > 1);
  return confidence >= MIN_CONFIDENCE && words.length >= MIN_WORDS;
}

export interface QuestChange {
  kind: 'different' | 'same' | 'continued';
  paragraphs: string[];
}

// Finds the sentences that appeared after the player scrolled the quest text down
export function compareQuests(paragraphs: string[], previousText: string): QuestChange {
  const previousPairs = getWordPairs(previousText);
  const previousWords = new Set(getWords(previousText));

  const countCommonPairs = (pairs: string[]) =>
    pairs.filter((pair) => previousPairs.has(pair)).length;

  const isKnown = (sentence: string) => {
    const pairs = [...getWordPairs(sentence)];
    if (pairs.length === 0) return getWords(sentence).every((word) => previousWords.has(word));
    return countCommonPairs(pairs) / pairs.length >= KNOWN_SENTENCE_SIMILARITY;
  };

  // After scrolling, the text starts with something that was already on the screen
  const [first = '', second = ''] = paragraphs.flatMap(splitSentences);
  const start = [first, second].filter(isKnown).join(' ');
  const isSameQuest = countCommonPairs([...getWordPairs(start)]) >= MIN_COMMON_PAIRS;
  if (!isSameQuest) return { kind: 'different', paragraphs };

  const newParagraphs = paragraphs
    .map((paragraph) =>
      splitSentences(paragraph)
        .filter((sentence) => !isKnown(sentence))
        .join(' '),
    )
    .filter(Boolean);

  if (newParagraphs.length === 0) return { kind: 'same', paragraphs };
  return { kind: 'continued', paragraphs: newParagraphs };
}
