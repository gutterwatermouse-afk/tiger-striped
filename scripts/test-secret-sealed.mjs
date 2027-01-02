// The two-factor secret is sealed, not written in the clear.
//
//   node scripts/test-secret-sealed.mjs
//
// A pass means: the office record holds no readable two-factor secret, the code
// still works with the key that sealed it, and a copy of the record with a
// different key makes no code at all.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { totpCode } from '../shared/totp.js';

const PORT = 3139;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-sealed-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'SealedSecret2026!';
const KEY = 'test-key-one-2026';
const OTHER_KEY = 'test-key-two-2026';

let server = null;
const start = async (key) => {
  server = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, TSF_SECRET_KEY: key, RESEND_API_KEY: '' },
    stdio: 'ignore',
  });
  for (let i = 0; i < 80; i += 1) {
    try {
      if ((await fetch(`${LOCAL}api/health`)).ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('the office did not start');
};
const stop = async () => {
  if (!server) return;
  server.kill('SIGTERM');
  server = null;
  await sleep(600);
};
process.on('exit', () => {
  try { server?.kill('SIGTERM'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
});

/* A sign-in that asks for a code sets a pending cookie and clears the session
   cookie, so every cookie on the answer is kept, not only the first. */
const cookiesOf = (answer) => ((answer.headers.get('set-cookie') || '').match(/tsf_[a-z0-9]+=[^;,\s]+/gi) || []).join('; ');
const post = (path, body, cookie) => fetch(`${LOCAL}api${path}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
  body: JSON.stringify(body),
});

await start(KEY);

const login = await post('/login', { email: OWNER, password: PASSWORD });
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = cookiesOf(login);

/* ---------- 1. Set the code up ---------- */

const started = await post('/2fa/start', {}, cookie);
assert.equal(started.status, 200, `the code setup answered ${started.status}`);
const { secret } = await started.json();
assert.ok(secret && secret.length >= 16, 'the office did not hand over a secret');
const confirmed = await post('/2fa/confirm', { code: await totpCode(secret) }, cookie);
assert.equal(confirmed.status, 200, `the code confirmation answered ${confirmed.status}`);
console.log('the code is set up');

/* ---------- 2. The record holds no readable secret ---------- */

const raw = readFileSync(DATA, 'utf8');
assert.ok(!raw.includes(secret), 'the two-factor secret is written in the clear in the office record');
const stored = JSON.parse(raw);
const user = stored.users[OWNER];
assert.ok(user?.totpSecret, 'the record holds no two-factor secret at all');
assert.ok(String(user.totpSecret).startsWith('enc:v1:'), `the secret is stored as ${String(user.totpSecret).slice(0, 12)}..., not sealed`);
assert.ok(!raw.includes('totpPending') || !/"totpPending":"[A-Z2-7]{16}/.test(raw), 'a pending secret is written in the clear');
console.log(`the record holds the secret sealed (${String(user.totpSecret).slice(0, 16)}...), not in the clear`);

/* ---------- 3. The code still works with the key ---------- */

const again = await post('/login', { email: OWNER, password: PASSWORD });
const againBody = await again.json();
assert.equal(againBody.twoFactor, true, 'the sign-in did not ask for a code');
/* The sign-in that asks for a code hands back a short pending reference, and the
   code goes in with it. */
const opened = await post('/login/2fa', { pending: againBody.pending, code: await totpCode(secret) });
assert.equal(opened.status, 200, `the code was answered ${opened.status}: ${await opened.clone().text()}`);
console.log('the code still opens the office with the key that sealed it');

/* ---------- 3b. A plain-text secret from before the key is sealed on the next code ---------- */

await stop();
const legacy = JSON.parse(readFileSync(DATA, 'utf8'));
legacy.users[OWNER].totpSecret = secret;
writeFileSync(DATA, JSON.stringify(legacy));
assert.ok(readFileSync(DATA, 'utf8').includes(secret), 'the test could not seed a plain-text secret');
await start(KEY);
const oldLogin = await post('/login', { email: OWNER, password: PASSWORD });
const oldBody = await oldLogin.json();
assert.equal(oldBody.twoFactor, true, 'the legacy sign-in did not ask for a code');
const oldOpen = await post('/login/2fa', { pending: oldBody.pending, code: await totpCode(secret) });
assert.equal(oldOpen.status, 200, `the legacy code was answered ${oldOpen.status}`);
const resealedRaw = readFileSync(DATA, 'utf8');
const resealedUser = JSON.parse(resealedRaw).users[OWNER];
assert.ok(String(resealedUser.totpSecret).startsWith('enc:v1:'), 'the plain-text secret was not sealed after the code was accepted');
assert.ok(!resealedRaw.includes(secret), 'the plain-text secret is still in the record after resealing');
console.log('a plain-text secret from before the key is sealed after the next correct code');

/* ---------- 4. A copy with another key makes no code ---------- */

await stop();
await start(OTHER_KEY);
const stranger = await post('/login', { email: OWNER, password: PASSWORD });
const strangerBody = await stranger.json();
assert.equal(strangerBody.twoFactor, true, 'the sign-in did not ask for a code');
const refused = await post('/login/2fa', { pending: strangerBody.pending, code: await totpCode(secret) });
assert.equal(refused.status, 401, `a code under another key was answered ${refused.status}, not refused`);
console.log('a copy of the record with another key makes no code');

await stop();
rmSync(DIR, { recursive: true, force: true });
console.log('secret sealed passed: no readable secret in the record, the key opens it, another key does not');
