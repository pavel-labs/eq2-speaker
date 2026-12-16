import { build } from 'esbuild';
import fs from 'node:fs';

const OUT_DIR = 'out';
const TESSDATA = 'node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz';

const common = { bundle: true, outdir: OUT_DIR, logLevel: 'warning' };

fs.rmSync(OUT_DIR, { recursive: true, force: true });

await build({
  ...common,
  entryPoints: {
    main: 'src/main/main.ts',
    translationWorker: 'src/main/translation/worker.ts',
    speechProcess: 'src/main/speech/process.ts',
  },
  outExtension: { '.js': '.mjs' },
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
});

await build({
  ...common,
  entryPoints: ['src/main/preload.ts'],
  outExtension: { '.js': '.cjs' },
  platform: 'node',
  format: 'cjs',
  external: ['electron'],
});

await build({
  ...common,
  entryPoints: { ui: 'src/ui/index.tsx', region: 'src/ui/region.ts' },
  platform: 'browser',
  jsx: 'automatic',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
});

for (const file of ['index.html', 'region.html', 'style.css']) {
  fs.copyFileSync(`src/ui/${file}`, `${OUT_DIR}/${file}`);
}
fs.mkdirSync(`${OUT_DIR}/tessdata`);
fs.copyFileSync(TESSDATA, `${OUT_DIR}/tessdata/eng.traineddata.gz`);
