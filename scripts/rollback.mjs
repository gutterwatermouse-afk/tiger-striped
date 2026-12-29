// Release snapshots and one-step rollback for the deployed build.
//
//   node scripts/rollback.mjs save                    keep the current verified build
//   node scripts/rollback.mjs status                  show the current build and saved builds
//   node scripts/rollback.mjs rollback                restore the newest saved build that is not current
//   node scripts/rollback.mjs rollback --to tb900     restore a named saved build
//
// Extra flags: --root <dir> (default the current folder), --store <dir>
// (default artifacts/releases under the root).
//
// A snapshot holds the files the host deploys: public/, dist/worker.js, the
// root shell files and sites.manifest.json. Snapshots live under
// artifacts/releases/ (ignored by git) and the last three are kept. A restore
// checks the snapshot checksums before it replaces any file. It restores code
// files only: office data in the database is never touched.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const KEEP_RELEASES = 3;
const BUILD_RE = /^tb\d+$/;

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const exists = (target) => fs.existsSync(target);

export function currentBuild(root) {
  const page = path.join(root, 'index.html');
  if (!exists(page)) throw new Error(`No index.html in ${root}. Run this from the project root.`);
  const html = fs.readFileSync(page, 'utf8');
  const match = html.match(/app\.(tb\d+)\.bundle\.js/);
  if (!match) throw new Error('No build id found in index.html; it should point at js/app.tbNNN.bundle.js.');
  return match[1];
}

export function publicBuild(root) {
  const page = path.join(root, 'public', 'index.html');
  if (!exists(page)) throw new Error('No public/index.html; run npm run build && node scripts/build-worker.mjs first.');
  const html = fs.readFileSync(page, 'utf8');
  const match = html.match(/app\.(tb\d+)\.bundle\.js/);
  if (!match) throw new Error('No build id found in public/index.html.');
  return match[1];
}

export function defaultStore(root) {
  return path.join(root, 'artifacts', 'releases');
}

export function readIndex(store) {
  const file = path.join(store, 'index.json');
  if (!exists(file)) return { builds: [], history: [], lastRollback: null };
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return {
      builds: Array.isArray(data.builds) ? data.builds : [],
      history: Array.isArray(data.history) ? data.history : [],
      lastRollback: data.lastRollback || null,
    };
  } catch (err) {
    throw new Error(`The release index ${file} is not readable: ${err.message}`);
  }
}

