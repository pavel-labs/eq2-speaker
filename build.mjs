import { build } from 'esbuild';
import fs from 'node:fs';

fs.rmSync('out', { recursive: true, force: true });
const common = { bundle: true, outdir: 'out', logLevel: 'warning' };
await Promise.all([
  build({
    ...common, entryPoints: { main: 'src/main/main.ts' }, outExtension: { '.js': '.mjs' },
    platform: 'node', format: 'esm', target: 'node22', packages: 'external',
  }),
  build({
    ...common, entryPoints: { preload: 'src/main/preload.ts' }, outExtension: { '.js': '.cjs' },
    platform: 'node', format: 'cjs', external: ['electron'],
  }),
  build({
    ...common, entryPoints: { ui: 'src/ui/index.tsx', region: 'src/ui/region.ts' },
    platform: 'browser', format: 'iife', jsx: 'automatic', minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
  }),
]);
for (const f of ['index.html', 'region.html', 'style.css']) fs.copyFileSync(`src/ui/${f}`, `out/${f}`);
fs.mkdirSync('out/tessdata');
fs.copyFileSync('node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'out/tessdata/eng.traineddata.gz');
