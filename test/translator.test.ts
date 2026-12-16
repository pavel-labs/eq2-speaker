import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getErrorMessage, getT } from '../src/i18n';
import { OllamaClient } from '../src/main/ollama';
import { Translator } from '../src/main/translator';
import type { Language } from '../src/shared';

const t = getT('en');

const LOCAL_CACHE = { 'Hi.': 'Локальный.', '[pl] Hi.': 'Lokalne.' };

let baseUrl: string;
let requests: { model: string; options: object; messages: { content: string }[] }[] = [];

const server = http.createServer(async (req, res) => {
  const chunks = await req.toArray();
  const body = JSON.parse(Buffer.concat(chunks).toString());
  requests.push(body);

  if (body.model === 'missing') {
    res.writeHead(404).end('{}');
    return;
  }
  if (req.url === '/api/pull') {
    res.write('{"status":"pulling","total":200,"completed":100}\n');
    res.end(body.model === 'interrupted' ? '' : '{"status":"success"}\n');
    return;
  }
  res.end(JSON.stringify({ message: { content: ' Привет. \n' } }));
});

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  requests = [];
});

interface Options {
  model?: string;
  gpu?: boolean;
  lang?: Language;
  url?: string;
}

function setup({ model = 'test', gpu = false, lang = 'ru', url = baseUrl }: Options = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eq2-translator-'));
  fs.writeFileSync(path.join(dataDir, 'cache.json'), JSON.stringify(LOCAL_CACHE));

  const statuses: string[] = [];
  const translator = new Translator(
    dataDir,
    { lang, engine: 'ollama', ollamaModel: model, ollamaGpu: gpu },
    (key, params, error) => {
      statuses.push(t(key, error ? { error: getErrorMessage(error, t) } : params));
    },
    new OllamaClient(url),
  );
  return { translator, statuses };
}

describe('Translator with Ollama', () => {
  it('caches translations', async () => {
    const { translator } = setup();
    expect(await translator.translate('Hi.')).toBe('Привет.');
    expect(await translator.translate('Hi.')).toBe('Привет.');
    expect(requests).toHaveLength(1);
  });

  it('runs on the CPU unless the GPU is enabled', async () => {
    await setup().translator.translate('Hi.');
    await setup({ gpu: true }).translator.translate('Hi.');
    expect(requests[0].options).toHaveProperty('num_gpu', 0);
    expect(requests[1].options).not.toHaveProperty('num_gpu');
  });

  it('asks for the selected language', async () => {
    await setup({ lang: 'pl' }).translator.translate('Hi.');
    const { content } = requests[0].messages[0];
    expect(content).toContain('English (en) to Polish (pl)');
    expect(content).toMatch(/:\n\n\nHi\.$/);
  });

  it('falls back to the local model when Ollama is not running', async () => {
    const { translator, statuses } = setup({ url: 'http://127.0.0.1:1' });
    expect(await translator.translate('Hi.')).toBe('Локальный.');
    expect(statuses.at(-1)).toContain('not running');
  });

  it('falls back to the local model when the Ollama model is missing', async () => {
    const { translator, statuses } = setup({ model: 'missing', lang: 'pl' });
    expect(await translator.translate('Hi.')).toBe('Lokalne.');
    expect(statuses.at(-1)).toContain('not downloaded');
  });

  it('reports download progress', async () => {
    const { translator, statuses } = setup();
    await translator.downloadModel();
    expect(statuses).toContain('Downloading model: test 50%');
  });

  it('fails when the download is interrupted', async () => {
    const { translator } = setup({ model: 'interrupted' });
    await expect(translator.downloadModel()).rejects.toMatchObject({ key: 'error.pullCut' });
  });
});
