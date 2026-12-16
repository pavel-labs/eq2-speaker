import type { UiLanguage } from './i18n';

export const LANGUAGES = {
  ru: { name: 'Русский', englishName: 'Russian' },
  pl: { name: 'Polski', englishName: 'Polish' },
  uk: { name: 'Українська', englishName: 'Ukrainian' },
  de: { name: 'Deutsch', englishName: 'German' },
  es: { name: 'Español', englishName: 'Spanish' },
  fr: { name: 'Français', englishName: 'French' },
};

export type Language = keyof typeof LANGUAGES;
export type Engine = 'local' | 'ollama';
export type RegionName = 'journal' | 'offer';
export type HotkeyName = 'quest' | 'skip' | 'lock' | 'hide';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// x, y, w and h are fractions of the display size, so they survive DPI changes
export interface Region {
  displayId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Settings {
  folder: string;
  lang: Language;
  uiLang: UiLanguage;
  muted: boolean;
  speakNpc: boolean;
  nearby: boolean;
  autoQuest: boolean;
  autoInterval: number;
  journal: Region | null;
  offer: Region | null;
  voice: string;
  questVoice: string;
  rate: number;
  pitch: number;
  volume: number;
  varyNpc: boolean;
  fontSize: number;
  opacity: number;
  showOriginal: boolean;
  bounds: Rect | null;
  engine: Engine;
  ollamaModel: string;
  ollamaGpu: boolean;
  corrections: Partial<Record<Language, string>>;
  hotkeys: Record<HotkeyName, string>;
}

export const DEFAULT_SETTINGS: Settings = {
  folder: '',
  lang: 'ru',
  uiLang: 'ru',
  muted: false,
  speakNpc: true,
  nearby: false,
  autoQuest: true,
  autoInterval: 2,
  journal: null,
  offer: null,
  voice: '',
  questVoice: '',
  rate: 1.1,
  pitch: 1,
  volume: 1,
  varyNpc: true,
  fontSize: 16,
  opacity: 0.92,
  showOriginal: true,
  bounds: null,
  engine: 'local',
  ollamaModel: 'translategemma:4b',
  ollamaGpu: false,
  corrections: {},
  hotkeys: {
    quest: 'Control+Alt+Q',
    skip: 'Control+Alt+S',
    lock: 'Control+Alt+T',
    hide: 'Control+Alt+H',
  },
};

export interface Message {
  id: number;
  kind: 'npc' | 'quest';
  speaker: string;
  text: string;
  lang: Language;
  translation: string | null;
  urgent: boolean;
}

export interface Api {
  init(): Promise<{ settings: Settings; status: string }>;
  updateSettings(patch: Partial<Settings>): Promise<void>;
  resetSettings(): Promise<void>;
  chooseFolder(): Promise<void>;
  selectRegion(name: RegionName): Promise<void>;
  clearRegion(name: RegionName): Promise<void>;
  readQuest(): Promise<void>;
  forgetQuests(): Promise<void>;
  suspendHotkeys(suspended: boolean): Promise<void>;
  pullModel(): Promise<void>;
  testTranslation(): Promise<void>;
  quit(): Promise<void>;
  onMessage(callback: (message: Message) => void): void;
  onSettings(callback: (settings: Settings) => void): void;
  onStatus(callback: (status: string) => void): void;
  onLocked(callback: (locked: boolean) => void): void;
  onSkip(callback: () => void): void;
}

export interface RegionApi {
  init(): Promise<{ image: string; tip: string }>;
  done(region: Omit<Region, 'displayId'> | null): void;
}
