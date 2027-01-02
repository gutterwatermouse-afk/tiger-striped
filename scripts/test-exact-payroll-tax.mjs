// The payroll and income tax side of the trial balance comes from the office.
//
//   node scripts/test-exact-payroll-tax.mjs
//
// This is stage three of moving the ledger to the office. The pay runs are read a
// page at a time, and the ledger on a phone never posted a pay run at all, so a
// phone showed no wages, no tax held back and no CPP or EI owed. The office posts
// every live pay run it holds now, and leaves a voided run out. This check puts
// 300 live pay runs and 3 voided ones in an office, signs in on a fresh browser,
// and reads the trial balance and the profit and loss while the device holds no
// pay run beyond a page.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3496;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-payroll-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactPayroll2026!';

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

/* 300 live pay runs and 3 voided ones. Each run pays one person $3,000 gross:
   $150 CPP, $50 EI and $400 income tax held back, so $2,400 net leaves the bank.
   The office also owes the employer's half: $150 CPP and $70 EI. A voided run
   repeats the same figures and must not reach the ledger. */
const people = Array.from({ length: 20 }, (unused, at) => ({ id: `PE-${at}`, name: `Person ${at}`, active: true, payType: 'salary', salary: 78000 }));
const totals = { gross: 3000, cpp: 150, cpp2: 0, ei: 50, federalTax: 300, albertaTax: 100, net: 2400, employerCpp: 150, employerCpp2: 0, employerEi: 70 };
const run = (at, voided) => ({
  id: `PR-${String(at).padStart(3, '0')}`,
  periodStart: '2026-11-01',
  periodEnd: '2026-11-15',
  payDate: '2026-11-20',
  year: 2026,
  voided,
  lines: [{ employeeId: `PE-${at % 20}`, name: `Person ${at % 20}`, gross: 3000, cpp: 150, cpp2: 0, ei: 50, federalTax: 300, albertaTax: 100, net: 2400 }],
  totals,
});
const runs = [];
for (let at = 0; at < 300; at += 1) runs.push(run(at, false));
for (let at = 300; at < 303; at += 1) runs.push(run(at, true));

const LIVE = 300;
const VOID = 3;
const round2 = (n) => Math.round(n * 100) / 100;
const trueAccounts = {
  '6020': { dr: round2(LIVE * totals.gross), cr: 0 },
  '6030': { dr: round2(LIVE * (totals.employerCpp + totals.employerCpp2 + totals.employerEi)), cr: 0 },
  '2210': { dr: 0, cr: round2(LIVE * (totals.federalTax + totals.albertaTax)) },
  '2230': { dr: 0, cr: round2(LIVE * (totals.cpp + totals.cpp2 + totals.employerCpp + totals.employerCpp2)) },
  '2240': { dr: 0, cr: round2(LIVE * (totals.ei + totals.employerEi)) },
  '1000': { dr: 0, cr: round2(LIVE * totals.net) },
};
const trueDr = round2(Object.values(trueAccounts).reduce((n, one) => n + one.dr, 0));
const trueCr = round2(Object.values(trueAccounts).reduce((n, one) => n + one.cr, 0));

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
      customers: Array.from({ length: 5 }, (unused, at) => ({ id: `CUS-${at}`, name: `Customer ${at}`, email: `customer${at}@example.com` })),
      roofing: { workOrders: [], contractors: [], estimates: [], quotes: [], outsidePartners: [] },
      payroll: { employees: people, runs },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own ledger covers every live pay run, and leaves the voided ones
   out. */
const lean = await (await api('/state?lean=1')).json();
const ledger = lean.sums && lean.sums.ledger;
assert.ok(ledger && ledger.accounts, 'the office answered no ledger with the first page');
assert.equal(ledger.payroll, true, 'the office did not say it posts the payroll lines');
assert.equal(ledger.payrollRuns, LIVE, `the office posted ${ledger.payrollRuns} pay runs, not ${LIVE}`);
assert.equal(ledger.payrollVoided, VOID, `the office counted ${ledger.payrollVoided} voided pay runs, not ${VOID}`);
for (const [code, want] of Object.entries(trueAccounts)) {
  const got = ledger.accounts[code] || { dr: 0, cr: 0 };
  assert.equal(got.dr, round2(want.dr), `account ${code} carries a debit of $${got.dr}, not $${round2(want.dr)}`);
  assert.equal(got.cr, round2(want.cr), `account ${code} carries a credit of $${got.cr}, not $${round2(want.cr)}`);
}
assert.equal(trueDr, trueCr, `the expected debits $${trueDr} and credits $${trueCr} do not agree`);
/* The wages are in the books too, so the profit and loss and the income tax
   set-aside see the same payroll as the trial balance. */
