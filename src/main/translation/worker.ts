import { parentPort } from 'node:worker_threads';
import { Bergamot } from './bergamot';

export interface TranslationRequest {
  id: number;
  modelFolder: string;
  text: string;
}

export type TranslationResponse =
  { id: number; translation: string } | { id: number; error: string };

const bergamot = Bergamot.create();

parentPort?.on('message', async ({ id, modelFolder, text }: TranslationRequest) => {
  let response: TranslationResponse;
  try {
    const translator = await bergamot;
    translator.loadModel(modelFolder);
    response = { id, translation: text && translator.translate(text) };
  } catch (error) {
    response = { id, error: String(error) };
  }
  parentPort?.postMessage(response);
});
