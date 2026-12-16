import type { TranslationKey } from '../i18n';
import type { Region } from '../shared';
import type { Fingerprint } from './fingerprint';
import type { Overlay } from './overlay';
import { captureRegion, overlapsRegion } from './screen';
import { sleep } from './utils';

const STILL_TIME_MS = 400;

interface WatchedAreaOptions {
  overlay: Overlay;
  getFingerprint: (png: Buffer) => Promise<Fingerprint>;
  isSame: (a: Fingerprint, b: Fingerprint) => boolean;
  onStatus: (key: TranslationKey) => void;
}

// Returns a picture of the area only when it has changed and stopped moving
export class WatchedArea {
  private processed: Fingerprint | null = null;

  constructor(private options: WatchedAreaOptions) {}

  async getNewPicture(region: Region) {
    const { overlay, getFingerprint, isSame, onStatus } = this.options;

    if (overlay.window.isVisible() && overlapsRegion(region, overlay.window.getBounds())) {
      onStatus('status.overlap');
      return null;
    }

    const png = await captureRegion(region);
    const fingerprint = await getFingerprint(png);
    if (this.processed && isSame(this.processed, fingerprint)) return null;

    await sleep(STILL_TIME_MS);
    const nextFingerprint = await getFingerprint(await captureRegion(region));
    if (!isSame(fingerprint, nextFingerprint)) return null;

    this.processed = fingerprint;
    return { png, fingerprint };
  }
}