const books = lean.sums && lean.sums.books && lean.sums.books.total;
assert.ok(books, 'the office answered no books with the first page');
assert.equal(books.wages, round2(LIVE * totals.gross), `the office adds up $${books.wages} of wages, not $${round2(LIVE * totals.gross)}`);
assert.equal(books.employer, trueAccounts['6030'].dr, `the office adds up $${books.employer} of employer CPP and EI, not $${trueAccounts['6030'].dr}`);
const month = lean.sums.books.months['2026-11'];
assert.ok(month, 'the office answered no November books');
assert.equal(month.wages, trueAccounts['6020'].dr, `the office puts $${month.wages} of wages in November, not $${trueAccounts['6020'].dr}`);
console.log(`the office posts ${LIVE} pay runs: $${trueAccounts['6020'].dr.toLocaleString('en-CA')} of wages, $${trueAccounts['6030'].dr.toLocaleString('en-CA')} of employer CPP and EI, $${trueAccounts['2210'].cr.toLocaleString('en-CA')} of income tax held back and $${trueAccounts['1000'].cr.toLocaleString('en-CA')} of net pay, with the ${VOID} voided runs left out`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const held = new Set();
  page.on('response', async (res) => {
    if (!/\/api\/rows/.test(res.url())) return;
    try {
      const data = JSON.parse(await res.text());
      const rows = (data && data.lists && data.lists.payrollRuns && data.lists.payrollRuns.rows) || [];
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
  for (let waited = 0; waited < 120_000 && !(await open()); waited += 1_000) await sleep(1_000);
  if (!(await open())) {
    const shown = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ').slice(0, 600);
    console.log(`the browser shows: ${shown}`);
    console.log(`errors: ${errors.join(' | ')}`);
  }
  assert.ok(await open(), 'the office did not open after signing in');
  await sleep(8_000);
  await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').length > 4000, { timeout: 60_000 }).catch(() => null);

  const money = (n) => `\\$${n.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  await page.evaluate(() => { location.hash = '#/accounting'; });
  let text = '';
  for (let waited = 0; waited < 60_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Accounting & bookkeeping|The accounting portal/i.test(text)) break;
    await sleep(1_000);
  }
  await page.locator('[data-action="acct-tab"][data-id="balance"]').first().click();
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Trial balance/i.test(text)) break;
    await sleep(500);
  }
  const at = text.search(/Trial balance/i);
  const card = at >= 0 ? text.slice(at) : text;
  assert.ok(at >= 0, `the accounting screen shows no trial balance: ${JSON.stringify(text.slice(0, 300))}`);
  assert.match(card, new RegExp(`6020 [^$]+? ${money(trueAccounts['6020'].dr)}`), 'the trial balance does not carry the office wages');
  assert.match(card, new RegExp(`6030 [^$]+? ${money(trueAccounts['6030'].dr)}`), 'the trial balance does not carry the employer CPP and EI');
  assert.match(card, new RegExp(`2210 [^$]+? ${money(trueAccounts['2210'].cr)}`), 'the trial balance does not carry the income tax held back');
  assert.match(card, new RegExp(`2230 [^$]+? ${money(trueAccounts['2230'].cr)}`), 'the trial balance does not carry the CPP owed to CRA');
  assert.match(card, new RegExp(`2240 [^$]+? ${money(trueAccounts['2240'].cr)}`), 'the trial balance does not carry the EI owed to CRA');
  assert.match(card, /posted by the office from every live pay run it holds/i, 'the trial balance does not say the payroll is the office\'s');
  console.log(`the trial balance shows $${trueAccounts['6020'].dr.toLocaleString('en-CA')} of wages, $${trueAccounts['6030'].dr.toLocaleString('en-CA')} of employer CPP and EI and $${trueAccounts['2210'].cr.toLocaleString('en-CA')} of income tax held back from the office`);

  /* The profit and loss reads the same payroll, so the net income carries it. */
  await page.locator('[data-action="acct-tab"][data-id="pl"]').first().click();
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Gross profit/.test(text) && /6020/.test(text)) break;
    await sleep(500);
  }
  const plAt = text.search(/Gross profit/);
  const pl = plAt >= 0 ? text.slice(plAt) : text;
  assert.match(pl, new RegExp(`6020[^(]*?\\(${money(trueAccounts['6020'].dr)}\\)`), 'the profit and loss does not carry the office wages');
  assert.match(pl, new RegExp(`6030[^(]*?\\(${money(trueAccounts['6030'].dr)}\\)`), 'the profit and loss does not carry the employer CPP and EI');
  assert.ok(pl.includes(`-$${(trueDr).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`), `the net income does not carry the payroll: ${JSON.stringify(pl.slice(0, 400))}`);
  console.log('the profit and loss carries the same wages, so the net income includes the payroll');

  assert.ok(held.size < LIVE, `the device holds ${held.size} pay runs, which is not a page`);
  console.log(`the trial balance read ${held.size} of ${LIVE} live pay runs on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
}

stop();
console.log('exact payroll and income tax passed: the payroll side of the trial balance comes from the office');
