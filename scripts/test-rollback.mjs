// The rollback tool keeps good build snapshots, restores one in a single
// command, refuses a damaged snapshot, prunes old ones, and handles the CLI.
//
//   node scripts/test-rollback.mjs
//
// Uses a small temporary folder, so the real build and live files are untouched.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { currentBuild, publicBuild, readIndex, saveRelease, restoreRelease } from './rollback.mjs';

const SCRIPT = fileURLToPath(new URL('./rollback.mjs', import.meta.url));
const TMP = mkdtempSync(path.join(os.tmpdir(), 'tsf-rollback-'));
const ROOT = path.join(TMP, 'app');
const STORE = path.join(ROOT, 'artifacts', 'releases');

function put(root, rel, text) {
  const dest = path.join(root, ...rel.split('/'));
  mkdirSync(path.dirname(dest), { recursive: true });
  writeFileSync(dest, text);
}

function makeBuild(root, build) {
  rmSync(path.join(root, 'public'), { recursive: true, force: true });
  rmSync(path.join(root, 'dist'), { recursive: true, force: true });
  rmSync(path.join(root, 'js'), { recursive: true, force: true });
  for (const name of ['index.html', 'share.html', 'share-card.html', 'styles.css', 'sw.js', 'manifest.webmanifest', 'sites.manifest.json']) {
    rmSync(path.join(root, name), { force: true });
  }
  const page = `<!doctype html><html><head><link rel="stylesheet" href="styles.${build}.css"></head><body><script src="js/app.${build}.bundle.js"></script></body></html>\n`;
  put(root, 'index.html', page);
  put(root, 'share.html', `<p>share ${build}</p>`);
  put(root, 'share-card.html', `<p>card ${build}</p>`);
  put(root, 'styles.css', `body { color: ${build}; }`);
  put(root, `styles.${build}.css`, `body { color: ${build}; }`);
  put(root, 'sw.js', `// sw ${build}`);
  put(root, `sw.${build}.js`, `// sw ${build}`);
  put(root, 'manifest.webmanifest', `{"name":"Tiger Striped ${build}"}`);
  put(root, 'sites.manifest.json', JSON.stringify({ marker: build }));
  put(root, 'js/app.bundle.js', `// app ${build}`);
  put(root, `js/app.${build}.bundle.js`, `// bundle ${build} root`);
  put(root, 'dist/worker.js', `// worker ${build}`);

  put(root, 'public/index.html', page);
  put(root, 'public/share.html', `<p>share ${build}</p>`);
  put(root, 'public/share-card.html', `<p>card ${build}</p>`);
  put(root, 'public/styles.css', `body { color: ${build}; }`);
  put(root, `public/styles.${build}.css`, `body { color: ${build}; }`);
  put(root, 'public/sw.js', `// sw ${build}`);
  put(root, `public/sw.${build}.js`, `// sw ${build}`);
  put(root, 'public/manifest.webmanifest', `{"name":"Tiger Striped ${build}"}`);
  put(root, 'public/js/app.bundle.js', `// app ${build}`);
  put(root, `public/js/app.${build}.bundle.js`, `// bundle ${build} public`);
  put(root, `public/photos/photo-${build}.txt`, `photo ${build}`);
}

const runCli = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

