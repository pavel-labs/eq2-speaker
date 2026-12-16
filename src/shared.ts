import type { UiLang } from './i18n';

/** Target languages: native name, and the English name used in model prompts */
export const LANGS = {
  ru: { name: 'Русский', english: 'Russian' },
  pl: { name: 'Polski', english: 'Polish' },
  uk: { name: 'Українська', english: 'Ukrainian' },
  de: { name: 'Deutsch', english: 'German' },
  es: { name: 'Español', english: 'Spanish' },
  fr: { name: 'Français', english: 'French' },
} as const;
export type Lang = keyof typeof LANGS;

export type RegionName = 'journal' | 'offer';
export type Engine = 'local' | 'ollama';
export type HotkeyName = 'quest' | 'skip' | 'lock' | 'hide';

/** A screen area as fractions of the display, independent of Windows scaling */
export interface Region { displayId: string; x: number; y: number; w: number; h: number }
export interface Bounds { x: number; y: number; width: number; height: number }

export interface Settings {
  folder: string;
  lang: Lang;
  uiLang: UiLang;
  // what to read aloud
  muted: boolean;
  speakNpc: boolean;
  nearby: boolean;
  autoQuest: boolean;
  autoInterval: number;
  journal: Region | null;
  offer: Region | null;
  // voice
  voice: string;
  questVoice: string;
  rate: number;
  pitch: number;
  volume: number;
  varyNpc: boolean;
  // appearance
  fontSize: number;
  opacity: number;
  showOriginal: boolean;
  bounds: Bounds | null;
  // translation
  engine: Engine;
  ollamaModel: string;
  ollamaGpu: boolean;
  corrections: Partial<Record<Lang, string>>;
  hotkeys: Record<HotkeyName, string>;
}

export const DEFAULTS: Settings = {
  folder: '', lang: 'ru', uiLang: 'ru', muted: false, speakNpc: true, nearby: false, autoQuest: true, autoInterval: 2,
  journal: null, offer: null, voice: '', questVoice: '', rate: 1.1, pitch: 1, volume: 1, varyNpc: true,
  fontSize: 16, opacity: 0.92, showOriginal: true, bounds: null,
  engine: 'local', ollamaModel: 'translategemma:4b', ollamaGpu: false, corrections: {},
  hotkeys: { quest: 'Control+Alt+Q', skip: 'Control+Alt+S', lock: 'Control+Alt+T', hide: 'Control+Alt+H' },
};

export interface Message {
  id: number;
  kind: 'npc' | 'quest';
  speaker: string;
  text: string;
  lang: Lang;
  translation: string | null;
  /** interrupt current speech and read this immediately */
  urgent: boolean;
}

export interface Api {
  init(): Promise<{ settings: Settings; status: string }>;
  set(patch: Partial<Settings>): Promise<void>;
  chooseFolder(): Promise<void>;
  selectRegion(name: RegionName): Promise<void>;
  clearRegion(name: RegionName): Promise<void>;
  readQuest(): Promise<void>;
  forgetQuests(): Promise<void>;
  resetSettings(): Promise<void>;
  suspendHotkeys(on: boolean): Promise<void>;
  pullModel(): Promise<void>;
  test(): Promise<void>;
  quit(): Promise<void>;
  onMessage(fn: (m: Message) => void): void;
  onSettings(fn: (s: Settings) => void): void;
  onStatus(fn: (text: string) => void): void;
  onLocked(fn: (on: boolean) => void): void;
  onSkip(fn: () => void): void;
}

export interface RegionApi {
  init(): Promise<{ image: string; tip: string }>;
  done(rect: { x: number; y: number; w: number; h: number } | null): void;
}
