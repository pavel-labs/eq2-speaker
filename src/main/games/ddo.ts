import sharp from 'sharp';
import { isRepeat } from '../../text';
import { findGoldLines, getWindowFingerprint, hasText, isSameText } from '../fingerprint';
import { getConfidence, readLines } from '../ocr';
import { WatchedArea } from '../watchedArea';
import { cleanJournal, getMasterLines, parseDialog } from './ddoText';
import type { GameOptions, GameReader } from './game';

const MIN_CONFIDENCE = 70;
const MAX_MASTER_LINES = 20;

// There is no chat log to follow, everything is read from the screen
export class DdoReader implements GameReader {
  private dialogArea: WatchedArea;
  private chatArea: WatchedArea;
  private lastDialog = '';
  private masterLines: string[] = [];

  constructor(private options: GameOptions) {
    const { overlay, onStatus } = options;
    const areaOptions = {
      overlay,
      onStatus,
      getFingerprint: getWindowFingerprint,
      isSame: isSameText,
    };
    this.dialogArea = new WatchedArea(areaOptions);
    this.chatArea = new WatchedArea(areaOptions);
  }

  start() {
    const { settings, onStatus } = this.options;
    onStatus(settings.regions['ddo.dialog'] ? 'status.watchingScreen' : 'status.chooseDialog');
  }

  stop() {}

  async checkScreen() {
    await this.checkDialog();
    await this.checkChat();
  }

  cleanJournal(paragraphs: string[]) {
    return cleanJournal(paragraphs);
  }

  private async checkDialog() {
    const { settings, onMessage } = this.options;
    const region = settings.regions['ddo.dialog'];
    const picture = region && (await this.dialogArea.getNewPicture(region));
    if (!picture) return;
    if (!hasText(picture.fingerprint)) {
      // The window was closed, the same line will be read again next time
      this.lastDialog = '';
      return;
    }

    const lines = await readLines(picture.png);
    if (getConfidence(lines) < MIN_CONFIDENCE) return;

    const goldLines = await findGoldLines(picture.png, lines);
    const dialog = parseDialog(
      lines.map((line) => ({
        ...line,
        height: line.bottom - line.top,
        isGold: goldLines.has(line),
      })),
    );
    if (!dialog) return;

    const { speaker, paragraphs, replies } = dialog;
    const text = paragraphs.join('\n');
    if (isRepeat(text, this.lastDialog)) return;

    this.lastDialog = text;
    onMessage({ kind: 'npc', speaker, priority: 'high' }, paragraphs, replies);
  }

  private async checkChat() {
    const { settings, t, onMessage } = this.options;
    const region = settings.regions['ddo.chat'];
    const picture = region && (await this.chatArea.getNewPicture(region));
    if (!picture || !hasText(picture.fingerprint)) return;

    const { width = 0 } = await sharp(picture.png).metadata();
    const lines = getMasterLines(await readLines(picture.png), width);
    const newLines = lines.filter(
      (line) => !this.masterLines.some((known) => isRepeat(line, known)),
    );
    if (newLines.length === 0) return;

    this.masterLines = [...this.masterLines, ...newLines].slice(-MAX_MASTER_LINES);
    onMessage({ kind: 'quest', speaker: t('masterTitle'), priority: 'normal' }, newLines);
  }
}