try {
  makeBuild(ROOT, 'tb900');
  assert.equal(currentBuild(ROOT), 'tb900');
  assert.equal(publicBuild(ROOT), 'tb900');
  const saved900 = saveRelease(ROOT, { store: STORE, now: new Date('2026-12-29T20:00:00Z') });
  assert.equal(saved900.meta.build, 'tb900');
  assert.match(saved900.meta.checksums['public/js/app.tb900.bundle.js'], /^[0-9a-f]{64}$/);
  assert.ok(existsSync(path.join(STORE, 'tb900', 'public', 'index.html')), 'the public folder was not saved');
  assert.ok(existsSync(path.join(STORE, 'tb900', 'dist', 'worker.js')), 'the Worker was not saved');
  assert.ok(!existsSync(path.join(ROOT, 'public', 'photos', 'photo-tb901.txt')), 'test setup was not clean');

  makeBuild(ROOT, 'tb901');
  saveRelease(ROOT, { store: STORE, now: new Date('2026-12-29T20:05:00Z') });
  let index = readIndex(STORE);
  assert.deepEqual(index.builds.map((row) => row.build), ['tb901', 'tb900'], 'saved builds are not newest first');

  /* One-step rollback: no --to picks the newest saved build that is not current. */
  const back = restoreRelease(ROOT, { store: STORE, now: new Date('2026-12-29T20:10:00Z') });
  assert.equal(back.build, 'tb900');
  assert.equal(back.from, 'tb901');
  assert.equal(back.mode, 'rollback');
  assert.ok(Number.isFinite(back.ms) && back.ms >= 0, 'the restore time is not a number');
  assert.equal(currentBuild(ROOT), 'tb900');
  assert.equal(publicBuild(ROOT), 'tb900');
  assert.match(readFileSync(path.join(ROOT, 'dist', 'worker.js'), 'utf8'), /worker tb900/);
  assert.match(readFileSync(path.join(ROOT, 'public', 'js', 'app.tb900.bundle.js'), 'utf8'), /bundle tb900 public/);
  assert.ok(existsSync(path.join(ROOT, 'public', 'photos', 'photo-tb900.txt')), 'the old photo file is missing after rollback');
  assert.ok(!existsSync(path.join(ROOT, 'public', 'photos', 'photo-tb901.txt')), 'the newer photo file stayed after rollback');
  assert.ok(existsSync(path.join(ROOT, 'js', 'app.tb900.bundle.js')), 'the old named bundle is missing from the root');
  assert.ok(!existsSync(path.join(ROOT, 'js', 'app.tb901.bundle.js')), 'the new named bundle stayed in the root');
  assert.ok(existsSync(path.join(ROOT, 'styles.tb900.css')) && existsSync(path.join(ROOT, 'sw.tb900.js')), 'the old named style or worker is missing from the root');
  assert.ok(!existsSync(path.join(ROOT, 'styles.tb901.css')) && !existsSync(path.join(ROOT, 'sw.tb901.js')), 'the new named style or worker stayed in the root');
  assert.equal(readFileSync(path.join(ROOT, 'sites.manifest.json'), 'utf8'), JSON.stringify({ marker: 'tb900' }), 'the old manifest was not restored');
  index = readIndex(STORE);
  assert.equal(index.lastRollback.to, 'tb900');
  assert.equal(index.lastRollback.from, 'tb901');
  assert.equal(index.history[0].action, 'rollback');
  console.log('one-step rollback restored tb900 from tb901: public, Worker, root shell, photos and manifest');

  /* The same default command returns to the newest saved build (roll forward). */
  const forward = restoreRelease(ROOT, { store: STORE });
  assert.equal(forward.build, 'tb901');
  assert.equal(forward.from, 'tb900');
  assert.equal(currentBuild(ROOT), 'tb901');
  assert.ok(existsSync(path.join(ROOT, 'js', 'app.tb901.bundle.js')) && !existsSync(path.join(ROOT, 'js', 'app.tb900.bundle.js')), 'roll forward did not restore the tb901 root files');
  console.log('the default command returned to the newest saved build tb901');

  /* Explicit --to picks a named build through the command line. */
  let cli = runCli(['rollback', '--to', 'tb900', '--root', ROOT, '--store', STORE]);
  assert.equal(cli.status, 0, `explicit rollback CLI failed: ${cli.stderr}`);
  assert.match(cli.stdout, /Restored build tb900 \(from tb901\)/);
  assert.equal(currentBuild(ROOT), 'tb900');

  /* A damaged snapshot is refused before anything is replaced. */
  writeFileSync(path.join(STORE, 'tb901', 'dist', 'worker.js'), '// damaged worker');
  assert.throws(() => restoreRelease(ROOT, { store: STORE, to: 'tb901' }), /checksum/i);
  assert.equal(currentBuild(ROOT), 'tb900', 'a refused restore changed the current build');
  assert.match(readFileSync(path.join(ROOT, 'dist', 'worker.js'), 'utf8'), /worker tb900/, 'a refused restore changed the live Worker');
  console.log('a damaged snapshot failed its checksum and was refused before any file changed');

  /* A root page that does not match public/ is refused on save. */
  put(ROOT, 'index.html', '<script src="js/app.tb904.bundle.js"></script>');
  assert.throws(() => saveRelease(ROOT, { store: STORE }), /root page is tb904 but public\/ is tb900/);
  assert.ok(!readIndex(STORE).builds.some((row) => row.build === 'tb904'), 'a mismatched build was saved');
  console.log('a root page that does not match public/ was refused on save');

  /* The last three snapshots are kept; older ones are pruned. */
  makeBuild(ROOT, 'tb902');
  saveRelease(ROOT, { store: STORE, now: new Date('2026-12-29T20:20:00Z') });
  makeBuild(ROOT, 'tb903');
  saveRelease(ROOT, { store: STORE, now: new Date('2026-12-29T20:25:00Z') });
  index = readIndex(STORE);
  assert.deepEqual(index.builds.map((row) => row.build), ['tb903', 'tb902', 'tb901'], 'the saved list did not keep the newest three');
  assert.ok(existsSync(path.join(STORE, 'tb901')), 'the third-newest snapshot was removed too soon');
  assert.ok(!existsSync(path.join(STORE, 'tb900')), 'the fourth-newest snapshot was not pruned');
  console.log('only the last three snapshots are kept');

  /* The command line, with no --to, restores in one step. */
  cli = runCli(['rollback', '--root', ROOT, '--store', STORE]);
  assert.equal(cli.status, 0, `rollback CLI failed: ${cli.stderr}`);
  assert.match(cli.stdout, /Restored build tb902 \(from tb903\)/);
  assert.equal(currentBuild(ROOT), 'tb902');
  cli = runCli(['status', '--root', ROOT, '--store', STORE]);
  assert.equal(cli.status, 0, `status CLI failed: ${cli.stderr}`);
  assert.match(cli.stdout, /Current build: tb902/);
  assert.match(cli.stdout, /Saved tb903/);
  assert.match(cli.stdout, /Last switch: tb903 -> tb902/);
  console.log('the rollback command restores files in one step and status shows the saved builds and last switch');
} finally {
  rmSync(TMP, { recursive: true, force: true });
}

console.log('rollback check passed: save, one-step restore, roll forward, checksum refusal, pruning and status');
