// How far off the first screen's money figures are on a new device.
//
//   node scripts/measure-first-screen.mjs
//
// Since tb617 a sign-in opens the office one page at a time, so the first screen
// adds up the page this device holds, not the whole office. This measurement puts
// 2,000 invoices with known totals in the office, signs in on a fresh browser, and
// compares three numbers: what the first screen can add up from its page, what
// the office really holds, and what the same screen shows after a money screen has
// read the rest. It is a measurement, not a check: it prints numbers.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = Number(process.env.PORT || 3461);
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-first-screen-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'FirstScreen2026!';
const KEY = 'tsf-viking-demo-v1';
const INVOICES = Number(process.env.INVOICES || 2000);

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

/* The same arithmetic the Today screen does: a paid invoice counts in full, an
   open one counts the part that has been paid, and the rest is outstanding. */
const valueOf = (invoice) => Number(invoice.total) || 0;
const paidOf = (invoice) => (invoice.status === 'paid' ? valueOf(invoice) : Math.min(valueOf(invoice), Number(invoice.amountPaid) || 0));
const balanceOf = (invoice) => Math.max(0, valueOf(invoice) - paidOf(invoice));
const sums = (invoices) => ({
  count: invoices.length,
  received: invoices.reduce((n, i) => n + paidOf(i), 0),
  outstanding: invoices.reduce((n, i) => n + balanceOf(i), 0),
});
const money = (n) => `$${Math.round(n).toLocaleString('en-CA')}`;

const invoices = Array.from({ length: INVOICES }, (unused, at) => {
  const paid = at % 3 === 0;
  const total = 500 + (at % 40) * 250;
  return {
    id: `INV-${String(at + 1).padStart(5, '0')}`,
    customer: `Customer ${(at % 300) + 1}`,
    total,
    status: paid ? 'paid' : 'open',
    amountPaid: paid ? total : at % 3 === 1 ? Math.round(total * 0.4) : 0,
    due: '2026-12-20',
    woId: `JOB-${String((at % 300) + 1).padStart(4, '0')}`,
  };
});
const truth = sums(invoices);

const login = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PW }) });
if (login.status !== 200) throw new Error(`the sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const api = (route, options = {}) => fetch(`${LOCAL}api${route}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
const before = await (await api('/state')).json();
const seeded = await api('/state', {
  method: 'PUT',
  body: JSON.stringify({
    data: {
      cleanSlate: true,
      resetEpoch: '2026-11-21-zero-4',
      customers: Array.from({ length: 300 }, (unused, at) => ({ id: `CUS-${String(at + 1).padStart(4, '0')}`, name: `Customer ${at + 1}`, email: `customer${at + 1}@example.com`, city: 'Edmonton' })),
      invoices,
      roofing: { workOrders: Array.from({ length: 300 }, (unused, at) => ({ id: `JOB-${String(at + 1).padStart(4, '0')}`, address: `${at + 1} Pine St`, customer: `Customer ${at + 1}`, status: 'open' })) },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
if (seeded.status !== 200) throw new Error(`the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The rows the device holds are the rows the office sent it: each answer for
   invoices is added up as it arrives, so the sums are what the screen has. */
const held = new Map();
const collect = (body) => {
  let data = null;
  try { data = JSON.parse(body); } catch { return; }
  const rows = (data && data.lists && data.lists.invoices && data.lists.invoices.rows) || (data && Array.isArray(data.rows) ? data.rows : []) || [];
  for (const row of rows) if (row && row.id) held.set(row.id, row);
};
const sumsHeld = () => sums([...held.values()].map((i) => ({ total: Number(i.total) || 0, status: i.status, amountPaid: Number(i.amountPaid) || 0 })));

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('response', async (res) => {
    if (!/\/api\/rows/.test(res.url())) return;
    try { collect(await res.text()); } catch (err) { /* an answer without a body is not counted */ }
  });

  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  const open = () => page.evaluate(() => Boolean(document.querySelector('[data-action="signout"]')));
  for (let waited = 0; waited < 90_000 && !(await open()); waited += 1_000) await sleep(1_000);
  if (!(await open())) throw new Error('the office did not open after signing in');
  await sleep(8_000);

  const first = sumsHeld();
  const firstRows = held.size;

  /* A money screen reads the rest of its lists, as it always did. */
  await page.evaluate(() => { location.hash = '#/money'; });
  await sleep(12_000);
  const after = sumsHeld();
  const afterRows = held.size;

  const line = (label, held, real) => {
    const short = real - held;
    const pct = real ? (short / real) * 100 : 0;
    console.log(`${label.padEnd(34)} ${money(held).padStart(12)} ${money(real).padStart(12)} ${(short ? `-${money(short)}` : money(0)).padStart(12)} ${(pct ? `-${pct.toFixed(1)}%` : '0%').padStart(8)}`);
  };

  console.log('');
  console.log(`Tiger Striped · the first screen's money figures on a new device · ${INVOICES} invoices`);
  console.log('');
  console.log(`${'figure'.padEnd(34)} ${'first screen'.padStart(12)} ${'true'.padStart(12)} ${'short by'.padStart(12)} ${'percent'.padStart(8)}`);
  console.log(`${'invoices on this device'.padEnd(34)} ${String(firstRows).padStart(12)} ${String(truth.count).padStart(12)} ${String(firstRows - truth.count).padStart(12)} ${`${(((firstRows - truth.count) / truth.count) * 100).toFixed(1)}%`.padStart(8)}`);
  line('money received', first.received, truth.received);
  line('money outstanding', first.outstanding, truth.outstanding);
  console.log('');
  console.log(`after a money screen read the rest (${afterRows} invoices on this device):`);
  line('money received', after.received, truth.received);
  line('money outstanding', after.outstanding, truth.outstanding);
  console.log('');
  console.log(`the first screen was short by ${money(truth.received - first.received)} of ${money(truth.received)} received, and ${money(truth.outstanding - first.outstanding)} of ${money(truth.outstanding)} outstanding.`);
  if (errors.length) console.log(`the app reported errors: ${errors.join(' | ')}`);
  console.log('');
} finally {
  await browser.close();
  stop();
}
