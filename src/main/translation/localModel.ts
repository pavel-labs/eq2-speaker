import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { AppError, type TranslationKey, type TranslationParams } from '../../i18n';
import { LANGUAGES, type Language } from '../../shared';
import { installArchive, isInstalled } from '../downloads';
import { TRANSLATION_MODELS } from './models';
import type { TranslationRequest, TranslationResponse } from './worker';

type OnStatus = (key: TranslationKey, params?: TranslationParams) => void;

interface PendingRequest {
  resolve: (translation: string) => void;
  reject: (error: Error) => void;
}

export class LocalModel {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<number, PendingRequest>();
  private installs = new Map<Language, Promise<void>>();

  constructor(
    private modelsFolder: string,
    private onStatus: OnStatus,
  ) {}

  async load(lang: Language) {
    await this.translate('', lang);
    this.onStatus('status.ready');
  }

  async translate(text: string, lang: Language): Promise<string> {
    await this.install(lang);
    const translation = await this.request(text, this.getFolder(lang));
    // Short phrases sometimes come back with a leading dash, as in a dialogue
    return text.startsWith('-') ? translation : translation.replace(/^- /, '');
  }

  stop() {
    this.worker?.terminate();
  }

  private getFolder(lang: Language) {
    return path.join(this.modelsFolder, `en-${lang}`);
  }

  private install(lang: Language): Promise<void> {
    const folder = this.getFolder(lang);
    if (isInstalled(folder)) return Promise.resolve();

    let install = this.installs.get(lang);
    if (!install) {
      const { name } = LANGUAGES[lang];
      install = installArchive(TRANSLATION_MODELS[lang], folder, (n) =>
        this.onStatus('status.downloading', { name, n }),
      ).finally(() => this.installs.delete(lang));
      this.installs.set(lang, install);
    }
    return install;
  }

  private request(text: string, modelFolder: string): Promise<string> {
    const worker = this.getWorker();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      worker.postMessage({ id, modelFolder, text } satisfies TranslationRequest);
    });
  }

  private getWorker(): Worker {
    if (this.worker) return this.worker;

    const worker = new Worker(path.join(import.meta.dirname, 'translationWorker.mjs'));
    worker.on('message', (response: TranslationResponse) => {
      const request = this.pending.get(response.id);
      this.pending.delete(response.id);
      if ('error' in response) {
        request?.reject(new AppError('error.model', { error: response.error }));
      } else {
        request?.resolve(response.translation);
      }
    });
    worker.on('error', (error: Error) => this.failPending(error.message));
    worker.on('exit', (code) => {
      this.worker = null;
      this.failPending(`exit code ${code}`);
    });
    this.worker = worker;
    return worker;
  }

  private failPending(reason: string) {
    for (const { reject } of this.pending.values()) {
      reject(new AppError('error.model', { error: reason }));
    }
    this.pending.clear();
  }
}
