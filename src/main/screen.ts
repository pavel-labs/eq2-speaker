import { BrowserWindow, desktopCapturer, ipcMain, screen, type Display } from 'electron';
import path from 'node:path';
import { AppError } from '../i18n';
import type { Bounds, Region } from '../shared';

const findDisplay = (id: string): Display =>
  screen.getAllDisplays().find((d) => String(d.id) === id) ?? screen.getPrimaryDisplay();

async function grab(display: Display) {
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: {
      width: Math.round(display.size.width * display.scaleFactor),
      height: Math.round(display.size.height * display.scaleFactor),
    },
  });
  const source = sources.find((s) => s.display_id === String(display.id)) ?? sources[0];
  if (!source || source.thumbnail.isEmpty()) throw new AppError('errScreen');
  return source.thumbnail;
}

export async function captureRegion(r: Region): Promise<Buffer> {
  const img = await grab(findDisplay(r.displayId));
  const { width, height } = img.getSize();
  return img
    .crop({
      x: Math.round(r.x * width),
      y: Math.round(r.y * height),
      width: Math.max(1, Math.floor(r.w * width)),
      height: Math.max(1, Math.floor(r.h * height)),
    })
    .toPNG();
}

export function overlaps(r: Region, b: Bounds): boolean {
  const d = findDisplay(r.displayId).bounds;
  const x = d.x + r.x * d.width;
  const y = d.y + r.y * d.height;
  return b.x < x + r.w * d.width && b.x + b.width > x && b.y < y + r.h * d.height && b.y + b.height > y;
}

/** Shows a screenshot on which the user draws the area with the mouse */
export async function pickRegion(near: Bounds, tip: string): Promise<Region | null> {
  const display = screen.getDisplayMatching(near);
  const image = (await grab(display)).toDataURL();
  const win = new BrowserWindow({
    ...display.bounds,
    frame: false, resizable: false, movable: false, skipTaskbar: true, enableLargerThanScreen: true,
    backgroundColor: '#000000',
    webPreferences: { preload: path.join(import.meta.dirname, 'preload.cjs') },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  return new Promise((resolve) => {
    let result: Region | null = null;
    ipcMain.handle('region-init', () => ({ image, tip }));
    ipcMain.once('region-done', (_e, rect: Omit<Region, 'displayId'> | null) => {
      if (rect) result = { displayId: String(display.id), ...rect };
      win.close();
    });
    win.on('closed', () => {
      ipcMain.removeHandler('region-init');
      ipcMain.removeAllListeners('region-done');
      resolve(result);
    });
    void win.loadFile(path.join(import.meta.dirname, 'region.html'));
  });
}
