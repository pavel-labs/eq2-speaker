import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { getErrorMessage, getT } from '../src/i18n';
import { OllamaClient } from '../src/main/translation/ollama';
import { LocalModel } from '../src/main/translation/localModel';
import { Translator } from '../src/main/translation/translator';
import type { Engine, Language } from '../src/shared';

const t = getT('en');

class FakeLocalModel extends LocalModel {
  constructor() {
    super('', () => {});
  }

  async translate(text: string, lang: Language) {
    return `${lang}: ${text}`;
  }
}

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
  glossary?: string;
  engine?: Engine;
  url?: string;
}

function setup({
  model = 'test',
  gpu = false,
  lang = 'ru',
  url = baseUrl,
  glossary = '',
  engine = 'ollama',
}: Options = {}) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'questlingo-translator-'));

  const statuses: string[] = [];
  const translator = new Translator(
    dataDir,
    { lang, engine, glossary: { [lang]: glossary }, ollamaModel: model, ollamaGpu: gpu },
    (key, params, error) => {
      statuses.push(t(key, error ? { error: getErrorMessage(error, t) } : params));
    },
    new FakeLocalModel(),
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
    expect(await translator.translate('Hi.')).toBe('ru: Hi.');
    expect(statuses.at(-1)).toContain('not running');
  });

  it('falls back to the local model when the Ollama model is missing', async () => {
    const { translator, statuses } = setup({ model: 'missing', lang: 'pl' });
    expect(await translator.translate('Hi.')).toBe('pl: Hi.');
    expect(statuses.at(-1)).toContain('not downloaded');
  });

  it('reports download progress', async () => {
    const { translator, statuses } = setup();
    await translator.downloadModel();
    expect(statuses).toContain('Downloading translation: test 50%');
  });

  it('fails when the download is interrupted', async () => {
    const { translator } = setup({ model: 'interrupted' });
    await expect(translator.downloadModel()).rejects.toMatchObject({ key: 'error.pullCut' });
  });
});

describe('Translator with the local model', () => {
  it('inserts glossary names into the translation', async () => {
    const { translator } = setup({ engine: 'local', glossary: 'Guard Bo = Стражник Бо' });
    expect(await translator.translate('Ask Guard Bo.')).toBe('ru: Ask Стражник Бо.');
  });

  it('translates again without the glossary when a name is lost', async () => {
    const { translator } = setup({ glossary: 'Guard Bo = Стражник Бо' });
    expect(await translator.translate('Ask Guard Bo.')).toBe('Привет.');
    expect(requests.map(({ messages }) => messages[0].content.split('\n').at(-1))).toEqual([
      'Ask XQ1.',
      'Ask Guard Bo.',
    ]);
  });
});
