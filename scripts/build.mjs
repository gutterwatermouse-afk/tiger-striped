// Build the single-file app shell from src/js modules, in the order recorded when
// the bundle was first split (scripts/modules.json). No dependencies, no transform:
// the modules share one scope, exactly like the deployed bundle.
import fs from 'node:fs';
import path from 'node:path';

const { prologue, epilogue, trailingNewline, order } = JSON.parse(
  fs.readFileSync('scripts/modules.json', 'utf8'),
);

const body = order.flatMap((rel) => {
  const text = fs.readFileSync(path.join('src', rel), 'utf8');
  return text.split('\n').slice(0, -1); // drop final newline
});

fs.mkdirSync('js', { recursive: true });
const joined = [prologue, ...body, epilogue].join('\n') + (trailingNewline ? '\n' : '');

// Squeeze the whitespace and comments out of the bundle: it ships on every first
// load, and the deploy budget counts every byte. Identifiers are left alone, so
// every name the app reaches by string (data actions, window globals, the tour)
// keeps working exactly as in the readable source.
let out = joined;
try {
  const esbuild = await import('esbuild');
  out = (await esbuild.transform(joined, { minifyWhitespace: true, minifySyntax: true, legalComments: 'none', loader: 'js' })).code;
} catch {
  console.warn('esbuild not available: writing the bundle unminified');
}
fs.writeFileSync('js/app.bundle.js', out);
console.log('bundle', Math.round(fs.statSync('js/app.bundle.js').size / 1024) + 'KB');
console.log(`built js/app.bundle.js from ${order.length} modules`);

// A return visitor keeps a year-long copy of the bundle and the stylesheet, so
// the query in index.html is the only thing that makes a browser fetch a new
// build. It is stamped with the newest build id on every build; without that,
// every deploy after the stamped one never reached a browser that had visited
// before.
const whatsNew = fs.readFileSync('src/js/views/whats-new.js', 'utf8');
const newest = (whatsNew.match(/id:\s*"(tb\d+)"/) || [])[1];
if (newest) {
  /* The query is not enough: an edge cache that ignores the query keeps serving
     the first bundle it ever cached, so a return visitor keeps the old app no
     matter how many times the files are deployed. The current build also gets a
     file named after it, and the pages point at that name. */
  const jsName = `app.${newest}.bundle.js`;
  const cssName = `styles.${newest}.css`;
  const copies = [
    ['js/app.bundle.js', `js/${jsName}`],
    ['js/app.bundle.js', `public/js/${jsName}`],
    ['styles.css', `styles.${newest}.css`],
    ['styles.css', `public/${cssName}`]
  ];
  /* A clean checkout has no public folder yet; the build worker makes it later. */
  fs.mkdirSync('public/js', { recursive: true });
  copies.forEach(([from, to]) => {
    if (fs.existsSync(from)) fs.copyFileSync(from, to);
  });
  /* Only the current build is kept, so the upload stays small. */
  ['public/js', 'js'].forEach((dir) => {
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir).filter((f) => /^app\.tb\d+\.bundle\.js$/.test(f) && f !== jsName).forEach((f) => fs.rmSync(path.join(dir, f)));
  });
  ['public', '.'].forEach((dir) => {
    fs.readdirSync(dir).filter((f) => /^styles\.tb\d+\.css$/.test(f) && f !== cssName).forEach((f) => fs.rmSync(path.join(dir, f)));
  });
  ['index.html', 'public/index.html'].forEach((file) => {
    if (!fs.existsSync(file)) return;
    const html = fs.readFileSync(file, 'utf8');
    const stamped = html
      .replace(/(\/\.\/)+/g, '/')
      .replace(/(\.\/)+/g, './')
      .replace(/(js\/)+js\//g, 'js/')
      .replace(/app\.bundle\.js\?v=tb\d+/g, jsName)
      .replace(/app\.tb\d+\.bundle\.js/g, jsName)
      .replace(/styles\.css\?v=tb\d+/g, cssName)
      .replace(/styles\.tb\d+\.css/g, cssName);
    if (stamped !== html) {
      fs.writeFileSync(file, stamped);
      console.log(`stamped ${newest} into ${file}`);
    }
  });
  /* The installed app's service worker keeps its own copy of the shell. While its
     version never changed, a phone that had installed the app kept serving the
     build it first cached, so every later deploy never reached it. The version is
     stamped with the newest build id, which installs a fresh copy and deletes the
     old one on the next visit. */
  const digits = (newest.match(/tb(\d+)/) || [])[1];
  ['sw.js', 'public/sw.js'].forEach((swFile) => {
    if (!digits || !fs.existsSync(swFile)) return;
    const sw = fs.readFileSync(swFile, 'utf8');
    const stamped = sw
      .replace(/(const VERSION = ')tradesbook-\d+'/, `$1tradesbook-${digits}'`)
      .replace(/`\.\/js\/app\.bundle\.js\?v=\$\{VERSION\}`/, `\`./js/app.${newest}.bundle.js\``)
      .replace(/`\.\/styles\.css\?v=\$\{VERSION\}`/, `\`./styles.${newest}.css\``)
      .replace(/`\.\/js\/app\.tb\d+\.bundle\.js`/, `\`./js/app.${newest}.bundle.js\``)
      .replace(/`\.\/styles\.tb\d+\.css`/, `\`./styles.${newest}.css\``);
    if (stamped !== sw) {
      fs.writeFileSync(swFile, stamped);
      console.log(`stamped ${swFile} to tradesbook-${digits}`);
    }
    /* The worker itself is named after the build too: an edge cache that keeps
       the plain address would otherwise hand back the first worker forever. */
    const named = `sw.${newest}.js`;
    fs.copyFileSync(swFile, named);
    if (fs.existsSync('public')) fs.copyFileSync(swFile, path.join('public', named));
    ['public', '.'].forEach((dir) => fs.readdirSync(dir).filter((f) => /^sw\.tb\d+\.js$/.test(f) && f !== named).forEach((f) => fs.rmSync(path.join(dir, f))));
  });
}
