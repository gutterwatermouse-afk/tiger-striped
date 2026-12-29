// One-off: split js/app.bundle.js back into its original source files.
// The bundle was built by concatenating these files inside a single IIFE, and it
// keeps a "// files/js/xxx.js" marker at each boundary. We remove the 2-space
// indent the bundler added, then verify that rebuilding reproduces it exactly.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const BUNDLE = 'js/app.bundle.js';
const SRC = 'src';

const bundle = fs.readFileSync(BUNDLE, 'utf8');
const lines = bundle.split('\n');

const prologue = lines[0]; // (() => {
let last = lines.length - 1;
while (last > 0 && lines[last].trim() === '') last--;
const epilogue = lines[last]; // })();
const trailingNewline = bundle.endsWith('\n');

const body = lines.slice(1, last);
const markers = [];
body.forEach((line, i) => {
  if (line.startsWith('  // files/')) {
    markers.push({ i, rel: line.trim().slice(3).replace(/^files\//, '') });
  }
});
if (!markers.length) throw new Error('no module markers found');

// Chunks are stored verbatim: the bundler only indented real code lines, never
// the insides of template literals, so re-indenting could not be lossless.
const dedent = (line) => line;
const order = [];

markers.forEach((m, k) => {
  const end = k + 1 < markers.length ? markers[k + 1].i : body.length;
  const chunk = body.slice(m.i, end).map(dedent);
  const dest = path.join(SRC, m.rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, chunk.join('\n') + '\n');
  order.push(m.rel);
});

fs.writeFileSync(
  'scripts/modules.json',
  JSON.stringify({ prologue, epilogue, trailingNewline, order }, null, 2) + '\n',
);

// Rebuild and compare.
const rebuilt = [
  prologue,
  ...order.flatMap((rel) => {
    const text = fs.readFileSync(path.join(SRC, rel), 'utf8');
    return text.split('\n').slice(0, -1); // drop final newline
  }),
  epilogue,
].join('\n') + (trailingNewline ? '\n' : '');

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
console.log('modules:', order.length);
console.log('original:', bundle.length, 'bytes', sha(bundle).slice(0, 16));
console.log('rebuilt :', rebuilt.length, 'bytes', sha(rebuilt).slice(0, 16));
console.log(sha(bundle) === sha(rebuilt) ? 'MATCH' : 'MISMATCH');
