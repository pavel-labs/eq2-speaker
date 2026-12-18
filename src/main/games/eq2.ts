import path from 'node:path';
import { compareQuests, looksLikeQuest, mergeQuest } from '../../text';
import { getFingerprint, isSameImage } from '../fingerprint';
import { recognize } from '../ocr';
import { WatchedArea } from '../watchedArea';
import { LogWatcher, parseLine } from './eq2Log';
import type { GameOptions, GameReader } from './game';

// NPC lines come from the chat log, new quests from the screen
export class Eq2Reader implements GameReader {
  private logWatcher: LogWatcher | null = null;
  private offerArea: WatchedArea;
  private lastOffer = '';

  constructor(private options: GameOptions) {
    const { overlay, onStatus } = options;
    this.offerArea = new WatchedArea({ overlay, onStatus, getFingerprint, isSame: isSameImage });
  }

  start() {
    const { settings, onStatus } = this.options;
    this.stop();

    if (!settings.folder) {
      onStatus('status.chooseFolder');
      return;
    }
    this.logWatcher = new LogWatcher(settings.folder, {
      onLine: (line) => this.handleLine(line),
      onFileChange: (file) => {
        if (file) {
          onStatus('status.watching', { file: path.basename(file) });
        } else {
          onStatus('status.noLog');
        }
      },
      onError: (error) => onStatus('status.logError', {}, error),
    });
    this.logWatcher.start();
  }

  stop() {
    this.logWatcher?.stop();
    this.logWatcher = null;
  }

  async checkScreen() {
    const { settings, seenQuests, t, onMessage } = this.options;
    const region = settings.regions['eq2.offer'];
    const picture = region && (await this.offerArea.getNewPicture(region));
    if (!picture) return;

    const { paragraphs, confidence } = await recognize(picture.png);
    const text = paragraphs.join('\n');
    if (!looksLikeQuest(text, confidence)) return;

    const change = compareQuests(paragraphs, this.lastOffer);
    if (change.kind === 'same') return;
    if (change.kind === 'different' && seenQuests.has(text)) return;

    this.lastOffer = mergeQuest(this.lastOffer, change);
    seenQuests.add(text);
    onMessage(
      { kind: 'quest', speaker: t('newQuestTitle'), priority: 'normal' },
      change.paragraphs,
    );
  }

  cleanJournal(paragraphs: string[]) {
    return paragraphs;
  }

  private handleLine(line: string) {
    const npcLine = parseLine(line, this.options.settings.nearby);
    if (!npcLine) return;
    const { speaker, text } = npcLine;
    this.options.onMessage({ kind: 'npc', speaker, priority: 'normal' }, [text]);
  }
}
