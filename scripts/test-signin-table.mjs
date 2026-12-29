// Signing in writes one small row, not the whole office record. Older sign-ins
// that still live in the record keep working, so the app stays live during the
// move.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 3414;
const ROOT = `http://127.0.0.1:${PORT}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-signin-'));
const FILE = path.join(DIR, 'store.json');
const OWNER = 'owner@example.com';
const PASSWORD = 'SignInTest2026';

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

const record = () => JSON.parse(fs.readFileSync(FILE, 'utf8'));
const rows = () => (fs.existsSync(path.join(DIR, 'sessions')) ? fs.readdirSync(path.join(DIR, 'sessions')) : []);

try {
  await ready();
  assert.equal(rows().length, 0, 'There should be no sign-ins before anyone signs in.');

  const login = await call('POST', '/api/login', { email: OWNER, password: PASSWORD });
  assert.equal(login.status, 200, `The owner could not sign in: ${JSON.stringify(login.data)}`);
  assert.ok(cookie, 'The sign-in did not set a session cookie.');
  const sid = cookie.split('=')[1];
  const after = record();
  assert.equal(rows().length, 1, `Expected one sign-in row, found ${rows().length}.`);
  assert.ok(rows()[0].startsWith(sid.slice(0, 12)), 'The sign-in row is not named after the cookie.');
  assert.equal(Object.keys(after.sessions || {}).length, 0, 'The office record still holds the sign-in.');
  console.log('a sign-in is a row of its own, not the office record');

  const state = await call('GET', '/api/state');
  assert.equal(state.status, 200, 'The row sign-in does not open the office.');
  console.log('the row sign-in opens the office');

  /* An older sign-in still in the record must keep working while it lives out
     its week. */
  const legacy = 'a'.repeat(48);
  const doc = record();
  doc.sessions = { [legacy]: { email: OWNER, at: new Date().toISOString() } };
  fs.writeFileSync(FILE, JSON.stringify(doc));
  const old = await fetch(`${ROOT}/api/state`, { headers: { cookie: `tsf_sid=${legacy}` } });
  assert.equal(old.status, 200, 'An older sign-in in the record stopped working.');
  console.log('an older sign-in in the record still works');

  const out = await call('POST', '/api/logout');
  assert.equal(out.status, 200, 'Signing out failed.');
  assert.equal(rows().length, 0, 'The sign-in row was not removed on the way out.');
  const closed = await fetch(`${ROOT}/api/state`, { headers: { cookie } });
  assert.equal(closed.status, 401, 'The old cookie still opens the office after signing out.');
  console.log('signing out removes the row');

  console.log(`Sign-in table check passed on ${ROOT}`);
} finally {
  server.kill();
  await sleep(200);
  fs.rmSync(DIR, { recursive: true, force: true });
}
