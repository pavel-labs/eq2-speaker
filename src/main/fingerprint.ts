import sharp from 'sharp';
import type { TextLine } from './ocr';

const SIZE = 64;
const BRIGHT_LEVEL = 150;
const DARK_LEVEL = 45;
const DARK_RADIUS = 2;
const MIN_DARK_SHARE = 0.68;
const MIN_GAP_SHARE = 0.25;
const MIN_TEXT = 20;
const MIN_CELL_CHANGE = 25;
const MIN_CHANGED_CELLS = 12;
const MIN_CHANGED_SHARE = 0.1;
const GOLD_DIFFERENCE = 25;

// Small copy of a picture, good enough to notice that something has changed
export type Fingerprint = Uint8Array;

function isBright(red: number, green: number, blue: number) {
  return Math.max(red, green, blue) >= BRIGHT_LEVEL;
}

async function getPixels(png: Buffer) {
  const { data, info } = await sharp(png)
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

export async function getFingerprint(png: Buffer): Promise<Fingerprint> {
  return sharp(png).removeAlpha().greyscale().resize(SIZE, SIZE, { fit: 'fill' }).raw().toBuffer();
}

export function isSameImage(a: Fingerprint, b: Fingerprint): boolean {
  const difference = a.reduce((sum, value, index) => sum + Math.abs(value - b[index]), 0);
  return difference / a.length < 1.5;
}

// Share of dark pixels around a cell, everything outside the picture counts as light
function getDarkShare(cell: number, dark: Float32Array) {
  const column = cell % SIZE;
  const row = Math.floor(cell / SIZE);
  let sum = 0;
  let count = 0;
  for (let y = row - DARK_RADIUS; y <= row + DARK_RADIUS; y++) {
    for (let x = column - DARK_RADIUS; x <= column + DARK_RADIUS; x++) {
      const isInside = x >= 0 && x < SIZE && y >= 0 && y < SIZE;
      if (isInside) sum += dark[y * SIZE + x];
      count += 1;
    }
  }
  return sum / count;
}

// Counts only text on a dark window, so movement in the game around it does not matter
export async function getTextFingerprint(png: Buffer): Promise<Fingerprint> {
  const { data, width, height } = await getPixels(png);
  const text = new Float32Array(SIZE * SIZE);
  const dark = new Float32Array(SIZE * SIZE);
  const cellArea = (width * height) / (SIZE * SIZE);

  for (let y = 0; y < height; y++) {
    const row = Math.floor((y * SIZE) / height) * SIZE;
    for (let x = 0; x < width; x++) {
      const cell = row + Math.floor((x * SIZE) / width);
      const i = (y * width + x) * 3;
      const [red, green, blue] = [data[i], data[i + 1], data[i + 2]];
      if (isBright(red, green, blue)) text[cell] += 1 / cellArea;
      if (Math.max(red, green, blue) < DARK_LEVEL) dark[cell] += 1 / cellArea;
    }
  }

  // Letters are thin, so there is always something dark between and around them
  const isLetter = (cell: number) =>
    dark[cell] >= MIN_GAP_SHARE && getDarkShare(cell, dark) >= MIN_DARK_SHARE;

  return Uint8Array.from(text, (share, cell) =>
    share > 0 && isLetter(cell) ? Math.min(255, Math.round(share * 255)) : 0,
  );
}

const countText = (fingerprint: Fingerprint) => fingerprint.filter((value) => value > 0).length;

export function hasText(fingerprint: Fingerprint): boolean {
  return countText(fingerprint) >= MIN_TEXT;
}

export function isSameText(a: Fingerprint, b: Fingerprint): boolean {
  const changed = a.filter((value, cell) => Math.abs(value - b[cell]) > MIN_CELL_CHANGE).length;
  const allowed = Math.max(countText(a), countText(b)) * MIN_CHANGED_SHARE;
  return changed <= Math.max(MIN_CHANGED_CELLS, allowed);
}

export async function findGoldLines(png: Buffer, lines: TextLine[]): Promise<Set<TextLine>> {
  const { data, width } = await getPixels(png);

  return new Set(
    lines.filter((line) => {
      let count = 0;
      let difference = 0;
      for (let y = Math.floor(line.top); y < line.bottom; y++) {
        for (let x = Math.floor(line.left); x < line.right; x++) {
          const i = (y * width + x) * 3;
          if (!isBright(data[i], data[i + 1], data[i + 2])) continue;
          count += 1;
          difference += data[i] - data[i + 2];
        }
      }
      return count > 0 && difference / count >= GOLD_DIFFERENCE;
    }),
  );
}
