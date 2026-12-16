import path from 'node:path';
// @ts-expect-error the package has no type definitions
import sherpa from 'sherpa-onnx-node';
import type { Speech } from '../../shared';

interface OfflineTts {
  generate(options: {
    text: string;
    sid: number;
    speed: number;
    enableExternalBuffer: boolean;
  }): Speech;
}

export interface SynthesisOptions {
  folder: string;
  model: string;
  speakerId: number;
  text: string;
  speed: number;
}

// The engine never frees the memory of a voice, only the end of the process does
const engines = new Map<string, OfflineTts>();

function getEngine(folder: string, model: string): OfflineTts {
  let engine = engines.get(model);
  if (!engine) {
    engine = new sherpa.OfflineTts({
      model: {
        vits: {
          model: path.join(folder, `${model}.onnx`),
          tokens: path.join(folder, 'tokens.txt'),
          dataDir: path.join(folder, 'espeak-ng-data'),
        },
        numThreads: 2,
      },
    }) as OfflineTts;
    engines.set(model, engine);
  }
  return engine;
}

export function synthesize({ folder, model, speakerId, text, speed }: SynthesisOptions): Speech {
  const engine = getEngine(folder, model);
  // Electron does not allow buffers that live outside the V8 heap
  return engine.generate({ text, sid: speakerId, speed, enableExternalBuffer: false });
}
