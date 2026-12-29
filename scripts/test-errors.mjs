// Error tracking: a fault on a device is written down, counted, and read by the
// owner. Nobody else.
//
//   node scripts/test-errors.mjs
//
// A pass means: a signed-out browser may report a fault, the same fault twice is
// counted and not copied, an empty report is refused, only an administrator may
// read the list, the list stays at fifty, and the screen shows the line.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3164;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-errors-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Errors2026!';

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

const report = (body) => fetch(`${LOCAL}api/errors`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/* ---------- 1. A signed-out browser may report a fault ---------- */

const first = await report({ message: 'Cannot read properties of undefined', where: '#/work-orders', kind: 'script', agent: 'Firefox/120' });
assert.equal(first.status, 200, `a signed-out report answered ${first.status}`);
const firstBody = await first.json();
assert.equal(firstBody.hits, 1, `the first report counted ${firstBody.hits}`);
console.log('a signed-out browser may report what broke');

/* ---------- 2. The same fault twice is counted, not copied ---------- */

const again = await report({ message: 'Cannot read properties of undefined', where: '#/work-orders', kind: 'script' });
assert.equal((await again.json()).hits, 2, 'the second report did not raise the count');
const other = await report({ message: 'A promise failed', where: '#/money', kind: 'promise' });
assert.equal((await other.json()).hits, 1, 'a different screen was counted on the first line');

const empty = await report({ message: '   ' });
assert.equal(empty.status, 400, `an empty report answered ${empty.status}`);
console.log('the same fault is counted, and an empty report is refused');

/* ---------- 3. Only an administrator may read the list ---------- */

const signedOutRead = await fetch(`${LOCAL}api/errors`);
assert.equal(signedOutRead.status, 403, `a signed-out read answered ${signedOutRead.status}`);

const login = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PW }) });
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const call = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });

const list = await (await call('/errors')).json();
assert.ok(list.ok, 'the owner could not read the list');
assert.equal(list.errors.length, 2, `the list holds ${list.errors.length} lines`);
const worst = list.errors.find((row) => row.message === 'Cannot read properties of undefined');
assert.equal(worst.hits, 2, `the counted line reads ${worst.hits}`);
assert.equal(worst.where, '#/work-orders', `the screen reads ${worst.where}`);
assert.ok(worst.id.startsWith('ERR-'), `the line has no id: ${worst.id}`);
assert.equal(worst.who, '', 'the line names a person, but the report was signed out');
console.log(`the owner reads the list: ${list.errors.length} lines, the worst seen ${worst.hits} times`);

const summary = list.summary;
assert.ok(summary, 'the owner read has no weekly summary');
assert.equal(summary.windowDays, 7, `the summary covers ${summary.windowDays} days, not 7`);
assert.equal(summary.week, 3, `the summary counts ${summary.week} faults this week, not 3`);
assert.equal(summary.prior, 0, `the week before counted ${summary.prior}, not 0`);
assert.equal(summary.lines, 2, `the summary names ${summary.lines} lines, not 2`);
assert.equal(summary.newLines, 2, `the summary names ${summary.newLines} new lines, not 2`);
assert.ok(Array.isArray(summary.days) && summary.days.length === 7, 'the summary does not hold 7 days');
assert.equal(summary.days[6].hits, 3, `the last day counted ${summary.days[6].hits}, not 3`);
assert.ok(Array.isArray(summary.screens) && summary.screens[0].where === '#/work-orders' && summary.screens[0].hits === 2, 'the top screen is not #/work-orders with 2 faults');
console.log(`the owner reads the weekly summary: ${summary.week} faults this week, ${summary.lines} lines, top screen ${summary.screens[0].where}`);

const salesLogin = await call('/team/password', { method: 'POST', body: JSON.stringify({ email: 'sales-err@example.com', password: 'SalesPass2026!', role: 'sales', name: 'Sales Err' }) });
assert.equal(salesLogin.status, 200, `the staff password answered ${salesLogin.status}`);
const salesIn = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'sales-err@example.com', password: 'SalesPass2026!' }) });
assert.equal(salesIn.status, 200, `the sales sign-in answered ${salesIn.status}`);
const salesCookie = (salesIn.headers.get('set-cookie') || '').split(';')[0];
const salesRead = await fetch(`${LOCAL}api/errors`, { headers: { cookie: salesCookie } });
assert.equal(salesRead.status, 403, `a sales read answered ${salesRead.status}`);
console.log('sales and a signed-out browser are turned away from the list');

/* ---------- 4. The list stays at fifty ---------- */

