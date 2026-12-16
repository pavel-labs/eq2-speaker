import path from 'node:path';
import type { TranslationKey, TranslationParams } from '../i18n';
import type { Language, Settings } from '../shared';
import { LocalModel } from './localModel';
import { OllamaClient } from './ollama';
import { readJson, writeJson } from './utils';

type TranslatorSettings = Pick<Settings, 'lang' | 'engine' | 'ollamaModel' | 'ollamaGpu'>;
type OnStatus = (key: TranslationKey, params?: TranslationParams, error?: unknown) => void;

export class Translator {
  private cacheFile: string;
  private cache: Record<string, string>;
  private localModel: LocalModel;

  constructor(
    dataDir: string,
    private settings: TranslatorSettings,
    private onStatus: OnStatus,
    private ollama = new OllamaClient(),
  ) {
    this.cacheFile = path.join(dataDir, 'cache.json');
    this.cache = readJson(this.cacheFile, {});
    this.localModel = new LocalModel(path.join(dataDir, 'models'), onStatus);
  }

  async prepare() {
    const { lang, engine } = this.settings;
    if (engine === 'local') {
      await this.localModel.load(lang);
      return;
    }
    this.onStatus('status.loadingOllama');
    await this.ollama.warmUp(this.ollamaModel);
    this.onStatus('status.readyOllama');
  }

  async translate(text: string): Promise<string> {
    const { lang, engine } = this.settings;
    if (engine === 'local') return this.translateLocally(text, lang);

    const model = this.ollamaModel;
    try {
      return await this.cached(`[${lang} ${model.name}] ${text}`, () =>
        this.ollama.translate(text, lang, model),
      );
    } catch (error) {
      const translation = await this.translateLocally(text, lang);
      this.onStatus('status.fallback', {}, error);
      return translation;
    }
  }

  async downloadModel() {
    const { name } = this.ollamaModel;
    this.onStatus('status.downloading', { file: name, n: 0 });
    await this.ollama.pull(name, (n) => this.onStatus('status.downloading', { file: name, n }));
    await this.prepare();
  }

  private get ollamaModel() {
    return { name: this.settings.ollamaModel, gpu: this.settings.ollamaGpu };
  }

  private translateLocally(text: string, lang: Language) {
    // Keys without a language prefix come from 0.3, which only supported Russian
    const key = lang === 'ru' ? text : `[${lang}] ${text}`;
    return this.cached(key, () => this.localModel.translate(text, lang));
  }

  private async cached(key: string, translate: () => Promise<string>) {
    if (!Object.hasOwn(this.cache, key)) {
      this.cache[key] = await translate();
      writeJson(this.cacheFile, this.cache);
    }
    return this.cache[key];
  }
}
