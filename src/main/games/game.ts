import type { TFunction, TranslationKey, TranslationParams } from '../../i18n';
import type { MessageSource, Settings } from '../../shared';
import type { Overlay } from '../overlay';
import type { SeenQuests } from '../seenQuests';

export interface GameOptions {
  settings: Settings;
  overlay: Overlay;
  seenQuests: SeenQuests;
  t: TFunction;
  onStatus: (key: TranslationKey, params?: TranslationParams, error?: unknown) => void;
  onMessage: (source: MessageSource, paragraphs: string[], replies?: string[]) => Promise<boolean>;
}

export interface GameReader {
  // Called when the game is chosen and after its settings change
  start(): void;
  stop(): void;
  // Called every few seconds, reads what has appeared on the screen
  checkScreen(): Promise<void>;
  cleanJournal(paragraphs: string[]): string[];
}
