import type { TranslationPipeline } from '@huggingface/transformers';
import path from 'node:path';
import { AppError, type TranslationKey, type TranslationParams } from '../i18n';
import type { Language } from '../shared';
import { splitSentences } from './text';

const RUSSIAN_MODEL = 'Xenova/opus-mt-en-ru';
const MULTILINGUAL_MODEL = 'Xenova/m2m100_418M';

type OnStatus = (key: TranslationKey, params?: TranslationParams) => void;

export class LocalModel {
  private name: string | null = null;
  private pipeline: TranslationPipeline | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private cacheDir: string,
    private onStatus: OnStatus,
  ) {}

  load(lang: Language) {
    return this.enqueue(() => this.getPipeline(lang));
  }

  translate(text: string, lang: Language): Promise<string> {
    return this.enqueue(async () => {
      const pipeline = await this.getPipeline(lang);
      const options = lang === 'ru' ? {} : { src_lang: 'en', tgt_lang: lang };

      const translated: string[] = [];
      for (const sentence of splitSentences(text)) {
        const [result] = (await pipeline(
          sentence,
          options as Parameters<TranslationPipeline>[1],
        )) as { translation_text: string }[];
        translated.push(result.translation_text);
      }
      return translated.join(' ');
    });
  }

  // Switching languages disposes the old model, which must not happen in the middle of a translation
  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => {});
    return result;
  }

  private async getPipeline(lang: Language): Promise<TranslationPipeline> {
    const name = lang === 'ru' ? RUSSIAN_MODEL : MULTILINGUAL_MODEL;
    if (this.pipeline && this.name === name) return this.pipeline;

    this.onStatus('status.loading');
    try {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.cacheDir = this.cacheDir;

      await this.pipeline?.dispose();
      this.pipeline = null;
      const loaded = await pipeline('translation', name, {
        dtype: 'q8',
        progress_callback: (event) => {
          if (event.status === 'progress' && event.file.endsWith('.onnx')) {
            this.onStatus('status.downloading', {
              file: path.basename(event.file),
              n: Math.round(event.progress),
            });
          }
        },
      });
      this.pipeline = loaded;
      this.name = name;
    } catch (error) {
      throw new AppError('error.model', { error: (error as Error).message });
    }
    this.onStatus('status.ready');
    return this.pipeline;
  }
}
