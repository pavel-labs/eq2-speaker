import type { Speech } from '../../shared';
import { synthesize, type SynthesisOptions } from './synthesizer';

export interface SpeechRequest extends SynthesisOptions {
  id: number;
}

export interface SpeechResponse {
  id: number;
  speech?: Speech;
  error?: string;
}

process.parentPort.on('message', ({ data }: { data: SpeechRequest }) => {
  const response: SpeechResponse = { id: data.id };
  try {
    response.speech = synthesize(data);
  } catch (error) {
    response.error = String(error);
  }
  process.parentPort.postMessage(response);
});
