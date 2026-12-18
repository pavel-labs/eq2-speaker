import type { TranslationKey } from '../i18n';
import type { MessageSource, Region, RegionName, Settings } from '../shared';
import { compareQuests, mergeQuest } from '../text';
import { createGameReaders } from './games';
import type { GameOptions } from './games/game';
import { recognize } from './ocr';
import { captureRegion, overlapsRegion, pickRegion } from './screen';
import { sleep } from './utils';

const REGION_TIPS: Record<RegionName, TranslationKey> = {
  'eq2.journal': 'regionTip.quest',
  'eq2.offer': 'regionTip.quest',
  'ddo.journal': 'regionTip.quest',
  'ddo.dialog': 'regionTip.dialog',
  'ddo.chat': 'regionTip.chat',
  'other.journal': 'regionTip.quest',
  'other.dialog': 'regionTip.text',
  'other.name': 'regionTip.name',
};

interface ScreenReaderOptions extends GameOptions {
  updateSettings: (patch: Partial<Settings>) => void;
}

export class ScreenReader {
  private games;
  private busy = false;
  private watching = false;
  private lastJournal = '';

  constructor(private options: ScreenReaderOptions) {
    this.games = createGameReaders(options);
  }

  startGame() {
    for (const game of Object.values(this.games)) game.stop();
    this.games[this.options.settings.game].start();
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

    const { settings, seenQuests, t, onStatus, onMessage } = this.options;
    const { game } = settings;
    const regionName: RegionName = `${game}.journal`;
    try {
      if (!settings.regions[regionName]) await this.pickRegion(regionName);
      const region = settings.regions[regionName];
      if (!region) return;

      onStatus('status.reading');
      const result = await recognize(await this.captureJournal(region));
      const paragraphs = this.games[game].cleanJournal(result.paragraphs);
      if (paragraphs.length === 0) {
        onStatus('status.noText');
        return;
      }
      const change = compareQuests(paragraphs, this.lastJournal);
      this.lastJournal = mergeQuest(this.lastJournal, change);
      seenQuests.add(paragraphs.join('\n'));

      const source: MessageSource = {
        kind: 'quest',
        speaker: t('questTitle'),
        priority: 'requested',
      };
      if (await onMessage(source, change.paragraphs)) onStatus('status.done');
    } catch (error) {
      onStatus('status.questError', {}, error);
    } finally {
      this.busy = false;
    }
  }

  async watch() {
    const { settings, onStatus } = this.options;
    this.watching = true;

    while (this.watching) {
      await sleep(settings.autoInterval * 1000);
      if (!this.watching || !settings.autoQuest || this.busy) continue;
      try {
        await this.games[settings.game].checkScreen();
      } catch (error) {
        onStatus('status.autoError', {}, error);
      }
    }
  }

  stop() {
    this.watching = false;
    for (const game of Object.values(this.games)) game.stop();
  }

  forgetQuests() {
    this.options.seenQuests.clear();
    this.options.onStatus('status.forgotten');
  }

  private async pickRegion(name: RegionName) {
    const { settings, overlay, t, updateSettings } = this.options;
    const region = await overlay.hideDuring(() =>
      pickRegion(overlay.window.getBounds(), t(REGION_TIPS[name])),
    );
    if (!region) return;

    updateSettings({ regions: { ...settings.regions, [name]: region } });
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
}
