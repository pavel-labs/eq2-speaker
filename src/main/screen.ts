import { BrowserWindow, desktopCapturer, ipcMain, screen, type Display } from 'electron';
import path from 'node:path';
import { AppError } from '../i18n';
import type { Rect, Region } from '../shared';

function findDisplay(id: string): Display {
  const display = screen.getAllDisplays().find((item) => String(item.id) === id);
  return display ?? screen.getPrimaryDisplay();
}

async function captureDisplay({ id, size, scaleFactor }: Display) {
  const sources = await desktopCapturer.getSources({
    types: ['screen'],
    thumbnailSize: {
      width: Math.round(size.width * scaleFactor),
      height: Math.round(size.height * scaleFactor),
    },
  });
  const source = sources.find((item) => item.display_id === String(id)) ?? sources[0];
  if (!source || source.thumbnail.isEmpty()) throw new AppError('error.screen');
  return source.thumbnail;
}

export async function captureRegion(region: Region): Promise<Buffer> {
  const image = await captureDisplay(findDisplay(region.displayId));
  const { width, height } = image.getSize();
  const cropped = image.crop({
    x: Math.round(region.x * width),
    y: Math.round(region.y * height),
    width: Math.max(1, Math.floor(region.w * width)),
    height: Math.max(1, Math.floor(region.h * height)),
  });
  return cropped.toPNG();
}

export function overlapsRegion(region: Region, rect: Rect): boolean {
  const { bounds } = findDisplay(region.displayId);
  const left = bounds.x + region.x * bounds.width;
  const top = bounds.y + region.y * bounds.height;
  const right = left + region.w * bounds.width;
  const bottom = top + region.h * bounds.height;

  return (
    rect.x < right && rect.x + rect.width > left && rect.y < bottom && rect.y + rect.height > top
  );
}

export async function pickRegion(near: Rect, tip: string): Promise<Region | null> {
  const display = screen.getDisplayMatching(near);
  const screenshot = await captureDisplay(display);

  const window = new BrowserWindow({
    ...display.bounds,
    frame: false,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    enableLargerThanScreen: true,
    backgroundColor: '#000000',
    webPreferences: { preload: path.join(import.meta.dirname, 'preload.cjs') },
  });
  window.setAlwaysOnTop(true, 'screen-saver');

  return new Promise((resolve) => {
    let region: Region | null = null;

    ipcMain.handle('region-init', () => ({ image: screenshot.toDataURL(), tip }));
    ipcMain.once('region-done', (_event, selected: Omit<Region, 'displayId'> | null) => {
      if (selected) region = { displayId: String(display.id), ...selected };
      window.close();
    });
    window.on('closed', () => {
      ipcMain.removeHandler('region-init');
      ipcMain.removeAllListeners('region-done');
      resolve(region);
    });
    window.loadFile(path.join(import.meta.dirname, 'region.html'));
  });
}
