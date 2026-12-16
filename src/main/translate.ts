import fs from 'node:fs';
import path from 'node:path';
import { splitSentences } from './text';

type Model = (text: string) => Promise<string>;

export function createTranslator(dataDir: string, onStatus: (text: string) => void) {
  const cacheFile = path.join(dataDir, 'cache.json');
  let cache: Record<string, string> = {};
  try {
    cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  } catch {
    // кэша ещё нет
  }

  let model: Promise<Model> | null = null;
  const loadModel = (): Promise<Model> => {
    model ??= (async (): Promise<Model> => {
      onStatus('Загружаю модель перевода...');
      const { pipeline, env } = await import('@huggingface/transformers');
      env.cacheDir = path.join(dataDir, 'models');
      const run = await pipeline('translation', 'Xenova/opus-mt-en-ru', {
        dtype: 'q8',
        progress_callback: (p) => {
          if (p.status === 'progress' && p.file.endsWith('.onnx'))
            onStatus(`Скачиваю модель: ${path.basename(p.file)} ${Math.round(p.progress)}%`);
        },
      });
      onStatus('Переводчик готов');
      return async (text) => {
        const [first] = (await run(text)) as { translation_text: string }[];
        return first.translation_text;
      };
    })().catch((e: Error) => {
      model = null; // можно повторить
      throw new Error(`модель не загрузилась (${e.message})`);
    });
    return model;
  };

  const translate = async (text: string): Promise<string> => {
    if (Object.hasOwn(cache, text)) return cache[text];
    const run = await loadModel();
    const out: string[] = [];
    for (const s of splitSentences(text)) out.push(await run(s));
    cache[text] = out.join(' ');
    fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
    return cache[text];
  };
  return { translate, loadModel };
}
