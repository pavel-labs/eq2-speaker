import type { UiLanguage } from './i18n';
import type { CustomRole } from './roles';

export const LANGUAGES = {
  ru: { name: 'Русский', englishName: 'Russian' },
  pl: { name: 'Polski', englishName: 'Polish' },
  uk: { name: 'Українська', englishName: 'Ukrainian' },
  cs: { name: 'Čeština', englishName: 'Czech' },
  de: { name: 'Deutsch', englishName: 'German' },
  es: { name: 'Español', englishName: 'Spanish' },
  fr: { name: 'Français', englishName: 'French' },
};

// The name of the last one is translated
export const GAMES = {
  eq2: 'EverQuest II',
  ddo: 'Dungeons & Dragons Online',
  other: null,
};

export type Game = keyof typeof GAMES;
export type Language = keyof typeof LANGUAGES;
export type Engine = 'local' | 'ollama';
export type RegionName =
  `${Game}.journal` | 'eq2.offer' | 'ddo.dialog' | 'ddo.chat' | 'other.dialog' | 'other.name';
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
  game: Game;
  folder: string;
  lang: Language;
  uiLang: UiLanguage;
  muted: boolean;
  speakNpc: boolean;
  nearby: boolean;
  autoQuest: boolean;
  autoInterval: number;
  regions: Partial<Record<RegionName, Region>>;
  voice: string;
  questVoice: string;
  rate: number;
  pitch: number;
  volume: number;
  castNpc: boolean;
  roles: Record<string, CustomRole>;
  fontSize: number;
  opacity: number;
  showOriginal: boolean;
  bounds: Rect | null;
  engine: Engine;
  ollamaModel: string;
  ollamaGpu: boolean;
  glossary: Partial<Record<Language, string>>;
  corrections: Partial<Record<Language, string>>;
  autoUpdate: boolean;
  hotkeys: Record<HotkeyName, string>;
}

export const DEFAULT_SETTINGS: Settings = {
  game: 'eq2',
  folder: '',
  lang: 'ru',
  uiLang: 'ru',
  muted: false,
  speakNpc: true,
  nearby: false,
  autoQuest: true,
  autoInterval: 2,
  regions: {},
  voice: '',
  questVoice: '',
  rate: 1.1,
  pitch: 1,
  volume: 1,
  castNpc: true,
  roles: {},
  fontSize: 16,
  opacity: 0.92,
  showOriginal: true,
  bounds: null,
  engine: 'local',
  ollamaModel: 'translategemma:4b',
  ollamaGpu: false,
  glossary: {},
  corrections: {},
  autoUpdate: true,
  hotkeys: {
    quest: 'Control+Alt+Q',
    skip: 'Control+Alt+S',
    lock: 'Control+Alt+T',
    hide: 'Control+Alt+H',
  },
};

export interface MessageSource {
  kind: 'npc' | 'quest';
  speaker: string;
  // high interrupts the current speech, requested also closes the settings
  priority: 'normal' | 'high' | 'requested';
}

export interface Message extends MessageSource {
  id: number;
  text: string;
  lang: Language;
  translation: string | null;
  replies: string[];
}

export interface Speech {
  samples: Float32Array<ArrayBuffer>;
  sampleRate: number;
}

export interface AppInfo {
  settings: Settings;
  status: string;
  version: string;
}

export interface Api {
  init(): Promise<AppInfo>;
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
  synthesize(voiceIds: string[], text: string, speed: number): Promise<Speech | null>;
  installUpdate(): Promise<void>;
  quit(): Promise<void>;
  onMessage(callback: (message: Message) => void): void;
  onSettings(callback: (settings: Settings) => void): void;
  onStatus(callback: (status: string) => void): void;
  onLocked(callback: (locked: boolean) => void): void;
  onSkip(callback: () => void): void;
  onUpdateReady(callback: (version: string) => void): void;
}

export interface RegionApi {
  init(): Promise<{ image: string; tip: string }>;
  done(region: Omit<Region, 'displayId'> | null): void;
}
