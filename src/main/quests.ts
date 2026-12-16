import type { TFunction, TranslationKey, TranslationParams } from '../i18n';
import type { RegionName, Settings } from '../shared';
import { getFingerprint, isSameImage, recognize } from './ocr';
import type { Overlay } from './overlay';
import { captureRegion, overlapsRegion, pickRegion } from './screen';
import { compareQuests, isSeen, looksLikeQuest, type QuestChange } from '../text';
import { readJson, sleep, writeJson } from './utils';

const MAX_SEEN_QUESTS = 500;

interface QuestReaderOptions {
  settings: Settings;
  overlay: Overlay;
  seenFile: string;
  t: TFunction;
  updateSettings: (patch: Partial<Settings>) => void;
  onStatus: (key: TranslationKey, params?: TranslationParams, error?: unknown) => void;
  onQuest: (title: string, paragraphs: string[], urgent: boolean) => Promise<boolean>;
}

export class QuestReader {
  private seen: string[];
  private busy = false;
  private watching = false;
  private previousImage: Buffer | null = null;
  private processedImage: Buffer | null = null;
  private lastJournal = '';
  private lastOffer = '';

  constructor(private options: QuestReaderOptions) {
    this.seen = readJson(options.seenFile, []);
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

    const { settings, t, onStatus, onQuest } = this.options;
    try {
      if (!settings.journal) await this.pickRegion('journal');
      if (!settings.journal) return;

      onStatus('status.reading');
      const { paragraphs } = await recognize(await this.captureJournal(settings.journal));
      if (paragraphs.length === 0) {
        onStatus('status.noText');
        return;
      }
      const change = compareQuests(paragraphs, this.lastJournal);
      this.lastJournal = this.mergeText(this.lastJournal, change);
      this.remember(paragraphs.join('\n'));
      if (await onQuest(t('questTitle'), change.paragraphs, true)) onStatus('status.done');
    } catch (error) {
      onStatus('status.questError', {}, error);
    } finally {
      this.busy = false;
    }
  }

  async watchOffers() {
    const { settings, onStatus } = this.options;
    this.watching = true;

    while (this.watching) {
      await sleep(settings.autoInterval * 1000);
      if (!settings.autoQuest || this.busy) continue;
      try {
        await this.checkOffer();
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
    const { settings, overlay, t, onStatus, onQuest } = this.options;
    const region = settings.offer;
    if (!region || !this.watching) return;

    if (overlay.window.isVisible() && overlapsRegion(region, overlay.window.getBounds())) {
      onStatus('status.overlap');
      return;
    }

    const png = await captureRegion(region);
    const image = await getFingerprint(png);
    const isStill = isSameImage(this.previousImage, image);
    this.previousImage = image;
    if (!isStill || isSameImage(this.processedImage, image)) return;
    this.processedImage = image;

    const { paragraphs, confidence } = await recognize(png);
    const text = paragraphs.join('\n');
    if (!looksLikeQuest(text, confidence)) return;

    const change = compareQuests(paragraphs, this.lastOffer);
    if (change.kind === 'same') return;
    if (change.kind === 'different' && isSeen(text, this.seen)) return;

    this.lastOffer = this.mergeText(this.lastOffer, change);
    this.remember(text);
    onQuest(t('newQuestTitle'), change.paragraphs, false);
  }

  private async pickRegion(name: RegionName) {
    const { overlay, t, updateSettings } = this.options;
    const region = await overlay.hideDuring(() =>
      pickRegion(overlay.window.getBounds(), t('regionTip')),
    );
    if (!region) return;

    updateSettings({ [name]: region });
    // the selection window stays on screen for a moment after closing
    await sleep(400);
  }

  private captureJournal(region: NonNullable<Settings['journal']>) {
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
