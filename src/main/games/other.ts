import {
  compareQuests,
  fixCapitals,
  formatName,
  isRepeat,
  isUpperCase,
  looksLikeDialog,
  mergeQuest,
} from '../../text';
import { getPageFingerprint, isSameText } from '../fingerprint';
import { readLines, recognize } from '../ocr';
import { captureRegion } from '../screen';
import { WatchedArea } from '../watchedArea';
import type { GameOptions, GameReader } from './game';

// Works with any game: reads everything that appears in the selected area
export class OtherGameReader implements GameReader {
  private dialogArea: WatchedArea;
  private lastDialog = '';

  constructor(private options: GameOptions) {
    const { overlay, onStatus } = options;
    this.dialogArea = new WatchedArea({
      overlay,
      onStatus,
      getFingerprint: getPageFingerprint,
      isSame: isSameText,
    });
  }

  start() {
    const { settings, onStatus } = this.options;
    onStatus(settings.regions['other.dialog'] ? 'status.watchingScreen' : 'status.chooseDialog');
  }

  stop() {}

  async checkScreen() {
    const { settings, t, onMessage } = this.options;
    const region = settings.regions['other.dialog'];
    const picture = region && (await this.dialogArea.getNewPicture(region));
    if (!picture) return;

    const { paragraphs, confidence } = await recognize(picture.png);
    const text = paragraphs.join('\n');
    if (!looksLikeDialog(text, confidence)) {
      // The window was closed, the same text will be read again next time
      this.lastDialog = '';
      return;
    }
    if (isRepeat(text, this.lastDialog)) return;

    const change = compareQuests(paragraphs, this.lastDialog);
    if (change.kind === 'same') return;
    this.lastDialog = mergeQuest(this.lastDialog, change);

    const name = await this.readName();
    onMessage(
      { kind: name ? 'npc' : 'quest', speaker: name || t('dialogTitle'), priority: 'high' },
      change.paragraphs.map(fixCapitals),
    );
  }

  cleanJournal(paragraphs: string[]) {
    return paragraphs.map(fixCapitals);
  }

  private async readName(): Promise<string> {
    const region = this.options.settings.regions['other.name'];
    if (!region) return '';

    const [line] = await readLines(await captureRegion(region));
    const name = line?.text.replace(/^[^a-z]+|[^a-z]+$/gi, '') ?? '';
    return isUpperCase(name) ? formatName(name) : name;
  }
}
