export function splitSentences(text: string): string[] {
  return text.match(/[^.!?]+(?:[.!?]+["']?|$)/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
}

/** Applies "wrong = right" corrections, one per line */
export function applyCorrections(text: string, rules: string): string {
  for (const line of rules.split('\n')) {
    const i = line.indexOf('=');
    const from = line.slice(0, i).trim();
    if (i > 0 && from) text = text.replaceAll(from, line.slice(i + 1).trim());
  }
  return text;
}

/** Joins the OCR lines of a paragraph into one text */
export function joinLines(lines: string[]): string {
  return lines
    .map((l) => l.trim())
    .filter(Boolean)
    .join('\n')
    .replace(/([a-z])-\n([a-z])/g, '$1$2')
    .replace(/\s+/g, ' ')
    .replace(/(^|\s)\|(?=\s|')/g, '$1I') // common OCR mistake: | instead of I
    .trim();
}

const words = (text: string) => text.toLowerCase().match(/[a-z']+/g) ?? [];

function pairs(text: string): Set<string> {
  const w = words(text);
  return new Set(w.slice(1).map((x, i) => `${w[i]} ${x}`));
}

/** Was this text read before? Compares word pairs, because OCR errors vary and the window may have been scrolled */
export function isSeen(text: string, seen: string[]): boolean {
  const now = pairs(text);
  if (!now.size) return true;
  return seen.some((old) => {
    const before = pairs(old);
    let same = 0;
    for (const p of now) if (before.has(p)) same++;
    return same / now.size >= 0.6;
  });
}

/** Rejects random "text" that OCR finds in the game world */
export function looksLikeQuest(text: string, confidence: number): boolean {
  return confidence >= 70 && words(text).filter((w) => w.length > 1).length >= 8;
}
