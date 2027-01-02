// The office adds up the jobs and the payroll too, so those screens are exact on
// one page.
//
//   node scripts/test-exact-jobs-payroll.mjs
//
// Jobs and payroll are read a page at a time, so a screen that counts its own rows
// counts only the rows this device holds. The office now adds up every job and
// every saved pay run itself and sends the figures with the first answer. This
// check puts 300 jobs, 20 people and 43 pay runs in an office, checks the office's
// own figures are the true ones, then signs in and reads the figures on the two
// screens from a device that holds only a page.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3471;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-jobs-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactJobs2026!';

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

/* The office: 300 jobs, 20 people, 43 pay runs. */
const ended = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
const jobs = [];
for (let at = 0; at < 150; at += 1) jobs.push({ id: `WO-A${at}`, status: 'awarded', estimate: 5000 + at * 10, auction: { status: 'closed', winnerId: 'C-01' } });
for (let at = 0; at < 100; at += 1) jobs.push({ id: `WO-B${at}`, status: 'completed', estimate: 3000 + at * 5, auction: { status: 'closed', winnerId: 'C-02' } });
for (let at = 0; at < 50; at += 1) jobs.push({ id: `WO-C${at}`, status: 'open', estimate: 1000, auction: { status: 'open', endsAt: ended } });
for (let at = 0; at < 10; at += 1) jobs.push({ id: `WO-D${at}`, status: 'draft', estimate: 9000, auction: {} });

/* More people than one page holds, so the payroll count can only be right from
   the office's own figure. */
const people = Array.from({ length: 400 }, (unused, at) => ({ id: `PE-${at}`, name: `Person ${at}`, active: at > 9, hourly: 40 }));
const run = (at, voided) => ({
  id: `PR-${at}`,
  periodStart: '2026-11-01',
  periodEnd: '2026-11-15',
  payDate: '2026-11-20',
  voided,
  lines: [{ employeeId: `PE-${at % 400}`, gross: 2000, net: 1500 }],
  totals: { gross: 2000, cpp: 100, cpp2: 5, ei: 30, federalTax: 200, albertaTax: 80, net: 1500 },
});
const runs = [];
for (let at = 0; at < 40; at += 1) runs.push(run(at, false));
for (let at = 40; at < 43; at += 1) runs.push(run(at, true));

const trueWon = jobs.filter((j) => ['awarded', 'completed', 'closed'].includes(j.status) || j.auction?.status === 'closed').length;
const trueCompleted = jobs.filter((j) => j.status === 'completed').length;
const trueInProgress = trueWon - trueCompleted;
const trueAuctions = jobs.filter((j) => j.auction?.status === 'open').length;
const trueValue = jobs.filter((j) => !['draft', 'archived', 'cancelled'].includes(j.status)).reduce((n, j) => n + Number(j.estimate || 0), 0);
const trueActive = people.filter((p) => p.active !== false).length;
const trueLive = runs.filter((r) => r.voided !== true).length;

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
      customers: Array.from({ length: 20 }, (unused, at) => ({ id: `CUS-${at}`, name: `Customer ${at}`, email: `customer${at}@example.com` })),
      roofing: { workOrders: jobs, estimates: [], quotes: [] },
      payroll: { employees: people, runs },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own figures come with the first answer, and they are the true ones. */
const lean = await (await api('/state?lean=1')).json();
assert.ok(lean.sums && lean.sums.jobs && lean.sums.payroll, 'the office answered no job or payroll figures with the first page');
const jobSums = lean.sums.jobs;
const paySums = lean.sums.payroll;
assert.equal(jobSums.count, jobs.length, `the office counts ${jobSums.count} jobs, not ${jobs.length}`);
assert.equal(jobSums.won, trueWon, `the office counts ${jobSums.won} won jobs, not ${trueWon}`);
assert.equal(jobSums.inProgress, trueInProgress, `the office counts ${jobSums.inProgress} jobs in progress, not ${trueInProgress}`);
assert.equal(jobSums.completed, trueCompleted, `the office counts ${jobSums.completed} completed jobs, not ${trueCompleted}`);
assert.equal(jobSums.auctionOpen, trueAuctions, `the office counts ${jobSums.auctionOpen} open auctions, not ${trueAuctions}`);
assert.equal(jobSums.value, trueValue, `the office adds up ${jobSums.value} of work, not ${trueValue}`);
assert.equal(paySums.employees, people.length, `the office counts ${paySums.employees} people, not ${people.length}`);
assert.equal(paySums.activeEmployees, trueActive, `the office counts ${paySums.activeEmployees} people on the payroll, not ${trueActive}`);
assert.equal(paySums.runs, runs.length, `the office counts ${paySums.runs} pay runs, not ${runs.length}`);
assert.equal(paySums.liveRuns, trueLive, `the office counts ${paySums.liveRuns} live pay runs, not ${trueLive}`);
assert.equal(paySums.gross, 80000, `the office adds up ${paySums.gross} gross pay, not 80000`);
assert.equal(paySums.net, 60000, `the office adds up ${paySums.net} net pay, not 60000`);
console.log(`the office adds up ${trueWon} won jobs, ${trueCompleted} completed, ${trueAuctions} open auctions, ${trueActive} on the payroll and ${trueLive} live pay runs`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const held = new Map();
  page.on('response', async (res) => {
    if (!/\/api\/rows/.test(res.url())) return;
    try {
      const data = JSON.parse(await res.text());
      const rows = (data && data.lists && data.lists.workOrders && data.lists.workOrders.rows) || [];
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

  /* The jobs screen shows the office's counts, from a page of jobs. */
  await page.evaluate(() => { location.hash = '#/jobs-in-progress'; });
  let wonShown = '';
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    wonShown = await page.evaluate(() => (document.querySelector('#app')?.innerText || ''));
    if (new RegExp(`Jobs won\\s*${trueWon}\\b`, 'i').test(wonShown)) break;
    await sleep(1_000);
  }
  assert.match(wonShown, new RegExp(`Jobs won\\s*${trueWon}\\b`, 'i'), `the jobs screen does not show ${trueWon} won jobs`);
  assert.match(wonShown, new RegExp(`Completed\\s*${trueCompleted}\\b`, 'i'), `the jobs screen does not show ${trueCompleted} completed jobs`);
  assert.ok(held.size > 0 && held.size < 300, `the device holds ${held.size} jobs, which is not a page`);
  console.log(`the jobs screen shows the office counts from ${held.size} of ${jobs.length} jobs on the device`);

  /* The payroll screen shows the office's counts, from a page of people and runs. */
  await page.evaluate(() => { location.hash = '#/payroll'; });
  let payShown = '';
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    payShown = await page.evaluate(() => (document.querySelector('#app')?.innerText || ''));
    if (new RegExp(`${trueActive} on payroll`).test(payShown)) break;
    await sleep(1_000);
  }
  assert.match(payShown, new RegExp(`${trueActive} on payroll`), `the payroll screen does not show ${trueActive} on payroll`);
  assert.equal(await page.locator('#rows-rest-note').count(), 0, 'the payroll screen carries a note about covering part of the records');
  console.log(`the payroll screen shows ${trueActive} on payroll from ${people.length} people in the office`);

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact jobs and payroll passed: the office adds up the figures, and the screens are exact on one page');
