import fs from 'node:fs';
import type { Key, T, Vars } from '../i18n';
import type { RegionName, Settings } from '../shared';
import { fingerprint, recognize, sameImage } from './ocr';
import type { Overlay } from './overlay';
import { captureRegion, overlaps, pickRegion } from './screen';
import { readJson } from './settings';
import { isSeen, looksLikeQuest } from './text';

const MAX_SEEN = 500;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Deps {
  settings: Settings;
  update(patch: Partial<Settings>): void;
  overlay: Overlay;
  seenFile: string;
  t: T;
  status(key: Key, vars?: Vars, error?: unknown): void;
  /** Translates and shows the text; false if the translation failed */
  show(speaker: string, paragraphs: string[], urgent: boolean): Promise<boolean>;
}

/** Reads quests from the screen: the journal on request, the new quest window automatically */
export function createQuests({ settings, update, overlay, seenFile, t, status, show }: Deps) {
  let seen = readJson<string[]>(seenFile, []);
  let picking = false;
  let reading = false;
  let stopped = false;

  const saveSeen = () => fs.writeFileSync(seenFile, JSON.stringify(seen));
  const remember = (text: string) => {
    if (isSeen(text, seen)) return;
    seen = [...seen, text].slice(-MAX_SEEN);
    saveSeen();
  };

  async function selectRegion(name: RegionName): Promise<boolean> {
    if (picking) return false;
    picking = true;
    try {
      const region = await overlay.hiddenWhile(() => pickRegion(overlay.win.getBounds(), t('regionTip')));
      if (!region) return false;
      update({ [name]: region });
      await sleep(400); // let the selection window disappear before capturing
      return true;
    } catch (e) {
      status('stError', {}, e);
      return false;
    } finally {
      picking = false;
    }
  }

  async function readJournal(): Promise<void> {
    if (reading || picking) return;
    if (!settings.journal && !(await selectRegion('journal'))) return;
    const region = settings.journal;
    if (!region) return;
    reading = true;
    try {
      status('stReading');
      const capture = () => captureRegion(region);
      const png = await (overlaps(region, overlay.win.getBounds()) ? overlay.hiddenWhile(capture) : capture());
      const { paragraphs } = await recognize(png);
      if (!paragraphs.length) return status('stNoText');
      remember(paragraphs.join('\n'));
      if (await show(t('questTitle'), paragraphs, true)) status('stDone');
    } catch (e) {
      status('stQuestError', {}, e);
    } finally {
      reading = false;
    }
  }

  /** Waits until the new quest area changes and settles, then reads it once */
  async function watchOffers(): Promise<void> {
    let previous: Buffer | null = null;
    let done: Buffer | null = null;
    while (!stopped) {
      await sleep(settings.autoInterval * 1000);
      const region = settings.offer;
      if (stopped || !settings.autoQuest || !region || picking || reading) continue;
      if (overlay.win.isVisible() && overlaps(region, overlay.win.getBounds())) {
        status('stOverlap');
        continue;
      }
      try {
        const png = await captureRegion(region);
        const now = await fingerprint(png);
        const still = sameImage(previous, now);
        previous = now;
        if (!still || sameImage(done, now)) continue;
        done = now;
        const { paragraphs, confidence } = await recognize(png);
        const text = paragraphs.join('\n');
        if (!looksLikeQuest(text, confidence) || isSeen(text, seen)) continue;
        remember(text);
        void show(t('newQuestTitle'), paragraphs, false);
      } catch (e) {
        status('stAutoError', {}, e);
      }
    }
  }
  void watchOffers();

  return {
    selectRegion,
    readJournal,
    forget() {
      seen = [];
      saveSeen();
      status('stForgotten');
    },
    stop() {
      stopped = true;
    },
  };
}
