// Two staff editing two different jobs both save cleanly; two staff editing the
// same job clash on that job only. Runs a real server on its own data file.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3415;
const ROOT = `http://127.0.0.1:${PORT}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-jobs-'));
const FILE = path.join(DIR, 'store.json');
const OWNER = 'owner@example.com';
const PASSWORD = 'JobTableTest2026';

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

const login = async () => {
  const res = await fetch(`${ROOT}/api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: OWNER, password: PASSWORD }),
  });
  assert.equal(res.status, 200, 'The owner could not sign in.');
  const jar = (res.headers.getSetCookie?.() || [])[0];
  assert.ok(jar, 'The sign-in did not set a cookie.');
  return jar.split(';')[0];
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
  assert.equal(out.status, 200, `The workspace could not be read: ${JSON.stringify(out.data)}`);
  return out.data;
};

const save = async (cookie, workspace, baseRev) => call(cookie, 'PUT', '/api/state', { data: workspace, baseRev });

const job = (id, note) => ({ id, address: '1 Pine St', city: 'Edmonton', note });
const notes = (data) => Object.fromEntries((data.roofing?.workOrders || []).map((w) => [w.id, w.note]));

try {
  await ready();
  const A = await login();
  const B = await login();

  const first = await state(A);
  const workspace = {
    customers: [{ id: 'CUS-1', name: 'Dana Whitfield', email: 'dana@example.com' }],
    invoices: [{ id: 'INV-1', total: 1200 }],
    roofing: { workOrders: [job('JOB-1', 'first'), job('JOB-2', 'first')] },
  };
  const seeded = await save(A, workspace, first.rev);
  assert.equal(seeded.status, 200, `The first save failed: ${JSON.stringify(seeded.data)}`);
  const afterSeed = await state(A);
  assert.equal(notes(afterSeed.data)['JOB-1'], 'first', 'The first job did not save.');
  console.log('jobs, customers and invoices are saved');

  const doc = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  assert.equal((doc.workspace.roofing?.workOrders || []).length, 0, 'The office record still holds the jobs.');
  assert.equal((doc.workspace.customers || []).length, 0, 'The office record still holds the customers.');
  const rowFiles = (type) => (fs.existsSync(path.join(DIR, 'rows', type)) ? fs.readdirSync(path.join(DIR, 'rows', type)) : []);
  assert.equal(rowFiles('workOrders').length, 2, 'The jobs are not rows of their own.');
  assert.equal(rowFiles('customers').length, 1, 'The customer is not a row of its own.');
  assert.equal(rowFiles('invoices').length, 1, 'The invoice is not a row of its own.');
  console.log('they live in rows of their own, not the record');

  const rev1 = afterSeed.rev;
  const aCopy = JSON.parse(JSON.stringify(afterSeed.data));
  aCopy.roofing.workOrders.find((w) => w.id === 'JOB-1').note = 'by A';
  const aSaved = await save(A, aCopy, rev1);
  assert.equal(aSaved.status, 200, `A's save failed: ${JSON.stringify(aSaved.data)}`);

  const bCopy = JSON.parse(JSON.stringify(afterSeed.data));
  bCopy.roofing.workOrders.find((w) => w.id === 'JOB-2').note = 'by B';
  const bSaved = await save(B, bCopy, rev1);
  assert.equal(bSaved.status, 200, `B's save was refused: ${JSON.stringify(bSaved.data)}`);
  console.log('two staff on two different jobs both save');

  const both = await state(A);
  assert.deepEqual(notes(both.data), { 'JOB-1': 'by A', 'JOB-2': 'by B' }, `The two changes did not both survive: ${JSON.stringify(notes(both.data))}`);
  console.log('both changes are kept');

  const bAgain = JSON.parse(JSON.stringify(afterSeed.data));
  bAgain.roofing.workOrders.find((w) => w.id === 'JOB-1').note = 'by B too';
  const clash = await save(B, bAgain, rev1);
  const clashRows = Array.isArray(clash.data.conflicts) ? clash.data.conflicts : [];
  assert.equal(clash.status, 200, `The same job did not answer as a kept conflict: ${JSON.stringify(clash.data)}`);
  assert.ok(clashRows.some((one) => one.collection === 'workOrders' && one.id === 'JOB-1'), `The clash does not name the job: ${JSON.stringify(clashRows)}`);
  const stillA = await state(A);
  assert.equal(notes(stillA.data)['JOB-1'], 'by A', 'A\'s job was overwritten by the clash.');
  console.log('two staff on the same job clash on that job only');

  const cut = JSON.parse(JSON.stringify(stillA.data));
  cut.roofing.workOrders = cut.roofing.workOrders.filter((w) => w.id !== 'JOB-2');
  const removed = await save(A, cut, stillA.rev);
  assert.equal(removed.status, 200, `Deleting a job failed: ${JSON.stringify(removed.data)}`);
  const gone = await state(A);
  assert.equal(notes(gone.data)['JOB-2'], undefined, 'The deleted job is still on the page.');
  assert.equal(rowFiles('workOrders').length, 1, 'The deleted job still has its row.');
  console.log('deleting a job removes its row');

  const now = await call(A, 'POST', '/api/backups/now', {});
  assert.equal(now.status, 200, `A backup failed: ${JSON.stringify(now.data)}`);
  const edit = JSON.parse(JSON.stringify(gone.data));
  edit.roofing.workOrders.find((w) => w.id === 'JOB-1').note = 'later';
  const edited = await save(A, edit, gone.rev);
  assert.equal(edited.status, 200, 'The later edit failed.');
  const restored = await call(A, 'POST', '/api/backups/restore', { key: now.data.key });
  console.log('restore', JSON.stringify(restored.data));
  assert.equal(restored.status, 200, `The restore failed: ${JSON.stringify(restored.data)}`);
  const back = await state(A);
  assert.equal(notes(back.data)['JOB-1'], 'by A', `The restore did not bring the job back: ${notes(back.data)['JOB-1']}`);
  console.log('a backup restores the jobs as well as the rest');

  console.log(`Job tables check passed on ${ROOT}`);
} finally {
  server.kill();
  await sleep(200);
  fs.rmSync(DIR, { recursive: true, force: true });
}
