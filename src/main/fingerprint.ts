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
const BRIGHTNESS_STEPS = 16;
const MIN_CONTRAST = 70;

// Small copy of a picture, good enough to notice that something has changed
export type Fingerprint = Uint8Array;

type BrightnessFunction = (red: number, green: number, blue: number) => number;
type PixelTest = (red: number, green: number, blue: number) => boolean;

const isBright: PixelTest = (...color) => Math.max(...color) >= BRIGHT_LEVEL;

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

type Pixels = Awaited<ReturnType<typeof getPixels>>;

// Divides the picture into cells and counts the matching pixels in each of them
function getShares({ data, width, height }: Pixels, test: PixelTest): Float32Array {
  const shares = new Float32Array(SIZE * SIZE);
  const cellArea = (width * height) / (SIZE * SIZE);

  for (let y = 0; y < height; y++) {
    const row = Math.floor((y * SIZE) / height) * SIZE;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 3;
      if (!test(data[i], data[i + 1], data[i + 2])) continue;
      shares[row + Math.floor((x * SIZE) / width)] += 1 / cellArea;
    }
  }
  return shares;
}

const toByte = (share: number) => Math.min(255, Math.round(share * 255));

// Counts only text on a dark window, so movement in the game around it does not matter
export async function getWindowFingerprint(png: Buffer): Promise<Fingerprint> {
  const pixels = await getPixels(png);
  const text = getShares(pixels, isBright);
  const dark = getShares(pixels, (...color) => Math.max(...color) < DARK_LEVEL);

  // Letters are thin, so there is always something dark between and around them
  const isLetter = (cell: number) =>
    dark[cell] >= MIN_GAP_SHARE && getDarkShare(cell, dark) >= MIN_DARK_SHARE;

  return Uint8Array.from(text, (share, cell) => (share > 0 && isLetter(cell) ? toByte(share) : 0));
}

const getBrightness: BrightnessFunction = (red, green, blue) =>
  0.3 * red + 0.59 * green + 0.11 * blue;

// Counts everything that stands out from the most common brightness, light or dark
export async function getPageFingerprint(png: Buffer): Promise<Fingerprint> {
  const pixels = await getPixels(png);
  const { data } = pixels;
  const histogram = new Uint32Array(BRIGHTNESS_STEPS);
  for (let i = 0; i < data.length; i += 3) {
    histogram[
      Math.floor((getBrightness(data[i], data[i + 1], data[i + 2]) * BRIGHTNESS_STEPS) / 256)
    ] += 1;
  }
  const step = histogram.indexOf(Math.max(...histogram));
  const background = ((step + 0.5) * 256) / BRIGHTNESS_STEPS;

  const text = getShares(
    pixels,
    (...color) => Math.abs(getBrightness(...color) - background) >= MIN_CONTRAST,
  );
  return Uint8Array.from(text, toByte);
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
