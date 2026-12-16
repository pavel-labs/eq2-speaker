import path from 'node:path';
import type { TranslationKey, TranslationParams } from '../../i18n';
import type { Language, Settings } from '../../shared';
import { readJson, writeJson } from '../utils';
import { LocalModel } from './localModel';
import { OllamaClient } from './ollama';
import { parseGlossary, protectCreature, protectGlossary, simplify } from './terms';

type TranslatorSettings = Pick<
  Settings,
  'lang' | 'engine' | 'glossary' | 'ollamaModel' | 'ollamaGpu'
>;
type OnStatus = (key: TranslationKey, params?: TranslationParams, error?: unknown) => void;
type Translate = (text: string) => Promise<string>;

export class Translator {
  private cacheFile: string;
  private cache: Record<string, string>;

  constructor(
    dataDir: string,
    private settings: TranslatorSettings,
    private onStatus: OnStatus,
    private localModel = new LocalModel(path.join(dataDir, 'translation'), onStatus),
    private ollama = new OllamaClient(),
  ) {
    this.cacheFile = path.join(dataDir, 'translations.json');
    this.cache = readJson(this.cacheFile, {});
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
      return await this.translateWithGlossary(text, lang, (input) =>
        this.cached(`[${lang} ${model.name}] ${input}`, () =>
          this.ollama.translate(input, lang, model),
        ),
      );
    } catch (error) {
      const translation = await this.translateLocally(text, lang);
      this.onStatus('status.fallback', {}, error);
      return translation;
    }
  }

  async downloadModel() {
    const { name } = this.ollamaModel;
    this.onStatus('status.downloading', { name, n: 0 });
    await this.ollama.pull(name, (n) => this.onStatus('status.downloading', { name, n }));
    await this.prepare();
  }

  stop() {
    this.localModel.stop();
  }

  private get ollamaModel() {
    return { name: this.settings.ollamaModel, gpu: this.settings.ollamaGpu };
  }

  private translateLocally(text: string, lang: Language) {
    const translate: Translate = (input) =>
      this.cached(`[${lang}] ${input}`, () => this.localModel.translate(input, lang));

    return this.translateWithGlossary(text, lang, async (input) => {
      const simplified = simplify(input, lang);
      const creature = protectCreature(simplified, lang);
      const translation = creature?.restore(await translate(creature.text));
      return translation ?? translate(simplified);
    });
  }

  private async translateWithGlossary(text: string, lang: Language, translate: Translate) {
    const glossary = parseGlossary(this.settings.glossary[lang] ?? '');
    const names = protectGlossary(text, glossary);
    const translation = names.restore(await translate(names.text));
    return translation ?? translate(text);
  }

  private async cached(key: string, translate: () => Promise<string>) {
    if (!Object.hasOwn(this.cache, key)) {
      this.cache[key] = await translate();
      writeJson(this.cacheFile, this.cache);
    }
    return this.cache[key];
  }
}
