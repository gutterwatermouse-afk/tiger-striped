// The incident plan: who checks, who writes to the customer, when the public page
// says a fault is being fixed, and the one promise the office makes.
//
//   node scripts/test-incident.mjs
//
// A pass means: the plan is closed to anyone who is not an administrator, a plan
// with a missing name or promise is refused, a good plan is saved and read back,
// the promise shows on the public status page, and the screen shows the promise,
// the six steps and the rule for the fault line.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3168;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-incident-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Incident2026!';
const PROMISE = 'We answer within one hour on a working day.';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: `${DIR}/store.json`, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}api/health`)).ok) break; } catch {}
  await sleep(250);
}

/* ---------- 1. Closed to everyone else ---------- */

const closed = await fetch(`${LOCAL}api/incident`);
assert.equal(closed.status, 403, `a signed-out read of the plan answered ${closed.status}`);
console.log('a signed-out read of the plan is turned away');

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: OWNER_PW }),
});
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const call = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });

/* ---------- 2. A half-written plan is refused ---------- */

const empty = await call('/incident', { method: 'POST', body: JSON.stringify({ onCall: OWNER, writer: '', promise: PROMISE }) });
assert.equal(empty.status, 400, `a plan with no writer answered ${empty.status}`);
const noPromise = await call('/incident', { method: 'POST', body: JSON.stringify({ onCall: OWNER, writer: OWNER, promise: '  ' }) });
assert.equal(noPromise.status, 400, `a plan with no promise answered ${noPromise.status}`);
console.log('a plan with a missing name or promise is refused');

/* ---------- 3. A good plan is saved and read back ---------- */

const saved = await call('/incident', { method: 'POST', body: JSON.stringify({ onCall: OWNER, writer: 'desk@tigerstriped.ca', promise: PROMISE }) });
assert.equal(saved.status, 200, `the save answered ${saved.status}`);
const read = await (await call('/incident')).json();
assert.equal(read.plan.onCall, OWNER, `the plan reads ${read.plan.onCall}`);
assert.equal(read.plan.writer, 'desk@tigerstriped.ca', `the writer reads ${read.plan.writer}`);
assert.equal(read.plan.promise, PROMISE, `the promise reads ${read.plan.promise}`);
assert.ok(read.plan.at, 'the plan holds no time');
console.log(`the plan is saved: ${read.plan.onCall} checks, ${read.plan.writer} writes, promise "${read.plan.promise}"`);

/* ---------- 4. The promise is public, through the status page ---------- */

const status = await (await fetch(`${LOCAL}api/status`)).json();
assert.equal(status.promise, PROMISE, `the public status page shows the promise as "${status.promise}"`);
assert.ok(!JSON.stringify(status).includes('desk@tigerstriped.ca'), 'the public status page holds the writer name');
console.log('the promise is on the public status page, and the names are not');

/* ---------- 5. The screen ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });

  await page.goto(`${LOCAL}#/incident`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#inc-promise', { timeout: 20_000 });
  await page.waitForFunction((want) => document.getElementById('inc-promise')?.value === want, PROMISE, { timeout: 20_000 });
  /* The card heads are drawn in capitals by the stylesheet, so the words are
     compared without case. */
  const text = (await page.evaluate(() => document.querySelector('#app').innerText.replace(/\s+/g, ' '))).toLowerCase();
  for (const must of ['the promise', 'who does what', 'a fault is being fixed', 'the six steps, in order', 'notice', 'say it in public', 'write to the people affected', 'fix it', 'say it is fixed', 'write what happened']) {
    assert.ok(text.includes(must), `the screen does not show "${must}"`);
  }
  assert.ok(text.includes(PROMISE.toLowerCase()), 'the screen does not show the promise');
  console.log('the screen shows the promise, who does what, the fault rule and the six steps');

  /* The plan is read when the screen opens, and that read redraws the page. The new
     line and the press are set in one go, so a redraw cannot put the old line back. */
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    document.getElementById('inc-promise').value = 'We answer within two hours on a working day.';
    document.querySelector('[data-action="incident-save"]')?.click();
  });
  await page.waitForFunction(() => document.querySelector('#app').innerText.includes('We answer within two hours on a working day.'), null, { timeout: 20_000 });
  const after = await (await call('/incident')).json();
  assert.equal(after.plan.promise, 'We answer within two hours on a working day.', `the office holds "${after.plan.promise}"`);
  console.log('a new promise is saved from the screen, and the office holds it');

  await page.goto(`${LOCAL}#/status`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForFunction(() => document.querySelector('#app').innerText.includes('Our promise:'), null, { timeout: 20_000 });
  const publicText = await page.evaluate(() => document.querySelector('#app').innerText.replace(/\s+/g, ' '));
  assert.ok(publicText.includes('Our promise: We answer within two hours on a working day.'), `the status page reads: ${publicText.slice(0, 300)}`);
  console.log('the status page shows the new promise');

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('incident plan passed: admin only, names and promise saved, promise public, six steps on the screen');
