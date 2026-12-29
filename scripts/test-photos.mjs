// A phone picture leaves the office record: it is saved as its own file and the
// record keeps only its address, which every image tag can still open.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3413;
const ROOT = `http://127.0.0.1:${PORT}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-photos-'));
const FILE = path.join(DIR, 'store.json');
const OWNER = 'owner@example.com';
const PASSWORD = 'PhotoTest2026';
const PICTURE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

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
  return { status: res.status, headers: res.headers, res };
};

try {
  await ready();
  const login = await call('POST', '/api/login', { email: OWNER, password: PASSWORD });
  assert.equal(login.status, 200, 'The owner could not sign in.');
  assert.ok(cookie, 'The sign-in did not set a session cookie.');

  const state = await call('GET', '/api/state');
  const read = async () => (await (await call('GET', '/api/state')).res.json()).data;

  const workspace = (await read()) || {};
  workspace.tradesbook = {
    workOrders: [{ id: 'JOB-1', address: '12 Pine St', reports: [{ at: '2026-12-06T10:00:00.000Z', photosData: [PICTURE] }] }],
  };
  const saved = await (await call('PUT', '/api/state', { data: workspace, baseRev: (await (await call('GET', '/api/state')).res.json()).rev })).res.json();
  assert.equal(saved.ok, true, `The save failed: ${JSON.stringify(saved)}`);
  console.log('a photo is sent with the progress report');

  const data = await read();
  const address = data?.tradesbook?.workOrders?.[0]?.reports?.[0]?.photosData?.[0];
  assert.ok(/^\/api\/photo\/p-[a-f0-9]{24}\.png$/.test(String(address)), `The record kept ${address}`);
  console.log(`the record keeps the address of the picture (${address})`);

  const onDisk = JSON.stringify(JSON.parse(fs.readFileSync(FILE, 'utf8')));
  assert.equal(onDisk.includes('base64,'), false, 'The picture is still inside the office record.');
  const files = fs.existsSync(path.join(DIR, 'photos')) ? fs.readdirSync(path.join(DIR, 'photos')) : [];
  assert.equal(files.length, 1, `Expected one photo file, found ${files.length}.`);
  console.log('the picture is saved as its own file');

  const photo = await fetch(`${ROOT}${address}`);
  assert.equal(photo.status, 200, `The picture could not be opened (${photo.status}).`);
  assert.match(photo.headers.get('content-type') || '', /^image\/png/);
  const bytes = new Uint8Array(await photo.arrayBuffer());
  assert.ok(bytes.length > 50, 'The picture came back empty.');
  console.log('the picture opens by its address');

  const missing = await fetch(`${ROOT}/api/photo/p-000000000000000000000000.png`);
  assert.equal(missing.status, 404, 'A missing picture should not open.');
  const bad = await fetch(`${ROOT}/api/photo/..%2F..%2Fstore.json`);
  assert.equal(bad.status, 404, 'A made-up address must not open the record.');
  console.log('only real pictures open, and nothing else does');

  console.log(`Photo check passed on ${ROOT}`);
} finally {
  server.kill();
  await sleep(200);
  fs.rmSync(DIR, { recursive: true, force: true });
}
