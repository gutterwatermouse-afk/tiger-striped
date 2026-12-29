// The owner dashboard's partner response table takes its bids, wins and win rate
// from the office.
//
//   node scripts/test-exact-partner-response.mjs
//
// The table added up the bids on the jobs this device held, so a new phone that
// had read one page showed a fraction of every partner's bids, and the win rate
// looked better than it is. The office counts them now, over every job it holds.
// This check puts 300 jobs and five partners in an office, signs in on a fresh
// browser, and reads the table while the device holds the first 100 jobs.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3491;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-partners-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactPartners2026!';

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

/* Five partners and 300 jobs. Northline bids on every job, Prairie on the even
   ones, Bow Valley on every third and Foothills on every fifth. The odd jobs go
   to Northline and the even ones to Prairie. Red Deer Gutters never bids: the
   office still lists it with no bids, because a partner who never bids is worth a
   call. The ids sort by number, so the page this device reads is the first 100. */
const partners = [
  { id: 'CON-1', name: 'Northline Roofing', company: 'Northline Roofing', city: 'Calgary', active: true },
  { id: 'CON-2', name: 'Prairie Siding Co', company: 'Prairie Siding Co', city: 'Red Deer', active: true },
  { id: 'CON-3', name: 'Bow Valley Exteriors', company: 'Bow Valley Exteriors', city: 'Calgary', active: true },
  { id: 'CON-4', name: 'Foothills Crew', company: 'Foothills Crew', city: 'Lethbridge', active: true },
  { id: 'CON-5', name: 'Red Deer Gutters', company: 'Red Deer Gutters', city: 'Red Deer', active: true },
];
const bids = { 'CON-1': 300, 'CON-2': 150, 'CON-3': 100, 'CON-4': 60, 'CON-5': 0 };
const wins = { 'CON-1': 150, 'CON-2': 150, 'CON-3': 0, 'CON-4': 0, 'CON-5': 0 };

const workOrders = [];
for (let at = 1; at <= 300; at += 1) {
  const placed = [{ contractorId: 'CON-1', price: 4000, status: 'lost', placedAt: '2026-11-02T10:00:00.000Z' }];
  if (at % 2 === 0) placed.push({ contractorId: 'CON-2', price: 3900, status: 'lost', placedAt: '2026-11-02T10:05:00.000Z' });
  if (at % 3 === 0) placed.push({ contractorId: 'CON-3', price: 3950, status: 'lost', placedAt: '2026-11-02T10:06:00.000Z' });
  if (at % 5 === 0) placed.push({ contractorId: 'CON-4', price: 4100, status: 'lost', placedAt: '2026-11-02T10:07:00.000Z' });
  const winnerId = at % 2 === 1 ? 'CON-1' : 'CON-2';
  workOrders.push({
    id: `JOB-${String(at).padStart(4, '0')}`,
    customer: `Customer ${(at % 40) + 1}`,
    address: `${at} Grove Meadow`,
    city: 'Calgary',
    trade: 'roofing',
    status: 'completed',
    estimate: 5000,
    jobProfit: 1000,
    contractorPaidAmount: 3000,
    createdAt: '2026-11-01T09:00:00.000Z',
    auction: {
      status: 'closed',
      winnerId,
      postedAt: '2026-11-02T09:00:00.000Z',
      awardedAt: '2026-11-03T09:00:00.000Z',
      bids: placed.map((bid) => ({ ...bid, status: bid.contractorId === winnerId ? 'won' : 'lost' })),
    },
  });
}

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
      customers: Array.from({ length: 40 }, (unused, at) => ({ id: `CUS-${at}`, name: `Customer ${at + 1}`, email: `customer${at + 1}@example.com` })),
      roofing: { workOrders, contractors: partners, estimates: [], quotes: [], outsidePartners: [] },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own figures cover every job in the book. */
const lean = await (await api('/state?lean=1')).json();
const office = lean.sums && lean.sums.partners;
assert.ok(office, 'the office answered no partner figures with the first page');
assert.equal(office.total, 5, `the office holds ${office.total} partners, not 5`);
const rowOf = (id) => (office.rows || []).find((one) => one && one.id === id) || {};
assert.deepEqual(
  (office.rows || []).map((one) => [one.id, one.bids, one.wins]),
  [['CON-1', 300, 150], ['CON-2', 150, 150], ['CON-3', 100, 0], ['CON-4', 60, 0], ['CON-5', 0, 0]],
  `the office counts ${JSON.stringify((office.rows || []).map((one) => [one.id, one.bids, one.wins]))}`,
);
assert.equal(rowOf('CON-1').name, 'Northline Roofing', `the office names CON-1 ${JSON.stringify(rowOf('CON-1').name)}`);
cashless();
function cashless() {
  console.log(`the office counts 300 bids and 150 wins for Northline (50%), 150 bids and 150 wins for Prairie (100%), and no bids for Red Deer Gutters, over 300 jobs`);
}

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
      const rows = (data && data.lists && data.lists.workOrders && data.lists.workOrders.rows) || [];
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
  await sleep(8_000);
  await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').length > 4000, { timeout: 60_000 }).catch(() => null);

  const screen = async (hash, want) => {
    await page.goto(`${LOCAL}${hash}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await sleep(2_000);
    let text = '';
    for (let waited = 0; waited < 60_000; waited += 1_000) {
      text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
      if (want.test(text)) break;
      const there = await page.evaluate((next) => location.hash === next, hash).catch(() => false);
      if (!there) await page.evaluate((next) => { location.hash = next; }, hash).catch(() => null);
      await sleep(1_000);
    }
    return text;
  };

  const dash = await screen('#/owner-dashboard', /Partner response/i);
  const at = dash.search(/Partner response/i);
  const table = at >= 0 ? dash.slice(at, at + 420) : dash.slice(0, 400);
  assert.ok(at >= 0, `the dashboard shows no partner response card: ${JSON.stringify(dash.slice(0, 300))}`);
  assert.match(dash, /5 partners/, 'the card does not say the office holds 5 partners');
  assert.match(table, /Northline Roofing Calgary 300 150 50%/, `the Northline row is not the office's: ${JSON.stringify(table.slice(0, 300))}`);
  assert.match(table, /Prairie Siding Co Red Deer 150 150 100%/, 'the Prairie row is not the office\'s');
  assert.match(table, /Bow Valley Exteriors Calgary 100 0 0%/, 'the Bow Valley row is not the office\'s');
  assert.match(table, /Foothills Crew Lethbridge 60 0 0%/, 'the Foothills row is not the office\'s');
  assert.match(table, /Red Deer Gutters Red Deer 0 0 0%/, 'the partner with no bids is not listed');
  console.log('the dashboard shows 300 bids with 150 wins for Northline, 150 with 150 for Prairie, and the partner with no bids');

  assert.ok(held.size > 0 && held.size <= 100 && held.size < 300, `the device holds ${held.size} of 300 jobs, which is not a page`);
  console.log(`the partner table read ${held.size} of 300 jobs on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact partner response passed: the partner response table takes its bids, wins and win rate from the office');
