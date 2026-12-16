import { AppError } from '../../i18n';
import { LANGUAGES, type Language } from '../../shared';

const WARM_UP_TIMEOUT = 180_000;
const TRANSLATE_TIMEOUT = 120_000;

export interface OllamaModel {
  name: string;
  gpu: boolean;
}

interface PullProgress {
  status?: string;
  error?: string;
  total?: number;
  completed?: number;
}

// TranslateGemma expects exactly this prompt, including the two blank lines before the text
function buildPrompt(text: string, lang: Language) {
  const { englishName } = LANGUAGES[lang];
  return `You are a professional English (en) to ${englishName} (${lang}) translator. Your goal is to accurately convey the meaning and nuances of the original English text while adhering to ${englishName} grammar, vocabulary, and cultural sensitivities.
Produce only the ${englishName} translation, without any additional explanations or commentary. Please translate the following English text into ${englishName}:


${text}`;
}

function getModelParams({ name, gpu }: OllamaModel) {
  const options = { temperature: 0, num_ctx: 2048 };
  return {
    model: name,
    stream: false,
    keep_alive: '30m',
    // num_gpu: 0 forces CPU, without it Ollama decides how many layers to offload
    options: gpu ? options : { ...options, num_gpu: 0 },
  };
}

export class OllamaClient {
  constructor(private baseUrl = 'http://127.0.0.1:11434') {}

  async warmUp(model: OllamaModel) {
    await this.post('/api/generate', getModelParams(model), WARM_UP_TIMEOUT);
  }

  async translate(text: string, lang: Language, model: OllamaModel): Promise<string> {
    const response = await this.post(
      '/api/chat',
      {
        ...getModelParams(model),
        messages: [{ role: 'user', content: buildPrompt(text, lang) }],
      },
      TRANSLATE_TIMEOUT,
    );
    const data = (await response.json()) as { message?: { content?: string } };
    const translation = data.message?.content?.trim();
    if (!translation) throw new AppError('error.ollamaEmpty');
    return translation;
  }

  async pull(name: string, onProgress: (percent: number) => void) {
    const response = await this.post('/api/pull', { model: name });
    let finished = false;

    for await (const progress of readJsonLines<PullProgress>(response)) {
      if (progress.error) throw new Error(progress.error);
      if (progress.status === 'success') finished = true;
      if (progress.total) {
        onProgress(Math.round(((progress.completed ?? 0) / progress.total) * 100));
      }
    }
    if (!finished) throw new AppError('error.pullCut');
  }

  private async post(path: string, body: object, timeout?: number) {
    const response = await fetch(this.baseUrl + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: timeout ? AbortSignal.timeout(timeout) : undefined,
    }).catch((error: Error) => {
      throw new AppError(error.name === 'TimeoutError' ? 'error.ollamaSlow' : 'error.ollamaOff');
    });

    if (response.status === 404) throw new AppError('error.ollamaNoModel');
    if (!response.ok) throw new AppError('error.ollama', { code: response.status });
    return response;
  }
}

async function* readJsonLines<T>(response: Response): AsyncGenerator<T> {
  const decoder = new TextDecoder();
  let buffer = '';

  for await (const chunk of response.body!) {
    buffer += decoder.decode(chunk, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line.trim()) yield JSON.parse(line);
    }
  }
  if (buffer.trim()) yield JSON.parse(buffer);
}
