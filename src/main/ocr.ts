import path from 'node:path';
import sharp from 'sharp';
import { createWorker, PSM, type Worker } from 'tesseract.js';
import { joinLines } from './text';

export interface OcrResult { paragraphs: string[]; confidence: number }

let worker: Promise<Worker> | null = null;

function getWorker(): Promise<Worker> {
  worker ??= createWorker('eng', 1, {
    langPath: path.join(import.meta.dirname, 'tessdata'),
    cacheMethod: 'none',
  })
    .then(async (w) => {
      await w.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
      return w;
    })
    .catch((e) => {
      worker = null;
      throw e;
    });
  return worker;
}

/** Enlarged dark text on a light background: Tesseract makes fewer mistakes this way */
async function prepare(png: Buffer): Promise<Buffer> {
  const { width = 0 } = await sharp(png).metadata();
  const { channels } = await sharp(png).greyscale().stats();
  const img = sharp(png).removeAlpha().greyscale();
  if (channels[0].mean < 128) img.negate();
  return img.resize({ width: Math.min(width * 3, 4000), kernel: 'cubic' }).normalise().png().toBuffer();
}

export async function recognize(png: Buffer): Promise<OcrResult> {
  const w = await getWorker();
  const { data } = await w.recognize(await prepare(png), {}, { blocks: true, text: false });
  const paragraphs: string[] = [];
  let sum = 0;
  let count = 0;
  for (const block of data.blocks ?? [])
    for (const p of block.paragraphs) {
      const good = p.lines.filter((l) => l.confidence >= 50 && /[a-z]{2}/i.test(l.text));
      for (const l of good) {
        sum += l.confidence * l.text.length;
        count += l.text.length;
      }
      const text = joinLines(good.map((l) => l.text));
      if (text) paragraphs.push(text);
    }
  return { paragraphs, confidence: count ? sum / count : 0 };
}

/** A tiny image fingerprint, used to skip OCR when nothing has changed */
export async function fingerprint(png: Buffer): Promise<Buffer> {
  return sharp(png).removeAlpha().greyscale().resize(64, 64, { fit: 'fill' }).raw().toBuffer();
}

export function sameImage(a: Buffer | null, b: Buffer): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff += Math.abs(a[i] - b[i]);
  return diff / a.length < 1.5;
}

export async function stopOcr(): Promise<void> {
  await (await worker)?.terminate();
}
