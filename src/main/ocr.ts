import path from 'node:path';
import sharp from 'sharp';
import { createWorker, PSM, type Worker } from 'tesseract.js';
import { joinLines } from '../text';

const MIN_LINE_CONFIDENCE = 50;
const MAX_IMAGE_WIDTH = 4000;
const FINGERPRINT_SIZE = 64;

interface OcrResult {
  paragraphs: string[];
  confidence: number;
}

let workerPromise: Promise<Worker> | null = null;

async function startWorker() {
  const worker = await createWorker('eng', 1, {
    langPath: path.join(import.meta.dirname, 'tessdata'),
    cacheMethod: 'none',
  });
  await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
  return worker;
}

function getWorker() {
  workerPromise ??= startWorker().catch((error) => {
    workerPromise = null;
    throw error;
  });
  return workerPromise;
}

// Tesseract works best with large dark text on a light background
async function prepareImage(png: Buffer) {
  const { width = 0 } = await sharp(png).metadata();
  const { channels } = await sharp(png).greyscale().stats();
  const isDark = channels[0].mean < 128;

  return sharp(png)
    .removeAlpha()
    .greyscale()
    .negate(isDark)
    .resize({ width: Math.min(width * 3, MAX_IMAGE_WIDTH), kernel: 'cubic' })
    .normalise()
    .png()
    .toBuffer();
}

export async function recognize(png: Buffer): Promise<OcrResult> {
  const worker = await getWorker();
  const image = await prepareImage(png);
  const { data } = await worker.recognize(image, {}, { blocks: true, text: false });

  const paragraphs = (data.blocks ?? [])
    .flatMap((block) => block.paragraphs)
    .map(({ lines }) =>
      lines.filter((line) => line.confidence >= MIN_LINE_CONFIDENCE && /[a-z]{2}/i.test(line.text)),
    );

  const lines = paragraphs.flat();
  const length = lines.reduce((sum, line) => sum + line.text.length, 0);
  const weighted = lines.reduce((sum, line) => sum + line.confidence * line.text.length, 0);

  return {
    paragraphs: paragraphs
      .map((paragraph) => joinLines(paragraph.map((line) => line.text)))
      .filter(Boolean),
    confidence: length ? weighted / length : 0,
  };
}

export async function getFingerprint(png: Buffer): Promise<Buffer> {
  return sharp(png)
    .removeAlpha()
    .greyscale()
    .resize(FINGERPRINT_SIZE, FINGERPRINT_SIZE, { fit: 'fill' })
    .raw()
    .toBuffer();
}

export function isSameImage(a: Buffer | null, b: Buffer): boolean {
  if (!a || a.length !== b.length) return false;

  let difference = 0;
  for (let i = 0; i < a.length; i++) {
    difference += Math.abs(a[i] - b[i]);
  }
  return difference / a.length < 1.5;
}

export async function stopOcr() {
  const worker = await workerPromise;
  await worker?.terminate();
}