function writeIndex(store, index) {
  fs.mkdirSync(store, { recursive: true });
  const file = path.join(store, 'index.json');
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(index, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

function rootFilesFor(build) {
  return [
    'index.html',
    'share.html',
    'share-card.html',
    'styles.css',
    'sw.js',
    'manifest.webmanifest',
    'sites.manifest.json',
    'js/app.bundle.js',
    `js/app.${build}.bundle.js`,
    `styles.${build}.css`,
    `sw.${build}.js`,
  ];
}

function keyChecksums(snapshotDir, build, rootFiles) {
  const files = [
    ...rootFiles.map((rel) => `root/${rel}`),
    'public/index.html',
    `public/js/app.${build}.bundle.js`,
    `public/styles.${build}.css`,
    `public/sw.${build}.js`,
    'dist/worker.js',
  ];
  const out = {};
  for (const rel of files) {
    const full = path.join(snapshotDir, ...rel.split('/'));
    if (!exists(full)) throw new Error(`Snapshot ${build} is missing ${rel}.`);
    out[rel] = sha256(full);
  }
  return out;
}

export function saveRelease(root, { store = defaultStore(root), now = new Date() } = {}) {
  const build = currentBuild(root);
  const published = publicBuild(root);
  if (build !== published) {
    throw new Error(`The root page is ${build} but public/ is ${published}. Run npm run build && node scripts/build-worker.mjs before saving.`);
  }
  const rootFiles = rootFilesFor(build);
  for (const rel of rootFiles) {
    if (!exists(path.join(root, ...rel.split('/')))) throw new Error(`The ${build} build is missing ${rel}.`);
  }
  if (!exists(path.join(root, 'public', 'js', `app.${build}.bundle.js`))) {
    throw new Error(`public/js/app.${build}.bundle.js is missing; run npm run build && node scripts/build-worker.mjs.`);
  }
  if (!exists(path.join(root, 'dist', 'worker.js'))) {
    throw new Error('dist/worker.js is missing; run npm run build && node scripts/build-worker.mjs.');
  }

  const index = readIndex(store);
  const snapshotDir = path.join(store, build);
  const staging = path.join(store, `.save-${build}-${process.pid}`);
  fs.rmSync(staging, { recursive: true, force: true });
  fs.mkdirSync(path.join(staging, 'root'), { recursive: true });
  fs.cpSync(path.join(root, 'public'), path.join(staging, 'public'), { recursive: true });
  fs.mkdirSync(path.join(staging, 'dist'), { recursive: true });
  fs.copyFileSync(path.join(root, 'dist', 'worker.js'), path.join(staging, 'dist', 'worker.js'));
  for (const rel of rootFiles) {
    const dest = path.join(staging, 'root', ...rel.split('/'));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(root, ...rel.split('/')), dest);
  }
  let commit = '';
  try {
    commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {}
  const meta = {
    build,
    savedAt: now.toISOString(),
    commit,
    rootFiles,
    checksums: keyChecksums(staging, build, rootFiles),
  };
  fs.writeFileSync(path.join(staging, 'meta.json'), JSON.stringify(meta, null, 2) + '\n');
  fs.rmSync(snapshotDir, { recursive: true, force: true });
  fs.renameSync(staging, snapshotDir);

  const others = index.builds.filter((row) => row.build !== build);
  const row = { build, savedAt: meta.savedAt, commit, dir: build };
  const builds = [row, ...others].sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
  const keep = builds.slice(0, KEEP_RELEASES);
  for (const old of builds.slice(KEEP_RELEASES)) {
    const dir = path.join(store, path.basename(old.dir || old.build));
    if (exists(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
  const history = [{ action: 'save', build, at: meta.savedAt }, ...index.history].slice(0, 20);
  const next = { builds: keep, history, lastRollback: index.lastRollback };
  writeIndex(store, next);
  return { row, meta, index: next };
}

export function rollbackTarget(root, index, to = '') {
  const current = currentBuild(root);
  const builds = index.builds || [];
  if (to) {
    if (!BUILD_RE.test(to)) throw new Error(`Name a build like tb900, not "${to}".`);
    const row = builds.find((b) => b.build === to);
    if (!row) throw new Error(`No saved snapshot for ${to}. Saved builds: ${builds.map((b) => b.build).join(', ') || 'none'}.`);
    if (to === current) throw new Error(`${to} is already the current build.`);
    return { build: to, current, mode: 'restore' };
  }
  if (!builds.length) throw new Error('No saved builds yet. Save a verified build with npm run release:save first.');
  const sorted = builds.slice().sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
  const target = sorted.find((b) => b.build !== current);
  if (!target) throw new Error(`Only the current build (${current}) is saved; there is no other good build to switch to.`);
  return { build: target.build, current, mode: 'rollback' };
}

function verifySnapshot(store, build) {
  const snapshotDir = path.join(store, build);
  const metaFile = path.join(snapshotDir, 'meta.json');
  if (!exists(metaFile)) throw new Error(`Snapshot ${build} is not complete (meta.json is missing).`);
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  if (meta.build !== build) throw new Error(`Snapshot folder ${build} holds meta for ${meta.build}.`);
  const rootFiles = Array.isArray(meta.rootFiles) ? meta.rootFiles : rootFilesFor(build);
  const actual = keyChecksums(snapshotDir, build, rootFiles);
  if (!meta.checksums || !Object.keys(meta.checksums).length) throw new Error(`Snapshot ${build} has no checksums.`);
  for (const [rel, want] of Object.entries(meta.checksums)) {
    if (!(rel in actual)) throw new Error(`Snapshot ${build} checksum list names an unknown file ${rel}.`);
    if (actual[rel] !== want) throw new Error(`Snapshot ${build} failed its checksum for ${rel}; the snapshot was changed or damaged.`);
  }
  return { snapshotDir, meta, rootFiles };
}

export function restoreRelease(root, { store = defaultStore(root), to = '', now = new Date() } = {}) {
  const started = Date.now();
  const index = readIndex(store);
  const pick = rollbackTarget(root, index, to);
  const { snapshotDir, meta, rootFiles } = verifySnapshot(store, pick.build);
  const build = pick.build;

  const work = path.join(store, `.restore-${build}-${process.pid}`);
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  fs.cpSync(path.join(snapshotDir, 'public'), path.join(work, 'public'), { recursive: true });
  fs.mkdirSync(path.join(work, 'dist'), { recursive: true });
  fs.copyFileSync(path.join(snapshotDir, 'dist', 'worker.js'), path.join(work, 'dist', 'worker.js'));

  fs.rmSync(path.join(root, 'public'), { recursive: true, force: true });
  fs.rmSync(path.join(root, 'dist'), { recursive: true, force: true });
  fs.renameSync(path.join(work, 'public'), path.join(root, 'public'));
  fs.renameSync(path.join(work, 'dist'), path.join(root, 'dist'));
  fs.rmSync(work, { recursive: true, force: true });

  const jsDir = path.join(root, 'js');
  if (exists(jsDir)) {
    for (const name of fs.readdirSync(jsDir)) {
      if (/^app\.tb\d+\.bundle\.js$/.test(name)) fs.rmSync(path.join(jsDir, name), { force: true });
    }
  }
  for (const name of fs.readdirSync(root)) {
    if (/^styles\.tb\d+\.css$/.test(name) || /^sw\.tb\d+\.js$/.test(name)) fs.rmSync(path.join(root, name), { force: true });
  }
  for (const rel of rootFiles) {
    const dest = path.join(root, ...rel.split('/'));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.join(snapshotDir, 'root', ...rel.split('/')), dest);
  }

  const restoredRoot = currentBuild(root);
  const restoredPublic = publicBuild(root);
  if (restoredRoot !== build || restoredPublic !== build) {
    throw new Error(`Restore ended on root ${restoredRoot} and public ${restoredPublic}, expected ${build}.`);
  }
  const ms = Date.now() - started;
  const at = now.toISOString();
  const lastRollback = { from: pick.current, to: build, at, ms, mode: pick.mode };
  const history = [{ action: pick.mode, build, from: pick.current, at, ms }, ...index.history].slice(0, 20);
  const next = { builds: index.builds, history, lastRollback };
  writeIndex(store, next);
  return { build, from: pick.current, mode: pick.mode, ms, at, meta, index: next };
}

function parseArgs(argv) {
  const out = { command: '', to: '', root: process.cwd(), store: '' };
  const args = argv.slice();
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--to') out.to = args[++i] || '';
    else if (arg.startsWith('--to=')) out.to = arg.slice(5);
    else if (arg === '--root') out.root = path.resolve(args[++i] || '.');
    else if (arg.startsWith('--root=')) out.root = path.resolve(arg.slice(7));
    else if (arg === '--store') out.store = path.resolve(args[++i] || '.');
    else if (arg.startsWith('--store=')) out.store = path.resolve(arg.slice(8));
    else if (arg.startsWith('--')) throw new Error(`Unknown option ${arg}.`);
    else if (!out.command) out.command = arg;
    else if (!out.to && BUILD_RE.test(arg)) out.to = arg;
    else throw new Error(`Unexpected argument ${arg}.`);
  }
  if (!out.command) out.command = 'status';
  return out;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const store = opts.store ? path.resolve(opts.store) : defaultStore(opts.root);
  const command = opts.command;
  if (command === 'save') {
    const out = saveRelease(opts.root, { store });
    console.log(`Saved ${out.meta.build} as a good build (${out.meta.savedAt}); snapshots kept: ${out.index.builds.map((b) => b.build).join(', ')}`);
    return;
  }
  if (command === 'status') {
    let current = '(unknown)';
    try { current = currentBuild(opts.root); } catch {}
    const index = readIndex(store);
    console.log(`Current build: ${current}`);
    if (!index.builds.length) {
      console.log('No saved builds yet. Run npm run release:save after a verified deploy.');
    } else {
      for (const row of index.builds) {
        console.log(`Saved ${row.build} · ${row.savedAt} · commit ${row.commit || 'unknown'}`);
      }
    }
    if (index.lastRollback) {
      const last = index.lastRollback;
      console.log(`Last switch: ${last.from} -> ${last.to} · ${last.at} · ${last.ms} ms · ${last.mode}`);
    }
    return;
  }
  if (command === 'rollback' || command === 'restore') {
    const out = restoreRelease(opts.root, { store, to: opts.to });
    console.log(`Restored build ${out.build} (from ${out.from}) in ${out.ms} ms.`);
    console.log('public/, dist/worker.js, the root shell and sites.manifest.json now hold that build.');
    console.log(`Next: deploy sites.manifest.json to production, then check the live page stamp is ${out.build} and /api/health is 200.`);
    return;
  }
  throw new Error(`Unknown command "${command}". Use save, status or rollback.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`Rollback tool: ${err.message}`);
    process.exitCode = 1;
  }
}
