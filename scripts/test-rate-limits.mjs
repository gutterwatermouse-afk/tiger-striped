// Rate limits on every door: a caller that goes over budget gets 429 with
// Retry-After and a plain message, and other doors and other accounts stay open.
//
//   node scripts/test-rate-limits.mjs
//
// A pass means: 120 empty fault reports from one address are all refused as bad
// input, the 121st gets 429; a signed-out office read stops at 120 a minute;
// the owner gets 60 team calls a minute (one account made, 59 bad password
// changes) and the 61st gets 429; a second signed-in account on the same
// address is not blocked; the owner's read door still opens; and the special
// /api/edge door outside the main handler stops at 300 a minute.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = 3171;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-rate-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'RateLimit2026!';
const SALES = 'rate-sales@example.com';
const SALES_PW = 'SalesRate2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '', TEXTBELT_KEY: 'textbelt_test' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

const cookieOf = (res) => {
  const lines = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get('set-cookie') || ''];
  const line = lines.find((one) => one.startsWith('tsf_sid=')) || lines[0];
  return String(line || '').split(';')[0];
};
const post = (path, body, cookie = '') => fetch(`${LOCAL}api${path}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
  body: JSON.stringify(body),
});
const assertLimited = async (res, what) => {
  const retryHeader = res.headers.get('retry-after');
  assert.equal(res.status, 429, `${what} answered ${res.status}, not 429`);
  assert.ok(retryHeader && Number.isInteger(Number(retryHeader)) && Number(retryHeader) > 0, `${what} has no positive Retry-After: ${retryHeader}`);
  const body = await res.json().catch(() => ({}));
  assert.equal(body.ok, false, `${what} does not say ok:false`);
  assert.ok(/Too many requests\. Try again shortly\./.test(String(body.error || '')), `${what} has no plain message: ${JSON.stringify(body)}`);
  assert.equal(Number(body.retryAfter), Number(retryHeader), `${what} body retryAfter does not match the header`);
};

/* ---------- 1. A public write door: empty fault reports ---------- */

const report = () => post('/errors', { message: '   ' });
for (let i = 0; i < 120; i += 1) {
  const res = await report();
  assert.equal(res.status, 400, `empty fault report ${i + 1} answered ${res.status}, not 400`);
}
await assertLimited(await report(), 'the fault report door after 120 reports');
console.log('the fault report door allows 120 a minute, then answers 429 with Retry-After');
assert.equal((await fetch(`${LOCAL}api/health`)).status, 200, 'the health door closed with the fault report door');
console.log('the health door stays open on its own budget');

/* ---------- 2. A signed-out office route ---------- */

for (let i = 0; i < 120; i += 1) {
  const res = await fetch(`${LOCAL}api/errors`);
  assert.equal(res.status, 403, `signed-out error read ${i + 1} answered ${res.status}, not 403`);
}
await assertLimited(await fetch(`${LOCAL}api/errors`), 'a signed-out office route after 120 tries');
console.log('a signed-out caller to the office stops at 120 a minute, still a 429 not a 403');

/* ---------- 3. Signed-in work is counted by account ---------- */

const ownerLogin = await post('/login', { email: OWNER, password: OWNER_PW });
assert.equal(ownerLogin.status, 200, `owner sign-in answered ${ownerLogin.status}`);
const ownerCookie = cookieOf(ownerLogin);
const madeSales = await post('/team/password', { email: SALES, password: SALES_PW, role: 'sales', name: 'Rate Sales' }, ownerCookie);
assert.equal(madeSales.status, 200, `creating the second account answered ${madeSales.status}`);

/* Making the second account above spent one of the owner's 60 team slots. */
for (let i = 0; i < 59; i += 1) {
  const res = await post('/team/password', {}, ownerCookie);
  assert.equal(res.status, 400, `bad staff password change ${i + 1} answered ${res.status}, not 400`);
}
await assertLimited(await post('/team/password', {}, ownerCookie), 'the office team door after 60 team calls');
console.log('the office team door allows 60 a minute for the owner (one account made, 59 bad changes), then answers 429');

const salesLogin = await post('/login', { email: SALES, password: SALES_PW });
assert.equal(salesLogin.status, 200, `sales sign-in answered ${salesLogin.status}`);
const salesCookie = cookieOf(salesLogin);
const salesTeam = await post('/team/password', {}, salesCookie);
assert.equal(salesTeam.status, 400, `a second account on the same address was limited too: ${salesTeam.status}`);
console.log('a second account on the same network still has its own budget');

const ownerMe = await fetch(`${LOCAL}api/me`, { headers: { cookie: ownerCookie } });
const ownerMeBody = await ownerMe.json();
assert.equal(ownerMe.status, 200, `the owner read answered ${ownerMe.status}`);
assert.equal(ownerMeBody.signedIn, true, 'the owner read did not know the owner');
console.log('the owner read door stays open while the team write door is full');

/* ---------- 4. A door answered outside the main handler ---------- */

for (let i = 0; i < 300; i += 1) {
  const res = await fetch(`${LOCAL}api/edge`);
  assert.equal(res.status, 200, `edge check ${i + 1} answered ${res.status}, not 200`);
}
await assertLimited(await fetch(`${LOCAL}api/edge`), 'the edge door after 300 checks');
console.log('the edge door outside the main handler allows 300 a minute, then answers 429');

const status = await fetch(`${LOCAL}api/status`);
assert.equal(status.status, 200, `the public status page answered ${status.status} after the other doors filled`);
console.log('the public status page stays open on its own budget');

console.log('rate limit check passed: every tested door stops a flood and other doors and accounts stay open');
stop();
process.exit(0);
