import { cleanJournal } from '../ddo';
import type { TFunction, TranslationKey, TranslationParams } from '../i18n';
import type { MessageSource, Region, RegionName, Settings } from '../shared';
import { DialogReader } from './dialogs';
import { getFingerprint, isSameImage } from './fingerprint';
import { recognize } from './ocr';
import type { Overlay } from './overlay';
import { captureRegion, overlapsRegion, pickRegion } from './screen';
import { compareQuests, isSeen, looksLikeQuest, type QuestChange } from '../text';
import { readJson, sleep, writeJson } from './utils';
import { WatchedArea } from './watchedArea';

const MAX_SEEN_QUESTS = 500;

const REGION_TIPS: Record<RegionName, TranslationKey> = {
  journal: 'regionTip.quest',
  offer: 'regionTip.quest',
  ddoJournal: 'regionTip.quest',
  dialog: 'regionTip.dialog',
  chat: 'regionTip.chat',
};

interface QuestReaderOptions {
  settings: Settings;
  overlay: Overlay;
  seenFile: string;
  t: TFunction;
  updateSettings: (patch: Partial<Settings>) => void;
  onStatus: (key: TranslationKey, params?: TranslationParams, error?: unknown) => void;
  onMessage: (source: MessageSource, paragraphs: string[], replies?: string[]) => Promise<boolean>;
}

export class QuestReader {
  private seen: string[];
  private busy = false;
  private watching = false;
  private offerArea: WatchedArea;
  private dialogReader: DialogReader;
  private lastJournal = '';
  private lastOffer = '';

  constructor(private options: QuestReaderOptions) {
    this.seen = readJson(options.seenFile, []);
    this.offerArea = new WatchedArea({
      overlay: options.overlay,
      onStatus: options.onStatus,
      getFingerprint,
      isSame: isSameImage,
    });
    this.dialogReader = new DialogReader(options);
  }

  async selectRegion(name: RegionName) {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.pickRegion(name);
    } catch (error) {
      this.options.onStatus('status.error', {}, error);
    } finally {
      this.busy = false;
    }
  }

  async readJournal() {
    if (this.busy) return;
    this.busy = true;

    const { settings, t, onStatus, onMessage } = this.options;
    const isDdo = settings.game === 'ddo';
    const regionName = isDdo ? 'ddoJournal' : 'journal';
    try {
      if (!settings[regionName]) await this.pickRegion(regionName);
      const region = settings[regionName];
      if (!region) return;

      onStatus('status.reading');
      const result = await recognize(await this.captureJournal(region));
      const paragraphs = isDdo ? cleanJournal(result.paragraphs) : result.paragraphs;
      if (paragraphs.length === 0) {
        onStatus('status.noText');
        return;
      }
      const change = compareQuests(paragraphs, this.lastJournal);
      this.lastJournal = this.mergeText(this.lastJournal, change);
      this.remember(paragraphs.join('\n'));
      const source: MessageSource = { kind: 'quest', speaker: t('questTitle'), urgent: true };
      if (await onMessage(source, change.paragraphs)) onStatus('status.done');
    } catch (error) {
      onStatus('status.questError', {}, error);
    } finally {
      this.busy = false;
    }
  }

  async watchScreen() {
    const { settings, onStatus } = this.options;
    this.watching = true;

    while (this.watching) {
      await sleep(settings.autoInterval * 1000);
      if (!this.watching || !settings.autoQuest || this.busy) continue;
      try {
        if (settings.game === 'ddo') {
          await this.dialogReader.check();
        } else {
          await this.checkOffer();
        }
      } catch (error) {
        onStatus('status.autoError', {}, error);
      }
    }
  }

  stopWatching() {
    this.watching = false;
  }

  forgetQuests() {
    this.seen = [];
    writeJson(this.options.seenFile, this.seen);
    this.options.onStatus('status.forgotten');
  }

  private async checkOffer() {
    const { settings, t, onMessage } = this.options;
    const picture = settings.offer && (await this.offerArea.getNewPicture(settings.offer));
    if (!picture) return;

    const { paragraphs, confidence } = await recognize(picture.png);
    const text = paragraphs.join('\n');
    if (!looksLikeQuest(text, confidence)) return;

    const change = compareQuests(paragraphs, this.lastOffer);
    if (change.kind === 'same') return;
    if (change.kind === 'different' && isSeen(text, this.seen)) return;

    this.lastOffer = this.mergeText(this.lastOffer, change);
    this.remember(text);
    onMessage({ kind: 'quest', speaker: t('newQuestTitle'), urgent: false }, change.paragraphs);
  }

  private async pickRegion(name: RegionName) {
    const { overlay, t, updateSettings } = this.options;
    const region = await overlay.hideDuring(() =>
      pickRegion(overlay.window.getBounds(), t(REGION_TIPS[name])),
    );
    if (!region) return;

    updateSettings({ [name]: region });
    // the selection window stays on screen for a moment after closing
    await sleep(400);
  }

  private captureJournal(region: Region) {
    const { overlay } = this.options;
    const capture = () => captureRegion(region);
    return overlapsRegion(region, overlay.window.getBounds())
      ? overlay.hideDuring(capture)
      : capture();
  }

  private mergeText(previousText: string, { kind, paragraphs }: QuestChange) {
    if (kind === 'same') return previousText;
    const text = paragraphs.join('\n');
    return kind === 'continued' ? `${previousText}\n${text}` : text;
  }

  private remember(text: string) {
    if (isSeen(text, this.seen)) return;
    this.seen = [...this.seen, text].slice(-MAX_SEEN_QUESTS);
    writeJson(this.options.seenFile, this.seen);
  }
}
