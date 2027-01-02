// The overdue money and the overdue count come from the office.
//
//   node scripts/test-exact-overdue.mjs
//
// A phone reads invoices a page at a time. Today and Money took the overdue count
// and the overdue money from that page, so on a big office they showed a fraction
// and no note said so. The office adds both up over every invoice now. This check
// puts 1,500 invoices in an office, 700 of them past their date, and reads the
// Money screen on a fresh browser that holds only 100 invoices.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3479;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-overdue-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactOverdue2026!';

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

/* 1,500 invoices: 700 past their date and open, 300 paid, 500 open and not due. */
const invoices = [];
for (let at = 0; at < 700; at += 1) invoices.push({ id: `INV-${String(at + 1).padStart(4, '0')}`, customer: `Customer ${(at % 50) + 1}`, total: 1000 + at, status: 'open', amountPaid: 0, due: '2026-11-01' });
for (let at = 700; at < 1000; at += 1) invoices.push({ id: `INV-${String(at + 1).padStart(4, '0')}`, customer: `Customer ${(at % 50) + 1}`, total: 2000, status: 'paid', amountPaid: 2000, due: '2026-11-01' });
for (let at = 1000; at < 1500; at += 1) invoices.push({ id: `INV-${String(at + 1).padStart(4, '0')}`, customer: `Customer ${(at % 50) + 1}`, total: 1500, status: 'open', amountPaid: 0, due: '2030-01-01' });

const trueOverdue = invoices.filter((i) => i.status !== 'paid' && i.due < new Date().toISOString().slice(0, 10)).reduce((n, i) => n + i.total, 0);
const trueOverdueCount = invoices.filter((i) => i.status !== 'paid' && i.due < new Date().toISOString().slice(0, 10)).length;
const trueOutstanding = invoices.filter((i) => i.status !== 'paid').reduce((n, i) => n + i.total, 0);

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
      customers: Array.from({ length: 50 }, (unused, at) => ({ id: `CUS-${at}`, name: `Customer ${at + 1}`, email: `customer${at + 1}@example.com` })),
      invoices,
      roofing: { workOrders: [] },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own figures are the true ones. */
const lean = await (await api('/state?lean=1')).json();
const sums = lean.sums && lean.sums.invoices;
assert.ok(sums, 'the office answered no money sums with the first page');
assert.equal(sums.overdueCount, trueOverdueCount, `the office counts ${sums.overdueCount} overdue bills, not ${trueOverdueCount}`);
assert.equal(sums.overdue, trueOverdue, `the office adds up ${sums.overdue} overdue, not ${trueOverdue}`);
assert.equal(sums.outstanding, trueOutstanding, `the office adds up ${sums.outstanding} outstanding, not ${trueOutstanding}`);
console.log(`the office counts ${trueOverdueCount} overdue bills worth $${trueOverdue.toLocaleString('en-CA')}, over ${invoices.length} invoices`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const held = new Set();
  page.on('response', async (res) => {
    if (!/\/api\/rows/.test(res.url())) return;
    try {
      const data = JSON.parse(await res.text());
      const rows = (data && data.lists && data.lists.invoices && data.lists.invoices.rows) || [];
      for (const row of rows) if (row && row.id) held.add(row.id);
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

  /* The Money screen shows the true overdue count and money, from a page. */
  await page.evaluate(() => { location.hash = '#/money'; });
  let shown = '';
  const overduePattern = new RegExp(`Overdue\\s*${trueOverdueCount}\\b`, 'i');
  for (let waited = 0; waited < 60_000; waited += 1_000) {
    shown = await page.evaluate(() => (document.querySelector('#app')?.innerText || ''));
    if (overduePattern.test(shown) && shown.includes(trueOverdue.toLocaleString('en-CA'))) break;
    await sleep(1_000);
  }
  assert.match(shown, overduePattern, `the Money screen does not show ${trueOverdueCount} overdue bills`);
  assert.ok(shown.includes(trueOverdue.toLocaleString('en-CA')), `the Money screen does not show $${trueOverdue.toLocaleString('en-CA')} overdue`);
  assert.ok(held.size > 0 && held.size < 400, `the device holds ${held.size} invoices, which is not a page`);
  console.log(`the Money screen shows ${trueOverdueCount} overdue and $${trueOverdue.toLocaleString('en-CA')} from ${held.size} of ${invoices.length} invoices on the device`);

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact overdue passed: the office counts the overdue bills and the money, and Money is right on a new device');
