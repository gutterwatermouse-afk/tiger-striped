// The owner dashboard's jobs at risk cards come from the office too.
//
//   node scripts/test-exact-risk-cards.mjs
//
// The count came from the office (build tb631), but the six cards under it were
// still the jobs this device had read, so a phone that held only healthy jobs
// showed a number with nothing under it. The office lists the jobs now. This check
// puts 400 jobs in an office, signs in on a fresh browser, and reads the cards
// while the device holds the first 100 jobs, which are all healthy.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3493;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-riskcards-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactCards2026!';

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

/* 400 jobs, and the ids sort so the page this device reads is the first 100.
     1-100:   won, paid out, accepted yesterday   -> healthy, no flag
     101-130: no partner, accepted 5 days ago     -> one flag
     131-160: no partner and an invoice 45 days   -> two flags, so listed first
     161-180: won, not paid out, accepted 30 days -> one flag
   The office names 80 jobs at risk and lists the 30 with two flags first. */
const ago = (days) => new Date(Date.now() - days * 86400000).toISOString();
const workOrders = [];
const invoices = [];
for (let n = 1; n <= 400; n += 1) {
  const id = `JOB-${String(n).padStart(4, '0')}`;
  const base = {
    id,
    customer: `Customer ${(n % 40) + 1}`,
    address: `${n} Grove Meadow`,
    city: 'Calgary',
    trade: 'roofing',
    estimate: 5000,
    createdAt: ago(90),
  };
  const won = { status: 'closed', winnerId: 'CON-1', bids: [{ contractorId: 'CON-1', price: 4000, status: 'won' }] };
  if (n <= 100) {
    workOrders.push({ ...base, status: 'awarded', quoteAcceptedAt: ago(1), contractorPaidAt: ago(2), auction: won });
  } else if (n <= 130) {
    workOrders.push({ ...base, status: 'draft', quoteAcceptedAt: ago(5), auction: { status: 'open', bids: [] } });
  } else if (n <= 160) {
    workOrders.push({ ...base, status: 'draft', quoteAcceptedAt: ago(5), auction: { status: 'open', bids: [] } });
    invoices.push({ id: `INV-R-${String(n).padStart(4, '0')}`, woId: id, customer: base.customer, amount: 5000, total: 5250, status: 'open', issued: ago(45), due: ago(15) });
  } else if (n <= 180) {
    workOrders.push({ ...base, status: 'awarded', quoteAcceptedAt: ago(30), auction: won });
  } else {
    workOrders.push({ ...base, status: 'awarded', quoteAcceptedAt: ago(1), contractorPaidAt: ago(2), auction: won });
  }
}

const trueCount = 80;
const CREW = 'crew.check@tigerstriped.ca';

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
      /* A hired crew member, so the check can read the same office as a partner
         and prove the job cards stay with the office. */
      staffAccounts: [{ email: CREW, name: 'Crew Check', role: 'contractor', refId: 'CON-1', status: 'hired', crew: 'Crew A', active: true }],
      applications: [{ id: 'APP-1', email: CREW, name: 'Crew Check', role: 'contractor', status: 'hired', hiredAt: ago(5), phone: '780-555-0100' }],
      roofing: { workOrders, contractors: [{ id: 'CON-1', name: 'Northline Roofing', company: 'Northline Roofing', city: 'Calgary', email: CREW, active: true }], estimates: [], quotes: [], outsidePartners: [] },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own list holds every job at risk, the worst first. */
const lean = await (await api('/state?lean=1')).json();
const jobs = lean.sums && lean.sums.jobs;
assert.ok(jobs, 'the office answered no job figures with the first page');
assert.equal(jobs.atRisk, trueCount, `the office counts ${jobs.atRisk} jobs at risk, not ${trueCount}`);
assert.ok(Array.isArray(jobs.riskRows), 'the office answered no job cards with the count');
assert.equal(jobs.riskRows.length, trueCount, `the office lists ${(jobs.riskRows || []).length} jobs at risk, not ${trueCount}`);
const first = (jobs.riskRows || [])[0] || {};
assert.equal(first.id, 'JOB-0131', `the office lists ${first.id} first, not JOB-0131`);
assert.deepEqual(first.flags, ['No partner after 5 days', 'Invoice 45 days old'], `the first job's flags are ${JSON.stringify(first.flags)}`);
assert.equal(first.address, '131 Grove Meadow', `the first job's address is ${JSON.stringify(first.address)}`);
console.log(`the office names ${trueCount} jobs at risk, the two-flag jobs first, and lists JOB-0131 at 131 Grove Meadow with both flags`);

/* A crew member reads only the contractor-scoped workspace: office sums and
   the job cards do not arrive, because each card names a customer and a job
   address and the dashboard is for the office. */
const issued = await api('/staff/login', { method: 'POST', body: JSON.stringify({ email: CREW, name: 'Crew Check', password: 'CrewCheck2026!', role: 'contractor' }) });
assert.equal(issued.status, 200, `the crew sign-in could not be made: ${issued.status} ${(await issued.text()).slice(0, 200)}`);
const crewCookie = (issued.headers.get('set-cookie') || '').split(';')[0];
const crewLean = await (await fetch(`${LOCAL}api/state?lean=1`, { headers: { cookie: crewCookie } })).json();
assert.equal(crewLean.scoped, 'contractor', `a crew member reads a ${crewLean.scoped || 'unscoped'} workspace, not the contractor-scoped workspace`);
assert.equal(crewLean.sums, undefined, 'a crew member gets office sums and job cards, which are only for the office');
assert.ok(Array.isArray(crewLean.data?.roofing?.workOrders), 'a crew member gets no scoped job list');
assert.ok(!JSON.stringify(crewLean).includes('"riskRows"'), 'a crew member response carries riskRows');
console.log('a crew member reads only the contractor-scoped workspace, with no office sums or job cards');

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
  const card = at >= 0 ? dash.slice(at, at + 520) : dash.slice(0, 500);
  assert.ok(at >= 0, `the dashboard shows no jobs at risk card: ${JSON.stringify(dash.slice(0, 300))}`);
  assert.match(card, new RegExp(`${trueCount} to look at`, 'i'), `the card does not say ${trueCount} to look at: ${JSON.stringify(card.slice(0, 240))}`);
  assert.match(card, /JOB-0131 \xB7 131 Grove Meadow/, `the card does not name the worst job from the office: ${JSON.stringify(card.slice(0, 300))}`);
  assert.match(card, /No partner after 5 days \xB7 Invoice 45 days old/, 'the worst job does not show both of its flags');
  assert.doesNotMatch(card, /JOB-0001\b/, 'the card still lists the healthy jobs from the page');
  assert.doesNotMatch(card, /JOB-0161\b/, 'the card lists more than the six worst jobs');
  console.log(`the dashboard lists JOB-0131 with both flags and does not list the healthy jobs on the page`);

  assert.ok(held.size > 0 && held.size <= 100 && held.size < 400, `the device holds ${held.size} of 400 jobs, which is not a page`);
  console.log(`the jobs at risk cards read ${held.size} of 400 jobs on the device, and none of them is at risk`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact risk cards passed: the jobs at risk cards come from the office');
