export type RegionName = 'journal' | 'offer';
export type HotkeyName = 'quest' | 'skip' | 'lock' | 'hide';

/** Область экрана в долях монитора, чтобы не зависеть от масштаба Windows */
export interface Region { displayId: string; x: number; y: number; w: number; h: number }
export interface Bounds { x: number; y: number; width: number; height: number }

export interface Settings {
  folder: string;
  // что озвучивать
  muted: boolean;
  speakNpc: boolean;
  nearby: boolean;
  autoQuest: boolean;
  autoInterval: number;
  journal: Region | null;
  offer: Region | null;
  // голос
  voice: string;
  questVoice: string;
  rate: number;
  pitch: number;
  volume: number;
  varyNpc: boolean;
  // вид
  fontSize: number;
  opacity: number;
  showOriginal: boolean;
  bounds: Bounds | null;
  // прочее
  corrections: string;
  hotkeys: Record<HotkeyName, string>;
}

export const DEFAULTS: Settings = {
  folder: '', muted: false, speakNpc: true, nearby: false, autoQuest: true, autoInterval: 2,
  journal: null, offer: null, voice: '', questVoice: '', rate: 1.1, pitch: 1, volume: 1, varyNpc: true,
  fontSize: 16, opacity: 0.92, showOriginal: true, bounds: null, corrections: '',
  hotkeys: { quest: 'Control+Alt+Q', skip: 'Control+Alt+S', lock: 'Control+Alt+T', hide: 'Control+Alt+H' },
};

export interface Message {
  id: number;
  kind: 'npc' | 'quest';
  speaker: string;
  text: string;
  ru: string | null;
  /** прервать текущую речь и прочитать сразу */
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
  test(): Promise<void>;
  quit(): Promise<void>;
  onMessage(fn: (m: Message) => void): void;
  onSettings(fn: (s: Settings) => void): void;
  onStatus(fn: (text: string) => void): void;
  onLocked(fn: (on: boolean) => void): void;
  onSkip(fn: () => void): void;
}

export interface RegionApi {
  image(): Promise<string>;
  done(rect: { x: number; y: number; w: number; h: number } | null): void;
}
