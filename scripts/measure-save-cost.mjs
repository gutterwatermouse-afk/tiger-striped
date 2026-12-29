// What a save costs on a list the office only opened.
//
//   node scripts/measure-save-cost.mjs
//
// This is a measurement, not a check: it prints numbers and does not pass or fail.
// It starts a server with its own store, puts 5,000 customers in it, opens the
// office the way the app does, and then sends the same one-row edit two ways:
//
//   the old way: read every page of the customer list, then save the whole list
//   the new way: save the one edited row, and name the list as held
//
// For each it counts the requests, the rows read from the office, the bytes
// received and the bytes sent. The numbers are printed as a table and as one
// line a plan can quote.
import { spawn } from 'node:child_process';
import { firefox } from 'playwright';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = Number(process.env.PORT || 3421);
const ROOT = `http://127.0.0.1:${PORT}`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-measure-'));
const FILE = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'MeasureSave2026!';
const KEY = 'tsf-viking-demo-v1';
const CUSTOMERS = Number(process.env.CUSTOMERS || 5000);

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: FILE, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
server.stdout.on('data', (chunk) => { log += String(chunk); });
server.stderr.on('data', (chunk) => { log += String(chunk); });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

let cookie = '';
/* Every call counts its own cost: one request, the bytes sent and received. */
const meters = { requests: 0, sent: 0, received: 0 };
const call = async (method, route, body) => {
  const text = body ? JSON.stringify(body) : '';
  meters.requests += 1;
  meters.sent += Buffer.byteLength(text);
  const res = await fetch(`${ROOT}${route}`, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) },
    body: body ? text : undefined,
  });
  const jars = res.headers.getSetCookie?.() || [];
  if (jars.length) cookie = jars[0].split(';')[0];
  const answer = await res.text();
  meters.received += Buffer.byteLength(answer);
  let data = {};
  try { data = JSON.parse(answer); } catch {}
  return { status: res.status, data, bytes: Buffer.byteLength(answer) };
};
const begin = () => { meters.requests = 0; meters.sent = 0; meters.received = 0; return meters; };
const done = () => ({ requests: meters.requests, sent: meters.sent, received: meters.received });

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} kB`;
const row = (label, r, extra = '') => `${label.padEnd(38)} ${String(r.requests).padStart(2)} request${r.requests === 1 ? ' ' : 's'}  ${String(r.rowsRead || 0).padStart(5)} rows read  ${kb(r.received).padStart(9)} down  ${kb(r.sent).padStart(9)} up${extra ? `  ${extra}` : ''}`;

try {
  for (let i = 0; i < 80; i += 1) {
    try { if ((await fetch(`${ROOT}/api/health`)).ok) break; } catch {}
    await sleep(300);
  }

  const login = await call('POST', '/api/login', { email: OWNER, password: PASSWORD });
  if (login.status !== 200) throw new Error(`Sign-in failed: ${JSON.stringify(login.data)} ${log.slice(-300)}`);

  const before = await call('GET', '/api/state');
  const customers = Array.from({ length: CUSTOMERS }, (unused, at) => ({
    id: `CUS-${String(at + 1).padStart(5, '0')}`,
    name: `Customer ${at + 1}`,
    email: `customer${at + 1}@example.com`,
    phone: `403-555-${String(1000 + (at % 9000))}`,
    city: 'Calgary',
    notes: `Gate code 1234, dog in the back yard, call before arriving (${at + 1}).`,
  }));
  begin();
  const seeded = await call('PUT', '/api/state', {
    data: {
      customers,
      invoices: [1, 2].map((n) => ({ id: `INV-${n}`, total: n * 100 })),
      roofing: { workOrders: [1, 2, 3].map((n) => ({ id: `JOB-${n}`, address: `${n} Pine St` })) },
      settings: { brand: 'Tiger' },
      resetEpoch: '2026-11-21-zero-4',
      cleanSlate: true,
    },
    baseRev: before.data.rev,
  });
  if (seeded.status !== 200) throw new Error(`The seed save failed: ${seeded.status} ${JSON.stringify(seeded.data).slice(0, 300)}`);
  const seedCost = done();

  /* Opening the office: the rest of the record, then one page of every list. */
  begin();
  const lean = await call('GET', '/api/state?lean=1');
  const leanCost = done();
  begin();
  const batch = await call('GET', `/api/rows?collections=${encodeURIComponent('customers,workOrders,invoices,documents,escrows,purchaseOrders,payrollRuns,payrollEmployees,messengerThreads,alerts,roofingQuotes,roofingEstimates,roofingContractors,roofingReviews')}&budget=1500`);
  const batchCost = done();
  if (batch.status !== 200) throw new Error(`The first-page request failed: ${batch.status}`);
  const openRows = Object.values(batch.data.lists || {}).reduce((n, part) => n + (part.rows ? part.rows.length : 0), 0);

  /* The whole office in one answer, which is what opening cost before the lists
     were moved to the office and paged. */
  begin();
  const whole = await call('GET', '/api/state');
  const wholeCost = done();
  if (whole.status !== 200) throw new Error(`The whole-office request failed: ${whole.status}`);

  const rev = (await call('GET', '/api/state?lean=1')).data.rev;
  const edited = { ...customers[0], name: 'Customer 1 edited on this phone' };

  /* The old way: read the pages this device does not hold, then send the list. */
  begin();
  let after = '';
  let rowsRead = 0;
  let pages = 0;
  for (let guard = 0; guard < 200; guard += 1) {
    const part = await call('GET', `/api/rows?collection=customers&limit=500${after ? `&after=${encodeURIComponent(after)}` : ''}`);
    if (part.status !== 200) throw new Error(`A page of customers failed: ${part.status}`);
    const rows = part.data.rows || [];
    rowsRead += rows.length;
    pages += 1;
    after = part.data.next || '';
    if (!after) break;
  }
  const readCost = done();
  begin();
  const oldSave = await call('PUT', '/api/state', {
    data: { customers: customers.map((c) => (c.id === edited.id ? edited : c)) },
    baseRev: rev,
    partial: true,
  });
  const oldSaveCost = done();
  if (oldSave.status !== 200) throw new Error(`The old-way save failed: ${oldSave.status} ${JSON.stringify(oldSave.data).slice(0, 300)}`);

  const rev2 = (await call('GET', '/api/state?lean=1')).data.rev;
  /* The new way: one edited row, and the list named as held. */
  begin();
  const newSave = await call('PUT', '/api/state', {
    data: { customers: [edited] },
    baseRev: rev2,
    partial: true,
    holding: ['customers'],
    changedRows: { customers: { rows: [edited], gone: [] } },
  });
  const newSaveCost = done();
  if (newSave.status !== 200) throw new Error(`The new-way save failed: ${newSave.status} ${JSON.stringify(newSave.data).slice(0, 300)}`);

  const check = await call('GET', `/api/rows?collection=customers&limit=500&q=${encodeURIComponent('Customer 1 edited')}`);
  const found = (check.data.rows || [])[0];
  const total = (await call('GET', '/api/state?lean=1')).data.counts.customers;

  const oldTotal = {
    requests: readCost.requests + oldSaveCost.requests,
    rowsRead,
    received: readCost.received + oldSaveCost.received,
    sent: readCost.sent + oldSaveCost.sent,
  };
  const newTotal = { requests: newSaveCost.requests, rowsRead: 0, received: newSaveCost.received, sent: newSaveCost.sent };

  console.log('');
  console.log(`Tiger Striped · what a save costs · ${CUSTOMERS} customers · build ${(fs.readFileSync('src/js/views/whats-new.js', 'utf8').match(/id:\s*"tb\d+"/) || [''])[0].replace(/id:\s*"|"/g, '')}`);
  console.log('');
  console.log('opening the office');
  console.log(row('  the rest of the record (lean)', { ...leanCost, rowsRead: 0 }));
  console.log(row(`  one page of each list (${openRows} rows)`, { ...batchCost, rowsRead: openRows }));
  console.log(row('  the whole office in one answer', { ...wholeCost, rowsRead: CUSTOMERS }));
  console.log('');
  console.log('one edited customer, on a list the office only opened');
  console.log(row('  old way: read the pages, then save', oldTotal, `(${pages} pages read, ${rowsRead} rows)`));
  console.log(row('  new way: save the one row', newTotal));
  console.log('');
  const savedRequests = oldTotal.requests - newTotal.requests;
  const savedDown = oldTotal.received - newTotal.received;
  const savedUp = oldTotal.sent - newTotal.sent;
  console.log(`a save on a list the office only opened: ${oldTotal.requests} requests and ${kb(oldTotal.received + oldTotal.sent)} moved before, ${newTotal.requests} request and ${kb(newTotal.sent + newTotal.received)} now (${savedRequests} fewer requests, ${kb(savedDown)} less down, ${kb(savedUp)} less up, ${rowsRead} rows no longer read).`);
  console.log(`the row did arrive: ${found ? `"${found.name}" is on file` : 'NOT FOUND'} · the office still holds ${total} customers`);
  console.log(`the seed save of ${CUSTOMERS} customers cost ${kb(seedCost.sent)} up, once.`);
  console.log('');

  /* The same measurement from the app itself, in a real browser: add up what it
     reads and what it sends while it opens this office and makes its first save. */
  const measureApp = async (label, signIn) => {
    const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
    try {
      const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
      if (!signIn) {
        const [name, value] = cookie.split('=');
        await ctx.addCookies([{ name, value, domain: '127.0.0.1', path: '/', httpOnly: true, sameSite: 'Lax' }]);
      }
      const page = await ctx.newPage();
      const reads = [];
      const puts = [];
      page.on('requestfinished', async (req) => {
        try {
          const url = req.url();
          if (!/\/api\/(state|rows)/.test(url)) return;
          const sent = req.postDataBuffer() ? req.postDataBuffer().length : 0;
          const res = await req.response();
          const body = res ? await res.body().catch(() => Buffer.alloc(0)) : Buffer.alloc(0);
          if (req.method() === 'PUT' && /\/api\/state/.test(url)) puts.push({ sent, received: body.length });
          else if (req.method() === 'GET') reads.push({ url, received: body.length });
        } catch (err) {
          /* a request that ended without a body is not counted */
        }
      });
      if (signIn) {
        await page.goto(`${ROOT}/#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
        await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
        await page.fill('#si-email', OWNER);
        await page.fill('#si-password', PASSWORD);
        await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
      } else {
        await page.goto(ROOT, { waitUntil: 'domcontentloaded', timeout: 60_000 });
        await page.waitForSelector('#app .shell', { timeout: 60_000 });
        await page.evaluate(async (key) => {
          const state = JSON.parse(localStorage.getItem(key)) || {};
          state.resetEpoch = '2026-11-21-zero-4';
          state.role = 'admin';
          state.alerts = [];
          state.ownerEmail = 'gutterwatermouse@gmail.com';
          state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'gutterwatermouse@gmail.com' };
          state.profile = { ...(state.profile || {}), email: 'gutterwatermouse@gmail.com', name: 'Owner Account' };
          localStorage.setItem(key, JSON.stringify(state));
          await new Promise((resolve) => {
            const req = indexedDB.deleteDatabase('tsf-demo-store');
            req.onsuccess = resolve;
            req.onerror = resolve;
            req.onblocked = resolve;
          });
        }, KEY);
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#app .shell', { timeout: 60_000 });
      }
      const open = () => page.evaluate(() => Boolean(document.querySelector('[data-action="signout"]')));
      for (let waited = 0; waited < 60_000 && !(await open()); waited += 1_000) await sleep(1_000);
      if (!(await open())) {
        console.log(`${label}: the office did not open, so nothing was measured`);
        return;
      }
      await sleep(10_000);
      const up = puts.reduce((n, p) => n + p.sent, 0);
      const back = puts.reduce((n, p) => n + p.received, 0);
      const down = reads.reduce((n, r) => n + r.received, 0);
      const big = reads.filter((r) => r.received > 50_000).length;
      console.log(`${label}: ${reads.length} reads and ${kb(down)} down (${big} over 50 kB)`);
      for (const r of reads.slice().sort((a, b) => b.received - a.received).slice(0, 4)) {
        const at = new URL(r.url);
        console.log(`    ${kb(r.received).padStart(9)}  ${at.pathname}${at.search.slice(0, 80)}`);
      }
      console.log(`${' '.repeat(label.length)}  ${puts.length} save${puts.length === 1 ? '' : 's'}, ${kb(up)} up and ${kb(back)} back`);
    } catch (err) {
      console.log(`${label}: not measured — ${err.message.split('\n')[0]}`);
    } finally {
      await browser.close().catch(() => null);
    }
  };
  await measureApp('the app itself, opened with a reload', false);
  await measureApp('the app itself, after a sign-in', true);
  console.log('');
} finally {
  stop();
}
