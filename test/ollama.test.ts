import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { errorText, makeT } from '../src/i18n';
import type { Lang } from '../src/shared';
import { createOllama } from '../src/main/ollama';
import { createTranslator } from '../src/main/translate';

const t = makeT('en');
const requests: { url: string; body: any }[] = [];
let base = '';
const server = http.createServer(async (req, res) => {
  let raw = '';
  for await (const c of req) raw += c;
  const body = JSON.parse(raw);
  requests.push({ url: req.url!, body });
  if (body.model === 'missing') return res.writeHead(404).end('{}');
  if (req.url === '/api/pull') {
    res.write('{"status":"pulling","total":200,"comp');
    await new Promise((r) => setTimeout(r, 20));
    return res.end(body.model === 'cut' ? 'leted":100}\n' : 'leted":100}\n{"status":"success"}\n');
  }
  res.end(JSON.stringify({ message: { content: ' Привет. \n' } }));
});
beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => void server.close());

const setup = (model: string, { gpu = false, url = base, lang = 'ru' as Lang } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eq2-ollama-'));
  fs.writeFileSync(path.join(dir, 'cache.json'), '{"Hi.":"Запасной.","[pl] Hi.":"Zapas."}');
  const statuses: string[] = [];
  const tr = createTranslator(dir, (key, vars = {}, e) => statuses.push(t(key, e ? { error: errorText(e, t) } : vars)), () => ({ lang, engine: 'ollama', ollamaModel: model, ollamaGpu: gpu }), createOllama(url));
  return { t: tr, statuses };
};

test('translates through Ollama on the CPU and caches the answer', async () => {
  const { t } = setup('m');
  requests.length = 0;
  expect(await t.translate('Hi.')).toBe('Привет.');
  expect(await t.translate('Hi.')).toBe('Привет.');
  expect(requests).toHaveLength(1);
  expect(requests[0].body.options.num_gpu).toBe(0);
  expect(requests[0].body.messages[0].content).toMatch(/:\n\n\nHi\.$/);
  await setup('m', { gpu: true }).t.translate('Hi.');
  expect(requests[1].body.options).not.toHaveProperty('num_gpu');
});

test('translates into the selected language and keeps cached languages apart', async () => {
  requests.length = 0;
  await setup('m', { lang: 'pl' }).t.translate('Hi.');
  expect(requests[0].body.messages[0].content).toContain('English (en) to Polish (pl)');
  expect(await setup('missing', { lang: 'pl' }).t.translate('Hi.')).toBe('Zapas.');
});

test('falls back to the built-in translator when Ollama is unavailable', async () => {
  const off = setup('m', { url: 'http://127.0.0.1:1' });
  expect(await off.t.translate('Hi.')).toBe('Запасной.');
  expect(off.statuses.at(-1)).toContain('not running');
  const missing = setup('missing');
  expect(await missing.t.translate('Hi.')).toBe('Запасной.');
  expect(missing.statuses.at(-1)).toContain('not downloaded');
});

test('downloads a model and detects an interrupted download', async () => {
  const { t, statuses } = setup('m');
  await t.pull();
  expect(statuses).toContain('Downloading model: m 50%');
  await expect(setup('cut').t.pull()).rejects.toMatchObject({ key: 'errPullCut' });
});
