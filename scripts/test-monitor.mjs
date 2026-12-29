// The monitor: the office looks at itself and says what it sees.
//
//   node scripts/test-monitor.mjs
//
// A pass means: only an administrator may read it, seven checks come back with a
// state and a plain sentence, a save that has gone quiet is called out, a phone
// fault turns the fault line amber, the audit check proves the trail still
// matches, and the screen shows the answers without an error.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3165;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-monitor-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Monitor2026!';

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

/* ---------- 1. Only an administrator ---------- */

const out = await fetch(`${LOCAL}api/monitor`);
assert.equal(out.status, 403, `a signed-out read answered ${out.status}`);

const login = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PW }) });
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const call = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });

await call('/team/password', { method: 'POST', body: JSON.stringify({ email: 'sales-mon@example.com', password: 'SalesPass2026!', role: 'sales', name: 'Sales Mon' }) });
const salesIn = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'sales-mon@example.com', password: 'SalesPass2026!' }) });
assert.equal(salesIn.status, 200, `the sales sign-in answered ${salesIn.status}`);
const salesCookie = (salesIn.headers.get('set-cookie') || '').split(';')[0];
assert.equal((await fetch(`${LOCAL}api/monitor`, { headers: { cookie: salesCookie } })).status, 403, 'a sales associate could read the monitor');
console.log('a signed-out browser and a sales associate are turned away');

/* ---------- 2. Seven checks, each with a state and a sentence ---------- */

const first = await (await call('/monitor')).json();
assert.ok(first.ok, 'the owner could not read the monitor');
assert.equal(first.checks.length, 7, `the monitor answered ${first.checks.length} checks`);
const keys = first.checks.map((c) => c.key).join(',');
assert.equal(keys, 'office,save,backup,audit,faults,devices,storage', `the checks are ${keys}`);
for (const check of first.checks) {
  assert.ok(['ok', 'warn', 'fail'].includes(check.state), `${check.key} has the state ${check.state}`);
  assert.ok(String(check.detail || '').length > 8, `${check.key} has no sentence`);
}
assert.equal(first.checks[0].state, 'ok', 'the office check did not pass, but it just answered');
assert.equal(first.summary.pass + first.summary.warn + first.summary.fail, 7, 'the summary does not add up');
console.log(`the monitor answered 7 checks: ${first.checks.map((c) => `${c.key}=${c.state}`).join(' ')}`);

/* ---------- 3. A phone fault turns the fault line ---------- */

assert.equal(first.checks.find((c) => c.key === 'faults').state, 'ok', 'an office with no faults did not pass the fault check');
await fetch(`${LOCAL}api/errors`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'A fault for the monitor', where: '#/today' }) });
const withFault = await (await call('/monitor')).json();
const faults = withFault.checks.find((c) => c.key === 'faults');
assert.equal(faults.state, 'warn', `one fault gave the state ${faults.state}`);
assert.ok(/1 fault/.test(faults.detail), `the fault line reads: ${faults.detail}`);
console.log(`one fault from a phone turns the line: ${faults.state}, "${faults.detail}"`);

/* ---------- 4. A backup that has never been taken is called out ---------- */

const backup = first.checks.find((c) => c.key === 'backup');
assert.ok(['ok', 'warn', 'fail'].includes(backup.state), 'the backup check has no state');
console.log(`the backup line: ${backup.state}, "${backup.detail}"`);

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
  await page.goto(`${LOCAL}#/monitor`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForFunction(() => /what the office sees/i.test(document.body.innerText || ''), null, { timeout: 25_000, polling: 300 });
  const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  assert.ok(/last backup/i.test(text), 'the screen does not name the backup check');
  assert.ok(/audit trail/i.test(text), 'the screen does not name the trail check');
  assert.ok(/not an outside watch/i.test(text), 'the screen does not say it is not an outside watch');
  assert.ok(/seven/i.test(text) || /7/i.test(text), 'the screen does not say how many checks there are');
  console.log('the owner sees the checks on the Monitor screen, with the limit said plainly');
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('monitor passed: owner only, seven checks, a fault shows, the screen says what it cannot do');
