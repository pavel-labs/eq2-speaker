import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';

const ENGINE = '@browsermt/bergamot-translator/worker/bergamot-translator-worker';

const MODEL_CONFIG = `
beam-size: 1
normalize: 1.0
word-penalty: 0
cpu-threads: 0
gemm-precision: int8shiftAlphaAll
skip-cost: true
alignment: soft
quiet: true
quiet-translation: true
max-length-break: 128
mini-batch-words: 1024
workspace: 128
max-length-factor: 2.0
`;

// Firefox provides optimized versions of these functions, everyone else uses the ones in the binary
const GEMM_FUNCTIONS = {
  int8_prepare_a: 'int8PrepareAFallback',
  int8_prepare_b: 'int8PrepareBFallback',
  int8_prepare_b_from_transposed: 'int8PrepareBFromTransposedFallback',
  int8_prepare_b_from_quantized_transposed: 'int8PrepareBFromQuantizedTransposedFallback',
  int8_prepare_bias: 'int8PrepareBiasFallback',
  int8_multiply_and_add_bias: 'int8MultiplyAndAddBiasFallback',
  int8_select_columns_of_b: 'int8SelectColumnsOfBFallback',
};

interface ModelFile {
  parts: { path: string }[];
}

interface Manifest {
  files: { model: ModelFile; vocab: ModelFile };
}

// The engine is an Emscripten build without type definitions
type Engine = any;

async function loadEngine(): Promise<Engine> {
  const require = createRequire(import.meta.url);
  const script = fs.readFileSync(require.resolve(`${ENGINE}.js`), 'utf8');
  const binary = fs.readFileSync(require.resolve(`${ENGINE}.wasm`));

  return new Promise((resolve, reject) => {
    const engine: Engine = {
      instantiateWasm(imports: WebAssembly.Imports, onReady: (instance: object) => void) {
        const gemm = Object.entries(GEMM_FUNCTIONS).map(([name, fallback]) => [
          name,
          (...args: unknown[]) => engine.asm[fallback](...args),
        ]);
        WebAssembly.instantiate(binary, { ...imports, wasm_gemm: Object.fromEntries(gemm) })
          .then(({ instance }) => onReady(instance))
          .catch(reject);
        return {};
      },
      onRuntimeInitialized: () => resolve(engine),
      print: () => {},
      printErr: () => {},
    };

    // The script expects to run in a web worker
    const location = { href: '' };
    vm.runInNewContext(script, {
      Module: engine,
      self: { location },
      location,
      importScripts: () => {},
      console,
      crypto,
      performance,
      TextDecoder,
      URL,
      WebAssembly,
      setTimeout,
      clearTimeout,
    });
  });
}

function readModel(folder: string) {
  const read = (file: string) => fs.readFileSync(path.join(folder, file));

  // Packages from npm keep the model in several parts
  if (fs.existsSync(path.join(folder, 'manifest.json'))) {
    const { files } = JSON.parse(read('manifest.json').toString()) as Manifest;
    const readParts = ({ parts }: ModelFile) => Buffer.concat(parts.map((part) => read(part.path)));
    return { weights: readParts(files.model), vocabulary: readParts(files.vocab) };
  }
  return { weights: read('model.bin'), vocabulary: read('vocab.spm') };
}

export class Bergamot {
  private model: Engine = null;
  private folder = '';

  private constructor(
    private engine: Engine,
    private service: Engine,
  ) {}

  static async create() {
    const engine = await loadEngine();
    return new Bergamot(engine, new engine.BlockingService({ cacheSize: 0 }));
  }

  loadModel(folder: string) {
    if (folder === this.folder) return;
    this.model?.delete();
    this.model = null;
    this.folder = '';

    const { weights, vocabulary } = readModel(folder);

    const vocabularies = new this.engine.AlignedMemoryList();
    vocabularies.push_back(this.copyToMemory(vocabulary, 64));

    // An empty shortlist means the full vocabulary. The bundled one drops too many good words.
    const shortlist = new this.engine.AlignedMemory(0, 64);

    this.model = new this.engine.TranslationModel(
      MODEL_CONFIG,
      this.copyToMemory(weights, 256),
      shortlist,
      vocabularies,
      null,
    );
    this.folder = folder;
  }

  translate(text: string): string {
    const input = new this.engine.VectorString();
    const options = new this.engine.VectorResponseOptions();
    input.push_back(text);
    options.push_back({ alignment: false, html: false, qualityScores: false });

    const responses = this.service.translate(this.model, input, options);
    const translation = responses.get(0).getTranslatedText();

    input.delete();
    options.delete();
    responses.delete();
    return translation;
  }

  private copyToMemory(data: Buffer, alignment: number) {
    const memory = new this.engine.AlignedMemory(data.length, alignment);
    memory.getByteArrayView().set(data);
    return memory;
  }
}
