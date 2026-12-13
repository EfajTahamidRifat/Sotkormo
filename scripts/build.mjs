// Bundles src/ into www/ (the folder Capacitor copies into the Android app).
import { build } from 'esbuild';
import { rm, mkdir, copyFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const www = new URL('www/', root);
await rm(www, { recursive: true, force: true });
await mkdir(new URL('assets/', www), { recursive: true });

await build({
  entryPoints: { app: new URL('src/app.js', root).pathname },
  outdir: new URL('assets/', www).pathname,
  bundle: true,
  format: 'esm',
  target: ['es2020', 'chrome80'],
  minify: !process.argv.includes('--dev'),
  sourcemap: process.argv.includes('--dev'),
  legalComments: 'none',
  logLevel: 'info',
});
await copyFile(new URL('src/index.html', root), new URL('index.html', www));
console.log('Built www/');
