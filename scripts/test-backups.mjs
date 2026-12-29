// The office record is backed up beside itself, and a restore brings it back.
// Runs a real server on its own port and data file, so nothing is shared with
// the local preview.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3411;
const ROOT = `http://127.0.0.1:${PORT}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-backups-'));
const FILE = path.join(DIR, 'store.json');
const OWNER = 'owner@example.com';
const PASSWORD = 'BackupTest2026';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: FILE, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
server.stdout.on('data', (chunk) => { log += String(chunk); });
server.stderr.on('data', (chunk) => { log += String(chunk); });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function ready() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`${ROOT}/api/health`);
      if (res.ok) return;
    } catch (err) {
      /* not listening yet */
    }
    await sleep(300);
  }
  throw new Error(`The test server did not start. ${log.slice(-400)}`);
}

let cookie = '';
const call = async (method, route, body) => {
  const res = await fetch(`${ROOT}${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const jars = res.headers.getSetCookie?.() || [];
  if (jars.length) cookie = jars[0].split(';')[0];
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

try {
  await ready();

  const out = await call('POST', '/api/login', { email: OWNER, password: PASSWORD });
  assert.equal(out.status, 200, `The owner could not sign in: ${JSON.stringify(out.data)}`);
  assert.ok(cookie, 'The sign-in did not set a session cookie.');

  let state = await call('GET', '/api/state');
  assert.equal(state.status, 200, 'The workspace could not be read.');

  const first = { marker: 'first copy', customers: [{ name: 'First Copy' }] };
  const saved = await call('PUT', '/api/state', { data: first, baseRev: state.data.rev });
  assert.equal(saved.status, 200, `The first save failed: ${JSON.stringify(saved.data)}`);

  /* A second save in the same hour must not bury the first copy. */
  const second = { marker: 'second copy', customers: [{ name: 'Second Copy' }] };
  const saved2 = await call('PUT', '/api/state', { data: second, baseRev: saved.data.rev });
  assert.equal(saved2.status, 200, `The second save failed: ${JSON.stringify(saved2.data)}`);
  console.log('the office record saves twice');

  const list = await call('GET', '/api/backups');
  assert.equal(list.status, 200, `Backups could not be listed: ${JSON.stringify(list.data)}`);
  const backups = list.data.backups || [];
  assert.ok(backups.length >= 1, 'No backup was taken after the first save.');
  assert.ok(/^[hd]-\d/.test(backups[0].key), `The backup key is named ${backups[0].key}.`);
  console.log(`a copy was kept beside the record (${backups[0].key})`);

  const restored = await call('POST', '/api/backups/restore', { key: backups[0].key });
  assert.equal(restored.status, 200, `The restore failed: ${JSON.stringify(restored.data)}`);
  state = await call('GET', '/api/state');
  assert.equal(state.data.data?.marker, 'first copy', `The restore came back as ${state.data.data?.marker}.`);
  console.log('restoring the copy brings the first save back');

  const now = await call('POST', '/api/backups/now', {});
  assert.equal(now.status, 200, 'A backup on demand failed.');
  assert.ok(now.data.key, 'A backup on demand returned no key.');
  const after = await call('GET', '/api/backups');
  assert.ok(after.data.backups.length >= 1, 'The backup on demand is not listed.');
  const fresh = await call('POST', '/api/backups/restore', { key: now.data.key });
  assert.equal(fresh.status, 200, 'Restoring the backup on demand failed.');
  state = await call('GET', '/api/state');
  assert.equal(state.data.data?.marker, 'first copy', 'The backup on demand did not hold the current record.');
  console.log('a backup on demand is taken and restores');

  const anonymous = await fetch(`${ROOT}/api/backups`);
  assert.equal(anonymous.status, 401, `Backups were readable without a sign-in (${anonymous.status}).`);
  console.log('the backups are closed to anyone not signed in');

  console.log(`Backup check passed on ${ROOT}`);
} finally {
  server.kill();
  await sleep(200);
  fs.rmSync(DIR, { recursive: true, force: true });
}
