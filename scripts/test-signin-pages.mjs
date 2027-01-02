// A sign-in opens the office one page at a time, the same way a reload does.
//
//   node scripts/test-signin-pages.mjs
//
// A new device has no copy of the office. Until now, signing in on one read every
// page of every list, then sent the whole office back once. This check signs in on
// a fresh browser against an office of 450 customers and watches what the app asks
// for: no single read is the whole customer list, the customer book opens on one
// page with its Load more button, and the first save is small. Then it opens a
// money screen, which is exact from the sums the office sends and needs no note.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3451;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-signin-pages-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'SigninPages2026!';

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

/* ---------- The office: 450 customers and a few money records ---------- */

const login = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PW }) });
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}: ${log.slice(-200)}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const api = (route, options = {}) => fetch(`${LOCAL}api${route}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });

const before = await (await api('/state')).json();
const workspace = {
  /* An office already on this app's epoch is not blanked when the page reads it. */
  cleanSlate: true,
  resetEpoch: '2026-11-21-zero-4',
  customers: Array.from({ length: 450 }, (unused, at) => ({ id: `CUS-${String(at + 1).padStart(3, '0')}`, name: `Customer ${at + 1}`, email: `customer${at + 1}@example.com`, city: 'Edmonton' })),
  invoices: [1, 2, 3].map((n) => ({ id: `INV-${n}`, customer: `Customer ${n}`, total: n * 100, status: 'paid' })),
  roofing: { workOrders: [1, 2, 3].map((n) => ({ id: `JOB-${n}`, address: `${n} Pine St`, customer: `Customer ${n}`, customerEmail: `customer${n}@example.com`, status: 'open' })) },
  settings: { brand: 'Tiger' },
};
const saved = await api('/state', { method: 'PUT', body: JSON.stringify({ data: workspace, baseRev: before.rev }) });
assert.equal(saved.status, 200, `the office save answered ${saved.status}: ${(await saved.text()).slice(0, 200)}`);

/* ---------- The browser: a new device, signed in with the form ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  /* Every answer the app reads from the office, and every save it makes. */
  const reads = [];
  const puts = [];
  page.on('response', async (res) => {
    try {
      const url = res.url();
      if (!/\/api\/(state|rows)/.test(url)) return;
      const body = await res.body().catch(() => Buffer.alloc(0));
      if (res.request().method() === 'PUT') puts.push(body.length);
      else reads.push({ url, bytes: body.length });
    } catch (err) {
      /* a request that ended without a body is not counted */
    }
  });

  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await sleep(1_500);
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();

  const open = () => page.evaluate(() => Boolean(document.querySelector('[data-action="signout"]')));
  for (let waited = 0; waited < 90_000 && !(await open()); waited += 1_000) await sleep(1_000);
  assert.ok(await open(), 'the office did not open after signing in');
  for (let waited = 0; waited < 12 && !reads.some((r) => /budget=1500|collection=customers/.test(r.url)); waited += 1) await sleep(250);
  await sleep(600);
  const openingReadsList = reads.slice();

  /* The opening: one page of each list, never the whole customer list. */
  const customerReads = openingReadsList.filter((r) => /collection=customers|collections=[^&]*customers/.test(r.url));
  assert.ok(customerReads.length, 'the app asked for no customers at all');
  const biggest = customerReads.reduce((top, r) => Math.max(top, r.bytes), 0);
  assert.ok(biggest < 60_000, `a single read brought ${(biggest / 1024).toFixed(1)} kB of customers, which is more than a page`);
  const openingReads = openingReadsList.reduce((n, r) => n + r.bytes, 0);
  if (process.env.DEBUG_READS) console.log('reads:', openingReadsList.map((r) => `${(r.bytes / 1024).toFixed(1)}kB ${r.url.replace(/^https?:\/\/[^/]+/, '')}`).join(' | '));
  assert.ok(openingReads < 420_000, `opening the office read ${(openingReads / 1024).toFixed(1)} kB, which is the whole office`);
  console.log(`the office opened on ${openingReadsList.length} reads, ${(openingReads / 1024).toFixed(1)} kB, and no read over ${(biggest / 1024).toFixed(1)} kB of customers`);

  /* The first save is small: a new device no longer sends the office back. */
  for (let waited = 0; waited < 32 && !puts.length; waited += 1) await sleep(250);
  const firstSave = puts.length ? Math.max(...puts) : 0;
  assert.ok(puts.length, 'the app made no save after signing in');
  assert.ok(firstSave < 60_000, `the first save sent ${(firstSave / 1024).toFixed(1)} kB, which is the whole office`);
  console.log(`the first save sent ${(firstSave / 1024).toFixed(1)} kB, not the whole office`);

  /* The customer book: one page, and its button says how much of the list is here. */
  await page.evaluate(() => { location.hash = '#/sales-customers'; });
  const button = page.locator('#app [data-action="rows-more"][data-id="customers"]');
  await button.waitFor({ timeout: 30_000 });
  await page.waitForFunction(() => /100 of 450/i.test(document.querySelector('#app [data-action="rows-more"][data-id="customers"]')?.innerText || ''), null, { timeout: 30_000 }).catch(() => null);
  const label = (await button.innerText()).replace(/\s+/g, ' ').trim();
  if (!/100 of 450/i.test(label)) console.log('DBG', JSON.stringify(await page.evaluate(async () => { const s = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}'); const idb = await new Promise((resolve) => { const req = indexedDB.open('tsf-demo-store', 1); req.onupgradeneeded = () => { try { req.result.createObjectStore('kv'); } catch {} }; req.onsuccess = () => { const db = req.result; try { const g = db.transaction('kv', 'readonly').objectStore('kv').get('part:customers'); g.onsuccess = () => resolve(g.result ?? null); g.onerror = () => resolve(null); } catch { resolve(null); } }; req.onerror = () => resolve(null); setTimeout(() => resolve(null), 1500); }); return { hash: location.hash, lsCustomers: (s.customers || []).length, idbCustomers: Array.isArray(idb) ? idb.length : null, btn: document.querySelector('#app [data-action="rows-more"][data-id="customers"]')?.outerHTML || '' }; })), 'READS', reads.map((r) => `${(r.bytes / 1024).toFixed(1)}kB ${r.url.replace(/^https?:\/\/[^/]+/, '')}`).join(' | '));
  assert.match(label, /100 of 450/i, `the button says "${label}", not 100 of 450`);
  const book = await page.locator('#app').innerText();
  assert.ok(book.includes('Customer 100'), 'the customer book is missing its hundredth customer');
  assert.ok(!book.includes('Customer 101'), 'the customer book holds a page it never asked for');
  console.log(`the customer book opens on ${label.replace(/^Load more\s*/i, '')}, on a device that just signed in`);

  /* A money screen is exact from the office's own sums: it carries no note, and
     it does not read every page of every list on the way in. */
  const beforeMoney = reads.length;
  await page.evaluate(() => { location.hash = '#/money'; });
  await sleep(4_000);
  assert.equal(await page.locator('#rows-rest-note').count(), 0, 'the money screen still carries a note about covering part of the records');
  const customerPages = reads.slice(beforeMoney).filter((r) => /collection=customers/.test(r.url));
  assert.equal(customerPages.length, 0, `the money screen read ${customerPages.length} more pages of customers`);
  console.log('a money screen is exact from the office sums: no note, and no read of every page');

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('sign-in paging passed: one page at a time on a new device, and an exact money screen with no note');
