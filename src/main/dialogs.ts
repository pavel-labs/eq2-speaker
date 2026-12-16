import sharp from 'sharp';
import { getMasterLines, isRepeat, parseDialog } from '../ddo';
import type { TFunction, TranslationKey } from '../i18n';
import type { MessageSource, Settings } from '../shared';
import { findGoldLines, getTextFingerprint, hasText, isSameText } from './fingerprint';
import { getConfidence, readLines } from './ocr';
import type { Overlay } from './overlay';
import { WatchedArea } from './watchedArea';

const MIN_CONFIDENCE = 70;
const MAX_MASTER_LINES = 20;

interface DialogReaderOptions {
  settings: Settings;
  overlay: Overlay;
  t: TFunction;
  onStatus: (key: TranslationKey) => void;
  onMessage: (source: MessageSource, paragraphs: string[], replies?: string[]) => void;
}

// Unlike EverQuest II, Dungeons & Dragons Online is read only from the screen
export class DialogReader {
  private dialogArea: WatchedArea;
  private chatArea: WatchedArea;
  private lastDialog = '';
  private masterLines: string[] = [];

  constructor(private options: DialogReaderOptions) {
    const { overlay, onStatus } = options;
    const areaOptions = {
      overlay,
      onStatus,
      getFingerprint: getTextFingerprint,
      isSame: isSameText,
    };
    this.dialogArea = new WatchedArea(areaOptions);
    this.chatArea = new WatchedArea(areaOptions);
  }

  async check() {
    await this.checkDialog();
    await this.checkChat();
  }

  private async checkDialog() {
    const { settings, onMessage } = this.options;
    if (!settings.dialog) return;

    const picture = await this.dialogArea.getNewPicture(settings.dialog);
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
    onMessage({ kind: 'npc', speaker, urgent: true }, paragraphs, replies);
  }

  private async checkChat() {
    const { settings, t, onMessage } = this.options;
    if (!settings.chat) return;

    const picture = await this.chatArea.getNewPicture(settings.chat);
    if (!picture || !hasText(picture.fingerprint)) return;

    const { width = 0 } = await sharp(picture.png).metadata();
    const lines = getMasterLines(await readLines(picture.png), width);
    const newLines = lines.filter(
      (line) => !this.masterLines.some((known) => isRepeat(line, known)),
    );
    if (newLines.length === 0) return;

    this.masterLines = [...this.masterLines, ...newLines].slice(-MAX_MASTER_LINES);
    onMessage({ kind: 'quest', speaker: t('masterTitle'), urgent: false }, newLines);
  }
}
