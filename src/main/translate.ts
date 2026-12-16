import type { TranslationPipeline } from '@huggingface/transformers';
import fs from 'node:fs';
import path from 'node:path';
import { AppError, type Key, type Vars } from '../i18n';
import type { Lang, Settings } from '../shared';
import { createOllama } from './ollama';
import { splitSentences } from './text';

export type TranslatorConfig = Pick<Settings, 'lang' | 'engine' | 'ollamaModel' | 'ollamaGpu'>;

const MULTILINGUAL = 'Xenova/m2m100_418M';
/** Russian has its own small model, all other languages share one */
const modelFor = (lang: Lang) => (lang === 'ru' ? 'Xenova/opus-mt-en-ru' : MULTILINGUAL);

export function createTranslator(
  dataDir: string,
  onStatus: (key: Key, vars?: Vars, error?: unknown) => void,
  config: () => TranslatorConfig,
  ollama = createOllama(),
) {
  const cacheFile = path.join(dataDir, 'cache.json');
  let cache: Record<string, string> = {};
  try {
    cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  } catch {
    // no cache yet
  }
  const remember = (key: string, translation: string): string => {
    cache[key] = translation;
    fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
    return translation;
  };

  // Loading, switching and running models is serialized: a model must not be disposed while it is translating
  let chain: Promise<unknown> = Promise.resolve();
  const inOrder = <R>(fn: () => Promise<R>): Promise<R> => {
    const result = chain.then(fn);
    chain = result.catch(() => {});
    return result;
  };

  let loaded: { id: string; run: TranslationPipeline } | null = null;
  const loadModel = async (lang: Lang): Promise<TranslationPipeline> => {
    const id = modelFor(lang);
    if (loaded?.id === id) return loaded.run;
    onStatus('stLoading');
    try {
      const { pipeline, env } = await import('@huggingface/transformers');
      env.cacheDir = path.join(dataDir, 'models');
      await loaded?.run.dispose();
      loaded = null;
      const run = await pipeline('translation', id, {
        dtype: 'q8',
        progress_callback: (p) => {
          if (p.status === 'progress' && p.file.endsWith('.onnx'))
            onStatus('stDownloading', { file: path.basename(p.file), n: Math.round(p.progress) });
        },
      });
      loaded = { id, run };
      onStatus('stReady');
      return run;
    } catch (e) {
      throw new AppError('errModel', { error: (e as Error).message });
    }
  };

  const translateLocal = async (text: string, lang: Lang): Promise<string> => {
    const key = lang === 'ru' ? text : `[${lang}] ${text}`; // Russian keys stay untagged for compatibility with earlier versions
    if (Object.hasOwn(cache, key)) return cache[key];
    return inOrder(async () => {
      const run = await loadModel(lang);
      const options = modelFor(lang) === MULTILINGUAL ? { src_lang: 'en', tgt_lang: lang } : {};
      const out: string[] = [];
      for (const s of splitSentences(text)) {
        const [first] = (await run(s, options as Parameters<TranslationPipeline>[1])) as { translation_text: string }[];
        out.push(first.translation_text);
      }
      return remember(key, out.join(' '));
    });
  };

  const translate = async (text: string): Promise<string> => {
    const { lang, engine, ollamaModel, ollamaGpu } = config();
    if (engine === 'local') return translateLocal(text, lang);
    const key = `[${lang} ${ollamaModel}] ${text}`;
    if (Object.hasOwn(cache, key)) return cache[key];
    try {
      return remember(key, await ollama.translate(text, lang, { model: ollamaModel, gpu: ollamaGpu }));
    } catch (e) {
      const translation = await translateLocal(text, lang);
      onStatus('stFallback', {}, e);
      return translation;
    }
  };

  /** Prepares the selected translator ahead of time so the first line does not have to wait */
  const prepare = async (): Promise<void> => {
    const { lang, engine, ollamaModel, ollamaGpu } = config();
    if (engine === 'local') return void (await inOrder(() => loadModel(lang)));
    onStatus('stLoadingOllama');
    await ollama.warmUp({ model: ollamaModel, gpu: ollamaGpu });
    onStatus('stReadyOllama');
  };

  const pull = async (): Promise<void> => {
    const { ollamaModel } = config();
    onStatus('stDownloading', { file: ollamaModel, n: 0 });
    await ollama.pull(ollamaModel, (n) => onStatus('stDownloading', { file: ollamaModel, n }));
    await prepare();
  };
  return { translate, prepare, pull };
}
