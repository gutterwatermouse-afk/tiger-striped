// The public status page: four checks and one line, readable without a password.
//
//   node scripts/test-status.mjs
//
// A pass means: a signed-out browser can read it, it holds four checks and no
// customer detail, only an administrator can set the line, the line shows on the
// page with its time, clearing it puts the page back to All good, and the page
// opens for a signed-out visitor in a real browser.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3166;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-status-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Status2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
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

/* ---------- 1. Anyone may read it, and it holds nothing private ---------- */

const open = await fetch(`${LOCAL}api/status`);
assert.equal(open.status, 200, `a signed-out read answered ${open.status}`);
const page = await open.json();
assert.ok(page.ok, 'the status page did not answer');
assert.equal(page.checks.length, 4, `the page holds ${page.checks.length} checks`);
assert.equal(page.checks.map((c) => c.key).join(','), 'office,save,backup,trail', 'the checks are not the four public ones');
/* The fourth check says the record of changes is whole, and holds no line. */
assert.ok(['ok', 'warn', 'fail'].includes(page.checks.find((c) => c.key === 'trail').state), 'the record check has no state');
/* A fresh office has no copy yet, so the page must not say All good: it says
   worth a look, and the backup line says why. */
assert.equal(page.state, 'warn', `an office with no copy reads ${page.state}`);
assert.equal(page.checks.find((c) => c.key === 'backup').state, 'fail', 'an office with no copy passed the backup check');
const raw = JSON.stringify(page);
assert.ok(!/customer|invoice|address|@example/i.test(raw), `the page holds something private: ${raw.slice(0, 200)}`);
console.log(`a signed-out browser reads the page: ${page.state}, ${page.checks.length} checks`);

/* ---------- 2. Only an administrator may set the line ---------- */

const signedOutWrite = await fetch(`${LOCAL}api/status`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ note: 'Down for a fix' }) });
assert.equal(signedOutWrite.status, 403, `a signed-out write answered ${signedOutWrite.status}`);

const login = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PW }) });
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const call = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });

await call('/team/password', { method: 'POST', body: JSON.stringify({ email: 'sales-st@example.com', password: 'SalesPass2026!', role: 'sales', name: 'Sales St' }) });
const salesIn = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'sales-st@example.com', password: 'SalesPass2026!' }) });
assert.equal(salesIn.status, 200, `the sales sign-in answered ${salesIn.status}`);
const salesCookie = (salesIn.headers.get('set-cookie') || '').split(';')[0];
const salesWrite = await fetch(`${LOCAL}api/status`, { method: 'POST', headers: { cookie: salesCookie, 'content-type': 'application/json' }, body: JSON.stringify({ note: 'Sales wrote this' }) });
assert.equal(salesWrite.status, 403, `a sales write answered ${salesWrite.status}`);
console.log('a signed-out browser and a sales associate cannot set the line');

/* ---------- 3. The line, and clearing it ---------- */

const set = await call('/status', { method: 'POST', body: JSON.stringify({ note: 'Work orders are slow. We are on it.' }) });
assert.equal(set.status, 200, `setting the line answered ${set.status}`);
const withNote = await (await fetch(`${LOCAL}api/status`)).json();
assert.equal(withNote.state, 'fault', `with a line the page reads ${withNote.state}`);
assert.equal(withNote.note, 'Work orders are slow. We are on it.', `the line reads ${withNote.note}`);
assert.ok(withNote.noteAt, 'the line has no time');
assert.equal(withNote.noteBy, OWNER, `the line names ${withNote.noteBy}`);
console.log(`the owner sets the line: "${withNote.note}" at ${withNote.noteAt}`);

const cleared = await call('/status', { method: 'POST', body: JSON.stringify({ note: '' }) });
assert.equal(cleared.status, 200, `clearing the line answered ${cleared.status}`);
const afterClear = await (await fetch(`${LOCAL}api/status`)).json();
assert.notEqual(afterClear.state, 'fault', `after clearing the page still reads ${afterClear.state}`);
assert.equal(afterClear.note, '', 'the line stayed after it was cleared');
console.log('clearing the line takes the fault off the page');

/* The office is saved once and a copy is taken, and the page may say All good. */
const stateNow = await (await call('/state')).json();
const saved = await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: stateNow.rev, data: stateNow.data }) });
assert.equal(saved.status, 200, `the save answered ${saved.status}`);
const backed = await call('/backups/now', { method: 'POST' });
assert.equal(backed.status, 200, `the backup answered ${backed.status}`);
const healthy = await (await fetch(`${LOCAL}api/status`)).json();
assert.equal(healthy.state, 'good', `with a copy the page reads ${healthy.state}`);
assert.equal(healthy.checks.find((c) => c.key === 'backup').state, 'ok', 'the backup check did not pass after a copy');
console.log('with a copy taken, the page reads All good');

/* ---------- 4. The page, signed out, in a browser ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (err) => errors.push(err.message));
  await p.goto(`${LOCAL}#/status`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await p.waitForFunction(() => /all good/i.test(document.body.innerText || ''), null, { timeout: 25_000, polling: 300 });
  const text = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  assert.ok(/records are being saved/i.test(text), 'the page does not name the save check');
  assert.ok(/a copy is kept/i.test(text), 'the page does not name the backup check');
  assert.ok(/comes from the office/i.test(text), 'the page does not say it comes from the office');
  await p.screenshot({ path: '/workspace/chats/11def5cfb73f3079de4de7e6/files/phone-status.png' });
  console.log('a signed-out visitor reads the page in a browser, with the limit said plainly');

  /* The line, as a customer would see it. */
  await call('/status', { method: 'POST', body: JSON.stringify({ note: 'Work orders are slow. We are on it.' }) });
  /* The page is already open on this address, so it is reloaded, not sent to the
     same address again: a hash-only move does not fetch anything. */
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => /a fault is being fixed/i.test(document.body.innerText || ''), null, { timeout: 25_000, polling: 300 });
  const faultText = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  assert.ok(/work orders are slow/i.test(faultText), 'the line is not on the page');
  await p.screenshot({ path: '/workspace/chats/11def5cfb73f3079de4de7e6/files/phone-status-fault.png' });
  console.log('the line shows on the page, in the owner\'s words');
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('status page passed: public, four checks, one line, nothing private');
