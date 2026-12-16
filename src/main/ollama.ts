import { AppError } from '../i18n';
import { LANGS, type Lang } from '../shared';

const prompt = (lang: Lang) => {
  const name = LANGS[lang].english;
  return (
    `You are a professional English (en) to ${name} (${lang}) translator. Your goal is to accurately convey the meaning ` +
    `and nuances of the original English text while adhering to ${name} grammar, vocabulary, and cultural sensitivities.\n` +
    `Produce only the ${name} translation, without any additional explanations or commentary. ` +
    `Please translate the following English text into ${name}:\n\n\n` // TranslateGemma expects the two blank lines
  );
};

export interface OllamaConfig { model: string; gpu: boolean }

export function createOllama(base = 'http://127.0.0.1:11434') {
  const post = async (path: string, body: object, timeoutMs?: number): Promise<Response> => {
    let res: Response;
    try {
      res = await fetch(base + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
        signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined,
      });
    } catch (e) {
      throw new AppError((e as Error).name === 'TimeoutError' ? 'errOllamaSlow' : 'errOllamaOff');
    }
    if (res.status === 404) throw new AppError('errOllamaNoModel');
    if (!res.ok) throw new AppError('errOllama', { code: res.status });
    return res;
  };
  // num_gpu: 0 runs on the CPU; when omitted, Ollama splits the model between GPU and CPU itself
  const options = ({ gpu }: OllamaConfig) => ({ temperature: 0, num_ctx: 2048, ...(gpu ? {} : { num_gpu: 0 }) });

  return {
    /** Loads the model into memory ahead of time so the first line does not have to wait */
    async warmUp(c: OllamaConfig): Promise<void> {
      await post('/api/generate', { model: c.model, stream: false, keep_alive: '30m', options: options(c) }, 180_000);
    },
    async translate(text: string, lang: Lang, c: OllamaConfig): Promise<string> {
      const res = await post('/api/chat', {
        model: c.model, stream: false, keep_alive: '30m', options: options(c),
        messages: [{ role: 'user', content: prompt(lang) + text }],
      }, 120_000);
      const data = (await res.json()) as { message?: { content?: string } };
      const out = data.message?.content?.trim();
      if (!out) throw new AppError('errOllamaEmpty');
      return out;
    },
    async pull(model: string, onProgress: (percent: number) => void): Promise<void> {
      const res = await post('/api/pull', { model });
      const decoder = new TextDecoder();
      let rest = '';
      let done = false;
      const handle = (line: string) => {
        if (!line.trim()) return;
        const p = JSON.parse(line) as { status?: string; error?: string; total?: number; completed?: number };
        if (p.error) throw new Error(p.error);
        if (p.status === 'success') done = true;
        if (p.total) onProgress(Math.round(((p.completed ?? 0) / p.total) * 100));
      };
      for await (const chunk of res.body!) {
        const lines = (rest + decoder.decode(chunk, { stream: true })).split('\n');
        rest = lines.pop() ?? '';
        lines.forEach(handle);
      }
      handle(rest);
      if (!done) throw new AppError('errPullCut');
    },
  };
}
