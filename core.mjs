// Разбор лога, слежение за файлом и перевод. Игру не трогаем, только читаем лог.
import fs from 'node:fs';
import path from 'node:path';
import { StringDecoder } from 'node:string_decoder';

// (1700000000)[Mon Jan 01 12:00:00 2024] \aNPC 123 Guard:Guard\/a says to you, "Hello."
export function parseLine(line, { nearby = false } = {}) {
  const body = line.replace(/^\(\d+\)\[[^\]]*\]\s*/, '').trim();
  if (/^\\aPC\b/.test(body)) return null; // другие игроки
  const isNpc = /^\\aNPC\b/.test(body);
  const clean = body
    .replace(/\\a[A-Z]+ [^:]*:([^\\]*)\\\/a/g, '$1')
    .replace(/\\#[0-9A-Fa-f]{6}/g, '');
  const m = clean.match(/^(.+?) says( to you)?(?: in [^,"]+)?,\s*"(.+)"$/);
  if (!m) return null;
  if (!m[2] && !(nearby && isNpc)) return null;
  return { speaker: m[1].trim(), text: m[3].trim() };
}

export function splitSentences(text) {
  return text.match(/[^.!?]+(?:[.!?]+["']?|$)/g)?.map((s) => s.trim()).filter(Boolean) ?? [text];
}

// Самый свежий eq2log_*.txt в папке игры или null
export function findLog(folder) {
  const logsDir = path.join(folder, 'logs');
  const root = fs.existsSync(logsDir) ? logsDir : folder;
  let best = null;
  for (const f of fs.readdirSync(root, { recursive: true })) {
    if (!/^eq2log_.*\.txt$/i.test(path.basename(f))) continue;
    const file = path.join(root, f);
    const { mtimeMs } = fs.statSync(file);
    if (!best || mtimeMs > best.mtimeMs) best = { file, mtimeMs };
  }
  return best?.file ?? null;
}

// Читает новые строки; сам переключается на лог другого персонажа
export function watchFolder(folder, { onLine, onFile, onError, readMs = 300, scanMs = 3000 }) {
  let file;
  let pos = 0;
  let rest = '';
  let decoder = new StringDecoder('utf8');
  const reset = (start) => {
    pos = start;
    rest = '';
    decoder = new StringDecoder('utf8');
  };
  const scan = () => {
    try {
      const found = findLog(folder);
      if (found === file) return;
      file = found;
      reset(file ? fs.statSync(file).size : 0);
      onFile(file);
    } catch (e) {
      onError(e);
    }
  };
  const read = () => {
    if (!file) return;
    try {
      const { size } = fs.statSync(file);
      if (size < pos) reset(0);
      if (size === pos) return;
      const buf = Buffer.alloc(size - pos);
      const fd = fs.openSync(file, 'r');
      let n;
      try {
        n = fs.readSync(fd, buf, 0, buf.length, pos);
      } finally {
        fs.closeSync(fd);
      }
      pos += n;
      const lines = (rest + decoder.write(buf.subarray(0, n))).split(/\r?\n/);
      rest = lines.pop();
      lines.forEach(onLine);
    } catch (e) {
      onError(e);
    }
  };
  scan();
  const timers = [setInterval(read, readMs), setInterval(scan, scanMs)];
  return () => timers.forEach(clearInterval);
}

export function createTranslator({ dataDir, onStatus }) {
  const cacheFile = path.join(dataDir, 'cache.json');
  let cache = {};
  try {
    cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  } catch {
    // кэша ещё нет
  }

  let modelPromise = null;
  const loadModel = () => {
    modelPromise ??= (async () => {
      onStatus('Загружаю модель перевода...');
      const { pipeline, env } = await import('@huggingface/transformers');
      env.cacheDir = path.join(dataDir, 'models');
      const model = await pipeline('translation', 'Xenova/opus-mt-en-ru', {
        dtype: 'q8',
        progress_callback: (p) => {
          if (p.status === 'progress' && p.file?.endsWith('.onnx'))
            onStatus(`Скачиваю модель: ${path.basename(p.file)} ${Math.round(p.progress)}%`);
        },
      });
      onStatus('Переводчик готов');
      return model;
    })().catch((e) => {
      modelPromise = null; // можно повторить
      throw new Error(`модель не загрузилась (${e.message})`);
    });
    return modelPromise;
  };

  const translate = async (text) => {
    if (Object.hasOwn(cache, text)) return cache[text];
    const model = await loadModel();
    const out = [];
    for (const s of splitSentences(text)) out.push((await model(s))[0].translation_text);
    cache[text] = out.join(' ');
    fs.writeFileSync(cacheFile, JSON.stringify(cache, null, 1));
    return cache[text];
  };
  return { translate, loadModel };
}
