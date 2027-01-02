// The owner dashboard's jobs at risk count comes from the office.
//
//   node scripts/test-exact-jobs-at-risk.mjs
//
// The card counted the jobs at risk on the page this device had read, so a phone
// that had read 100 of 400 jobs said 100 needed a look instead of 300, and the
// screen said nothing about it. The office counts them now. This check puts 400
// jobs in an office, signs in on a fresh browser, and reads the card while the
// device holds the first 100 jobs.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3492;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-risk-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactRisk2026!';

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

/* 400 jobs in four groups of 100, and the ids sort by group, so the page this
   device reads is the first group.
     A (1-100):   no partner, quote accepted 10 days ago   -> at risk, no partner
     B (101-200): won, not paid out, accepted 40 days ago  -> at risk, open 40 days
     C (201-300): won and paid out, unpaid invoice 60 days -> at risk, old invoice
     D (301-400): won and paid out, no invoice            -> not at risk
   So the office counts 300 jobs at risk and the page holds the 100 from A. */
const ago = (days) => new Date(Date.now() - days * 86400000).toISOString();
const workOrders = [];
const invoices = [];
for (let group = 0; group < 4; group += 1) {
  for (let at = 0; at < 100; at += 1) {
    const n = group * 100 + at + 1;
    const id = `JOB-${String(n).padStart(4, '0')}`;
    const base = {
      id,
      customer: `Customer ${(at % 40) + 1}`,
      address: `${n} Grove Meadow`,
      city: 'Calgary',
      trade: 'roofing',
      status: group === 0 ? 'draft' : 'awarded',
      estimate: 5000,
      createdAt: ago(90),
    };
    if (group === 0) {
      workOrders.push({ ...base, quoteAcceptedAt: ago(10), auction: { status: 'open', bids: [] } });
    } else if (group === 1) {
      workOrders.push({ ...base, quoteAcceptedAt: ago(40), auction: { status: 'closed', winnerId: 'CON-1', bids: [{ contractorId: 'CON-1', price: 4000, status: 'won' }] } });
    } else if (group === 2) {
      workOrders.push({ ...base, quoteAcceptedAt: ago(1), contractorPaidAt: ago(2), auction: { status: 'closed', winnerId: 'CON-1', bids: [{ contractorId: 'CON-1', price: 4000, status: 'won' }] } });
      invoices.push({ id: `INV-R-${String(n).padStart(4, '0')}`, woId: id, customer: base.customer, amount: 5000, total: 5250, status: 'open', issued: ago(60), due: ago(30) });
    } else {
      workOrders.push({ ...base, quoteAcceptedAt: ago(1), contractorPaidAt: ago(2), auction: { status: 'closed', winnerId: 'CON-1', bids: [{ contractorId: 'CON-1', price: 4000, status: 'won' }] } });
    }
  }
}

const trueCount = 300;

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
      invoices,
      roofing: { workOrders, contractors: [{ id: 'CON-1', name: 'Northline Roofing', company: 'Northline Roofing', city: 'Calgary', active: true }], estimates: [], quotes: [], outsidePartners: [] },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own figure counts every job in the book. */
const lean = await (await api('/state?lean=1')).json();
const jobs = lean.sums && lean.sums.jobs;
assert.ok(jobs, 'the office answered no job figures with the first page');
assert.equal(jobs.atRisk, trueCount, `the office counts ${jobs.atRisk} jobs at risk, not ${trueCount}`);
assert.equal(jobs.count, 400, `the office holds ${jobs.count} jobs, not 400`);
console.log(`the office counts ${trueCount} jobs at risk over 400 jobs: 100 with no partner, 100 open 40 days and 100 with an invoice 60 days old`);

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

  const dash = await screen('#/owner-dashboard', /Jobs at risk/i);
  const at = dash.search(/Jobs at risk/i);
  const card = at >= 0 ? dash.slice(at, at + 420) : dash.slice(0, 400);
  assert.ok(at >= 0, `the dashboard shows no jobs at risk card: ${JSON.stringify(dash.slice(0, 300))}`);
  assert.match(card, new RegExp(`${trueCount} to look at`, 'i'), `the card does not say ${trueCount} to look at: ${JSON.stringify(card.slice(0, 240))}`);
  assert.match(card, /No partner after 10 days/, 'the card does not list the jobs with no partner');
  assert.doesNotMatch(card, /\b100 to look at\b/i, 'the card still counts the page');
  console.log(`the dashboard says ${trueCount} jobs to look at and lists the jobs with no partner`);

  assert.ok(held.size > 0 && held.size <= 100 && held.size < 400, `the device holds ${held.size} of 400 jobs, which is not a page`);
  console.log(`the jobs at risk card read ${held.size} of 400 jobs on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact jobs at risk passed: the jobs at risk count comes from the office');
