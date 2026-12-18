import path from 'node:path';
import sharp from 'sharp';
import { createWorker, PSM, type Worker } from 'tesseract.js';
import { joinLines, mergeSplitSentences } from '../text';

const MIN_LINE_CONFIDENCE = 50;
const MAX_IMAGE_WIDTH = 4000;

export interface TextLine {
  text: string;
  confidence: number;
  paragraph: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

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

  const scaledWidth = Math.min(width * 3, MAX_IMAGE_WIDTH);

  const data = await sharp(png)
    .removeAlpha()
    .greyscale()
    .negate(isDark)
    .resize({ width: scaledWidth, kernel: 'cubic' })
    .normalise()
    .png()
    .toBuffer();
  return { data, scale: scaledWidth / width };
}

export async function readLines(png: Buffer): Promise<TextLine[]> {
  const worker = await getWorker();
  const image = await prepareImage(png);
  const { data } = await worker.recognize(image.data, {}, { blocks: true, text: false });

  return (data.blocks ?? [])
    .flatMap((block) => block.paragraphs)
    .flatMap(({ lines }, paragraph) =>
      lines.map(({ text, confidence, bbox }) => ({
        text: text.trim(),
        confidence,
        paragraph,
        left: bbox.x0 / image.scale,
        top: bbox.y0 / image.scale,
        right: bbox.x1 / image.scale,
        bottom: bbox.y1 / image.scale,
      })),
    )
    .filter((line) => line.confidence >= MIN_LINE_CONFIDENCE && /[a-z]{2}/i.test(line.text));
}

export function getConfidence(lines: TextLine[]): number {
  const length = lines.reduce((sum, line) => sum + line.text.length, 0);
  const weighted = lines.reduce((sum, line) => sum + line.confidence * line.text.length, 0);
  return length ? weighted / length : 0;
}

export async function recognize(png: Buffer): Promise<OcrResult> {
  const lines = await readLines(png);
  const paragraphs = new Map<number, string[]>();
  for (const { paragraph, text } of lines) {
    paragraphs.set(paragraph, [...(paragraphs.get(paragraph) ?? []), text]);
  }
  return {
    paragraphs: mergeSplitSentences([...paragraphs.values()].map(joinLines).filter(Boolean)),
    confidence: getConfidence(lines),
  };
}

export async function stopOcr() {
  const worker = await workerPromise;
  await worker?.terminate();
}
