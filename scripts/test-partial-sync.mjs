// A phone sends only the parts of the office that changed, and the server lays
// them over the live office: everything not sent is left exactly as it is.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3416;
const ROOT = `http://127.0.0.1:${PORT}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-partial-'));
const FILE = path.join(DIR, 'store.json');
const OWNER = 'owner@example.com';
const PASSWORD = 'PartialTest2026';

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
      if ((await fetch(`${ROOT}/api/health`)).ok) return;
    } catch (err) {
      /* not listening yet */
    }
    await sleep(300);
  }
  throw new Error(`The test server did not start. ${log.slice(-400)}`);
}

const login = async () => {
  const res = await fetch(`${ROOT}/api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: OWNER, password: PASSWORD }),
  });
  assert.equal(res.status, 200, 'The owner could not sign in.');
  return (res.headers.getSetCookie?.() || [])[0].split(';')[0];
};

const call = async (cookie, method, route, body) => {
  const res = await fetch(`${ROOT}${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), cookie },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
};

const state = async (cookie) => {
  const out = await call(cookie, 'GET', '/api/state');
  assert.equal(out.status, 200, 'The workspace could not be read.');
  return out.data;
};

const job = (id, note) => ({ id, address: '1 Pine St', note });

try {
  await ready();
  const A = await login();
  const B = await login();

  const first = await state(A);
  const full = { customers: [{ id: 'CUS-1', name: 'Dana' }], roofing: { workOrders: [job('JOB-1', 'first'), job('JOB-2', 'first')] }, settings: { brand: 'Tiger' } };
  const seeded = await call(A, 'PUT', '/api/state', { data: full, baseRev: first.rev });
  assert.equal(seeded.status, 200, `The full save failed: ${JSON.stringify(seeded.data)}`);
  const base = await state(A);
  assert.equal(base.data.settings.brand, 'Tiger', 'The settings did not save.');
  console.log('a full save still works');

  const oneJob = (note) => ({ roofing: { workOrders: [job('JOB-1', note), job('JOB-2', 'first')] } });
  const changed = await call(A, 'PUT', '/api/state', { data: oneJob('by A'), baseRev: base.rev, partial: true });
  assert.equal(changed.status, 200, `The partial save failed: ${JSON.stringify(changed.data)}`);
  let now = await state(A);
  assert.equal(now.data.roofing.workOrders[0].note, 'by A', 'The changed job did not save.');
  assert.equal(now.data.settings.brand, 'Tiger', 'A part not sent was changed.');
  assert.equal(now.data.customers[0].name, 'Dana', 'A customer not sent was changed.');
  console.log('only the parts sent are changed, everything else is kept');

  const bCopy = { roofing: { workOrders: [job('JOB-1', 'first'), job('JOB-2', 'by B')] } };
  const bSaved = await call(B, 'PUT', '/api/state', { data: bCopy, baseRev: base.rev, partial: true });
  assert.equal(bSaved.status, 200, `The stale partial save was refused: ${JSON.stringify(bSaved.data)}`);
  now = await state(A);
  const notes = Object.fromEntries(now.data.roofing.workOrders.map((w) => [w.id, w.note]));
  assert.deepEqual(notes, { 'JOB-1': 'by A', 'JOB-2': 'by B' }, `Both changes did not survive: ${JSON.stringify(notes)}`);
  console.log('two staff on two different jobs still both save');

  const settingsOnly = { settings: { brand: 'Tiger Striped' } };
  const sSaved = await call(A, 'PUT', '/api/state', { data: settingsOnly, baseRev: now.rev, partial: true });
  assert.equal(sSaved.status, 200, `The settings partial failed: ${JSON.stringify(sSaved.data)}`);
  now = await state(A);
  assert.equal(now.data.settings.brand, 'Tiger Striped', 'The settings change did not save.');
  assert.equal(now.data.roofing.workOrders.length, 2, 'A part not sent was lost.');
  console.log('a settings change travels on its own');

  const dropped = await call(A, 'PUT', '/api/state', { data: {}, removed: ['settings'], baseRev: now.rev, partial: true });
  assert.equal(dropped.status, 200, `The removal failed: ${JSON.stringify(dropped.data)}`);
  now = await state(A);
  assert.equal(now.data.settings, undefined, 'The removed part is still on the office.');
  assert.equal(now.data.roofing.workOrders.length, 2, 'Removing a part took the jobs with it.');
  console.log('a removed part is removed on its own');

  console.log(`Partial sync check passed on ${ROOT}`);
} finally {
  server.kill();
  await sleep(200);
  fs.rmSync(DIR, { recursive: true, force: true });
}
