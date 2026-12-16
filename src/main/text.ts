const MIN_CONFIDENCE = 70;
const MIN_WORDS = 8;
const SEEN_SIMILARITY = 0.6;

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
  return text.toLowerCase().match(/[a-z']+/g) ?? [];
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