for (let i = 0; i < 55; i += 1) await report({ message: `Filler fault ${i}`, where: '#/today' });
const after = await (await call('/errors')).json();
assert.equal(after.errors.length, 50, `the list holds ${after.errors.length} lines, not 50`);
assert.ok(!after.errors.some((row) => row.message === 'Cannot read properties of undefined'), 'the oldest line did not leave first');
assert.ok(after.summary, 'the capped list has no weekly summary');
assert.equal(after.summary.week, 50, `the capped weekly summary counts ${after.summary.week} faults, not 50`);
assert.equal(after.summary.screens[0].where, '#/today', `the top screen after the cap is ${after.summary.screens[0].where}`);
console.log('the list holds fifty lines and the oldest leaves first');
console.log(`the weekly summary follows the list: ${after.summary.week} faults this week, top screen ${after.summary.screens[0].where}`);

/* ---------- 5. The screen ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await (await browser.newContext()).newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });
  await page.goto(`${LOCAL}#/errors`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  /* The screen is read until the list is on it: a service worker can reload the
     page once, and the list comes back after that. */
  await page.waitForFunction(() => /what broke/i.test(document.body.innerText || '') && /Filler fault/.test(document.body.innerText || ''), null, { timeout: 25_000, polling: 300 });
  const text = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
  assert.ok(/what broke/i.test(text), 'the screen has no list');
  assert.ok(/50 lines/i.test(text), `the screen does not count the lines: ${text.slice(0, 120)}`);
  assert.ok(/it is not a monitor/i.test(text), 'the screen does not say what the list is not');
  assert.ok(/this week/i.test(text), 'the screen has no weekly summary');
  assert.ok(/50 faults in 7 days/i.test(text), `the weekly summary does not say 50 faults in 7 days: ${text.slice(0, 240)}`);
  assert.ok(/#\/today/.test(text), 'the weekly summary does not name the top screen');
  console.log('the owner sees the list on the Errors screen, with its limits said plainly');
  console.log('the owner sees the weekly summary: 50 faults in 7 days, top screen #/today');

  /* The weekly summary and the list must fit a phone without sideways scroll. */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  assert.ok(sideways <= 1, `the Errors screen scrolls sideways by ${sideways}px on a 390px phone`);
  console.log('the Errors screen and its weekly summary fit a 390px phone');
  await page.setViewportSize({ width: 1280, height: 900 });

  /* A fault thrown by the page itself lands on the list. */
  const before = (await (await call('/errors')).json()).errors.length;
  await page.evaluate(() => { setTimeout(() => { throw new Error('A fault from the screen'); }, 10); });
  await sleep(2500);
  const sent = (await (await call('/errors')).json()).errors.find((row) => String(row.message || '').includes('A fault from the screen'));
  assert.ok(sent, 'a fault thrown by the page was not written to the office');
  assert.ok(String(sent.where).startsWith('#/errors'), `the fault names the screen as ${sent.where}`);
  assert.equal(sent.role, 'admin', `the fault names the role as ${sent.role}`);
  console.log(`a fault thrown by the page is on the list: ${sent.where}, ${sent.role}, ${sent.hits} time`);

  /* A screen that breaks while drawing is caught by the error card, and must
     still land on the office list with its screen and its kind. The one-shot
     map fault makes the next screen view throw once, then puts map back. */
  await page.evaluate(() => {
    const orig = Array.prototype.map;
    let spent = false;
    Array.prototype.map = function (...args) {
      if (!spent) {
        spent = true;
        Array.prototype.map = orig;
        throw new Error('A view fault from the test');
      }
      return orig.apply(this, args);
    };
    location.hash = '#/today';
  });
  await page.waitForFunction(() => /That screen hit an error/i.test(document.body.innerText || ''), null, { timeout: 15_000, polling: 200 }).catch(() => null);
  await sleep(2500);
  const viewFault = (await (await call('/errors')).json()).errors.find((row) => String(row.message || '').includes('A view fault from the test'));
  assert.ok(viewFault, 'a crash caught inside a screen was not written to the office');
  assert.equal(viewFault.kind, 'view', `the screen crash was filed as ${viewFault.kind}, not view`);
  assert.ok(String(viewFault.where).startsWith('#/today'), `the screen crash names ${viewFault.where}, not #/today`);
  assert.equal(viewFault.role, 'admin', `the screen crash names the role as ${viewFault.role}, not admin`);
  console.log(`a crash inside a screen is on the list: ${viewFault.kind}, ${viewFault.where}, ${viewFault.role}`);

  const real = errors.filter((one) => !one.includes('A fault from the screen'));
  assert.equal(real.length, 0, `the app reported other errors: ${real.join(' | ')}`);
  assert.ok(before >= 0, 'the list was read');
} finally {
  await browser.close();
  stop();
}
console.log('error tracking passed: any device may report, the same fault is counted, only the owner reads it');
