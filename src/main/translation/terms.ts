import type { Language } from '../../shared';

// Words the translation models get wrong, with synonyms they handle well
const SYNONYMS: [RegExp, string][] = [
  [/\bHail\b(?=[,.!])/g, 'Greetings'],
  [/\bhail\b(?=[,.!])/g, 'greetings'],
  [/\bWell met\b/g, 'Greetings'],
  [/\bwell met\b/g, 'greetings'],
  [/\bFarewell\b/g, 'Goodbye'],
  [/\bfarewell\b/g, 'goodbye'],
  [/\bBe ?gone\b(?=[,.!])/g, 'Go away'],
  [/\bbe ?gone\b(?=[,.!])/g, 'go away'],
  [/\bpelt(s?)\b/g, 'hide$1'],
  // otherwise it means a celebration
  [/\bParty\b/g, 'Group'],
  [/\bparty\b/g, 'group'],
  [/\bClose Window\b/g, 'Close this window'],
  [/\b([Tt])reant(s?)\b/g, '$1ree monster$2'],
];

const LANGUAGE_SYNONYMS: Partial<Record<Language, [RegExp, string][]>> = {
  // otherwise it means a camping trailer
  pl: [[/\bcaravan(s?)\b/g, 'wagon$1']],
};

// "Guard Bo" is often read as a name of a place, "the guard named Bo" never is
const TITLES: Record<string, string> = {
  Archmage: 'archmage',
  Armorer: 'armorer',
  Blacksmith: 'blacksmith',
  Elder: 'elder',
  Guard: 'guard',
  Guardian: 'guard',
  Herald: 'messenger',
  Innkeeper: 'innkeeper',
  Mender: 'craftsman',
  Merchant: 'merchant',
  Overseer: 'overseer',
  Priestess: 'priestess',
  Sage: 'sage',
  Scholar: 'scholar',
  Scout: 'scout',
  Sentry: 'guard',
  Watchman: 'watchman',
};
const NOT_NAMES = 'Captain|Commander|District|Grove|Guild|Hall|House|Keep|Post|Quarter|Tower|Wood';
const TITLE_WITH_NAME = new RegExp(
  `(^|[.!?]["']?\\s+)?\\b(?:[Tt]he )?(${Object.keys(TITLES).join('|')}) (?!(?:${NOT_NAMES})\\b)(?=[A-Z][a-z])`,
  'g',
);

// The models decline "goblin" correctly but not its neighbours, so one is swapped for the other
const CREATURES: Partial<Record<Language, { goblin: string; names: Record<string, string> }>> = {
  ru: {
    goblin: 'гоблин',
    names: {
      aviak: 'авиак',
      centaur: 'кентавр',
      gnoll: 'гнолл',
      kobold: 'кобольд',
      ogre: 'огр',
      sarnak: 'сарнак',
      satyr: 'сатир',
    },
  },
  pl: {
    goblin: 'goblin',
    names: { gnoll: 'gnoll', kobold: 'kobold', ogre: 'ogr', sarnak: 'sarnak' },
  },
  uk: {
    goblin: 'гоблін',
    names: { gnoll: 'гнол', kobold: 'кобольд', ogre: 'огр', sarnak: 'сарнак' },
  },
};

export interface ProtectedText {
  text: string;
  // returns null when the model lost or changed a placeholder
  restore: (translation: string) => string | null;
}

export function simplify(text: string, lang: Language): string {
  const synonyms = [...SYNONYMS, ...(LANGUAGE_SYNONYMS[lang] ?? [])];
  const simplified = synonyms.reduce(
    (result, [pattern, synonym]) => result.replace(pattern, synonym),
    text,
  );
  return simplified.replace(TITLE_WITH_NAME, (_match, start: string | undefined, title: string) =>
    start === undefined ? `the ${TITLES[title]} named ` : `${start}The ${TITLES[title]} named `,
  );
}

function matchCase(word: string, sample: string) {
  const isCapitalized = sample[0] !== sample[0].toLowerCase();
  return isCapitalized ? word[0].toUpperCase() + word.slice(1) : word;
}

export function protectCreature(text: string, lang: Language): ProtectedText | null {
  const creatures = CREATURES[lang];
  if (!creatures || /\bgoblin/i.test(text)) return null;

  const found = Object.keys(creatures.names).filter((name) =>
    new RegExp(`\\b${name}s?\\b`, 'i').test(text),
  );
  if (found.length !== 1) return null;

  const [creature] = found;
  return {
    text: text.replace(new RegExp(`\\b${creature}(?=s?\\b)`, 'gi'), (match) =>
      matchCase('goblin', match),
    ),
    restore: (translation) => {
      const goblin = new RegExp(creatures.goblin, 'gi');
      if (!goblin.test(translation)) return null;
      return translation.replace(goblin, (match) => matchCase(creatures.names[creature], match));
    },
  };
}

export function parseGlossary(glossary: string): [string, string][] {
  return (
    glossary
      .split('\n')
      .map((line) => line.split('=').map((part) => part.trim()))
      .filter(([term, translation]) => term && translation)
      .map(([term, translation]): [string, string] => [term, translation])
      // "Qeynos Guard" has to be found before "Qeynos"
      .sort(([a], [b]) => b.length - a.length)
  );
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function protectGlossary(text: string, glossary: [string, string][]): ProtectedText {
  const translations: string[] = [];

  const protectedText = glossary.reduce((result, [term, translation]) => {
    const isCommonWord = term === term.toLowerCase();
    const pattern = new RegExp(`(?<!\\w)${escapeRegExp(term)}(?!\\w)`, isCommonWord ? 'gi' : 'g');
    return result.replace(pattern, () => {
      translations.push(translation);
      return `XQ${translations.length}`;
    });
  }, text);

  return {
    text: protectedText,
    restore: (translation) => {
      const found = translation.match(/XQ\d+/g) ?? [];
      const isComplete =
        found.length === translations.length && new Set(found).size === translations.length;
      if (!isComplete) return null;
      return translation.replace(/XQ(\d+)/g, (_match, index) => translations[index - 1]);
    },
  };
}
