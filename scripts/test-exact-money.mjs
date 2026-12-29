// The office adds up the money, so the first screen is exact on one page.
//
//   node scripts/test-exact-money.mjs
//
// The office opens one page at a time, so a screen that adds up its own rows is
// only as right as the page it holds: on an office of 2,000 invoices that was 95%
// of the money missing. The office now adds up the invoices itself and sends the
// figures with the first answer. This check signs in on a fresh browser against an
// office of 1,500 invoices, and checks that the screen shows the true figure while
// the device holds only a page — and that no "part of the records" note is needed.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3467;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-money-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactMoney2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
server.stdout.on('data', (chunk) => { log += String(chunk); });
server.stderr.on('data', (chunk) => { log += String(chunk); });
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}api/health`)).ok) break; } catch {}
  await sleep(250);
}

/* The office: 1,500 invoices with a known total, and the customers they name. */
const invoices = Array.from({ length: 1500 }, (unused, at) => {
  const paid = at % 2 === 0;
  const total = 1000 + at * 20;
  return {
    id: `INV-${String(at + 1).padStart(4, '0')}`,
    customer: `Customer ${(at % 50) + 1}`,
    total,
    status: paid ? 'paid' : 'open',
    amountPaid: paid ? total : 0,
    due: '2026-12-20',
  };
});
const trueReceived = invoices.reduce((n, i) => n + (i.status === 'paid' ? Number(i.total) : Number(i.amountPaid) || 0), 0);
const trueOutstanding = invoices.reduce((n, i) => n + (i.status === 'paid' ? 0 : Number(i.total) - (Number(i.amountPaid) || 0)), 0);
const truePaid = invoices.filter((i) => i.status === 'paid').length;
const trueUnpaid = invoices.length - truePaid;

const login = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PW }) });
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}: ${log.slice(-200)}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const api = (route, options = {}) => fetch(`${LOCAL}api${route}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
const before = await (await api('/state')).json();
const seeded = await api('/state', {
  method: 'PUT',
  body: JSON.stringify({
    data: {
      cleanSlate: true,
      resetEpoch: '2026-11-21-zero-4',
      customers: Array.from({ length: 50 }, (unused, at) => ({ id: `CUS-${String(at + 1).padStart(3, '0')}`, name: `Customer ${at + 1}`, email: `customer${at + 1}@example.com`, city: 'Edmonton' })),
      invoices,
      roofing: { workOrders: [] },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own answer carries the sums, and they are the true ones. */
const lean = await (await api('/state?lean=1')).json();
assert.ok(lean.sums && lean.sums.invoices, 'the office answered no money sums with the first page');
const sums = lean.sums.invoices;
assert.equal(sums.received, trueReceived, `the office adds up ${sums.received} received, not ${trueReceived}`);
assert.equal(sums.outstanding, trueOutstanding, `the office adds up ${sums.outstanding} outstanding, not ${trueOutstanding}`);
assert.equal(sums.paidCount, truePaid, `the office counts ${sums.paidCount} paid invoices, not ${truePaid}`);
assert.equal(sums.unpaidCount, trueUnpaid, `the office counts ${sums.unpaidCount} unpaid invoices, not ${trueUnpaid}`);
console.log(`the office adds up $${trueReceived.toLocaleString('en-CA')} received and $${trueOutstanding.toLocaleString('en-CA')} outstanding, over ${invoices.length} invoices`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  /* How many invoice rows the office actually sends this device. */
  const held = new Map();
  page.on('response', async (res) => {
    if (!/\/api\/rows/.test(res.url())) return;
    try {
      const data = JSON.parse(await res.text());
      const rows = (data && data.lists && data.lists.invoices && data.lists.invoices.rows) || (Array.isArray(data.rows) ? data.rows : []) || [];
      for (const row of rows) if (row && row.id) held.set(row.id, row);
    } catch (err) {
      /* an answer without a body is not counted */
    }
  });

  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  const open = () => page.evaluate(() => Boolean(document.querySelector('[data-action="signout"]')));
  for (let waited = 0; waited < 90_000 && !(await open()); waited += 1_000) await sleep(1_000);
  assert.ok(await open(), 'the office did not open after signing in');
  /* The Today screen carries the money figures. */
  await page.evaluate(() => { location.hash = '#/today'; });
  await page.waitForFunction(
    (want) => (document.querySelector('#app')?.innerText || '').includes(want),
    trueReceived.toLocaleString('en-CA'),
    { timeout: 30_000 },
  ).catch(() => null);
  const shown = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(shown.includes(trueReceived.toLocaleString('en-CA')), `the screen does not show $${trueReceived.toLocaleString('en-CA')} received: ${shown.slice(0, 300)}`);
  assert.ok(shown.includes(trueOutstanding.toLocaleString('en-CA')), `the screen does not show $${trueOutstanding.toLocaleString('en-CA')} outstanding`);
  assert.ok(held.size > 0 && held.size < 400, `the device holds ${held.size} invoices, which is not a page`);
  assert.equal(await page.locator('#rows-rest-note').count(), 0, 'the screen still carries a note about covering part of the records');
  console.log(`the screen shows the exact money from ${held.size} of ${invoices.length} invoices, and carries no note`);

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact money passed: the office adds up the invoice figures, and the first screen is exact');
