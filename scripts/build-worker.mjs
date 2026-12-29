// Build what gets deployed: the public shell files and the Worker bundle.
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const PUBLIC = 'public';
const SHELL = ['index.html', 'share.html', 'share-card.html', 'styles.css', 'sw.js', 'manifest.webmanifest'];

fs.rmSync(PUBLIC, { recursive: true, force: true });
fs.mkdirSync(PUBLIC, { recursive: true });
for (const file of SHELL) fs.copyFileSync(file, path.join(PUBLIC, file));
for (const dir of ['js', 'icons', 'photos']) fs.cpSync(dir, path.join(PUBLIC, dir), { recursive: true });
/* The build stamps these with the build id; the pages point at those names. */
fs.readdirSync('.').filter((f) => /^sw\.tb\d+\.js$/.test(f)).forEach((f) => fs.copyFileSync(f, path.join(PUBLIC, f)));
fs.readdirSync('.').filter((f) => /^styles\.tb\d+\.css$/.test(f)).forEach((f) => fs.copyFileSync(f, path.join(PUBLIC, f)));

fs.rmSync('dist', { recursive: true, force: true });
fs.mkdirSync('dist', { recursive: true });
await build({
  entryPoints: ['worker/index.js'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: 'dist/worker.js',
  legalComments: 'none',
  loader: { '.html': 'text' },
  // The sockets API only exists inside workerd; leave the import for the platform.
  external: ['cloudflare:sockets'],
});

const assets = fs.readdirSync(PUBLIC);
console.log(`worker built · public: ${assets.length} entries`);
