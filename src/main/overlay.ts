import { BrowserWindow, screen } from 'electron';
import path from 'node:path';
import type { Bounds, Settings } from '../shared';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The saved window position, if it is still visible on some display */
function visibleBounds(b: Bounds | null): Partial<Bounds> {
  const fits = b && screen.getAllDisplays().some(({ workArea: a }) =>
    b.x < a.x + a.width - 50 && b.x + b.width > a.x + 50 && b.y >= a.y && b.y < a.y + a.height - 50);
  return fits ? b : { width: 560, height: 440 };
}

/** The translation window shown on top of the game */
export function createOverlay(settings: Settings, onClose: (bounds: Bounds) => void) {
  let locked = false;
  const win = new BrowserWindow({
    ...visibleBounds(settings.bounds),
    minWidth: 440, minHeight: 220,
    frame: false, alwaysOnTop: true, fullscreenable: false, maximizable: false,
    backgroundColor: '#14171c',
    title: 'EQ2 Speaker',
    webPreferences: {
      preload: path.join(import.meta.dirname, 'preload.cjs'),
      autoplayPolicy: 'no-user-gesture-required',
      backgroundThrottling: false,
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setOpacity(settings.opacity);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.on('close', () => onClose(win.getNormalBounds()));
  void win.loadFile(path.join(import.meta.dirname, 'index.html'));

  const send = (channel: string, data?: unknown) => {
    if (!win.isDestroyed()) win.webContents.send(channel, data);
  };
  return {
    win,
    send,
    toggleLock() {
      locked = !locked;
      win.setIgnoreMouseEvents(locked); // clicks pass through to the game
      send('locked', locked);
    },
    toggleVisible() {
      if (win.isVisible()) win.hide();
      else win.showInactive();
    },
    /** Hides the window while the screen is being captured */
    async hiddenWhile<T>(fn: () => Promise<T>): Promise<T> {
      win.setOpacity(0);
      await sleep(150);
      try {
        return await fn();
      } finally {
        win.setOpacity(settings.opacity);
      }
    },
  };
}
export type Overlay = ReturnType<typeof createOverlay>;
