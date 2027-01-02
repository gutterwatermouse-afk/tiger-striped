// The receivables aging buckets come from the office.
//
//   node scripts/test-exact-aging.mjs
//
// The owner dashboard, the accounting portal, Owner's morning and the aged
// receivables paper (W6) added up the page of invoices this device held, so a
// new phone showed a fraction of each age band and nothing said so. The office
// adds up the money still owed in four age bands now. This check puts 1,500
// invoices in an office across four age bands, signs in on a fresh browser, and
// reads the screens while the device holds 100 invoices.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3485;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-aging-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactAging2026!';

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

/* A date this many days back, so the bands do not move with the calendar. */
const back = (days) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
const invoices = [];
let id = 0;
const add = (count, total, days, extra = {}) => {
  for (let at = 0; at < count; at += 1) {
    id += 1;
    invoices.push({ id: `INV-${String(id).padStart(4, '0')}`, customer: `Customer ${(id % 50) + 1}`, total, status: 'open', amountPaid: 0, issued: back(days), due: back(days - 28), ...extra });
  }
};
add(500, 1000, 10);
add(300, 2000, 45);
add(250, 3000, 75);
add(150, 4000, 200);
/* One bill part paid: the band holds what is still owed, not the whole bill. */
add(1, 10000, 45, { amountPaid: 4000 });
/* Paid bills are not owed at all, so they are in no band. */
add(300, 5000, 200, { status: 'paid', amountPaid: 5000 });

const trueAging = { current: 500 * 1000, days31: 300 * 2000 + 6000, days61: 250 * 3000, days90: 150 * 4000 };
const trueCurrent = 500;
const trueDays31 = 301;
const trueDays61 = 250;
const trueDays90 = 150;
const trueOutstanding = trueAging.current + trueAging.days31 + trueAging.days61 + trueAging.days90;
const trueUnpaid = trueCurrent + trueDays31 + trueDays61 + trueDays90;
const trueOver30 = trueAging.days31 + trueAging.days61 + trueAging.days90;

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
      roofing: {
        workOrders: [],
        contractors: [],
        estimates: [],
        quoteRequests: [],
        disputes: [],
        safetySignoffs: [],
        salesStaff: [],
        documents: [],
        weatherCity: 'Calgary',
        weather: { Calgary: { icon: "\u2600\uFE0F", temp: 2, condition: "Clear", city: "Calgary", wind: 5, gust: 0, forecast: [] } },
      },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own age bands cover the whole office. */
const lean = await (await api('/state?lean=1')).json();
const sums = lean.sums && lean.sums.invoices;
const aging = lean.sums && lean.sums.aging;
assert.ok(sums, 'the office answered no money sums with the first page');
assert.ok(aging, 'the office answered no age bands with the first page');
assert.equal(aging.current, trueAging.current, `the office adds up ${aging.current} in the first band, not ${trueAging.current}`);
assert.equal(aging.days31, trueAging.days31, `the office adds up ${aging.days31} at 31 to 60 days, not ${trueAging.days31}`);
assert.equal(aging.days61, trueAging.days61, `the office adds up ${aging.days61} at 61 to 90 days, not ${trueAging.days61}`);
assert.equal(aging.days90, trueAging.days90, `the office adds up ${aging.days90} past 90 days, not ${trueAging.days90}`);
assert.equal(aging.currentCount, trueCurrent, `the office counts ${aging.currentCount} bills in the first band, not ${trueCurrent}`);
assert.equal(aging.days31Count, trueDays31, `the office counts ${aging.days31Count} bills at 31 to 60 days, not ${trueDays31}`);
assert.equal(aging.days61Count, trueDays61, `the office counts ${aging.days61Count} bills at 61 to 90 days, not ${trueDays61}`);
assert.equal(aging.days90Count, trueDays90, `the office counts ${aging.days90Count} bills past 90 days, not ${trueDays90}`);
assert.equal(sums.outstanding, trueOutstanding, `the office adds up ${sums.outstanding} owed, not ${trueOutstanding}`);
assert.equal(sums.unpaidCount, trueUnpaid, `the office counts ${sums.unpaidCount} open bills, not ${trueUnpaid}`);
console.log(`the office adds up $${trueOutstanding.toLocaleString('en-CA')} owed in four bands, and the bands add up to it`);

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
  await sleep(8_000);
  await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').length > 4000, { timeout: 60_000 }).catch(() => null);

  const fmt = (value) => value.toLocaleString('en-CA');
  const money2 = (value) => `\\$${fmt(value)}(?:\\.00)?`;
  /* Each screen is opened by a full load of its own address: the office is busy
     after a heavy screen, and a full load removes any race with its own routing. */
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
  const need = (text, pattern, what) => assert.match(text, pattern, `the screen does not show ${what}: ${JSON.stringify(text.slice(0, 600))}`);

  /* The owner dashboard shows four bands with the bills in each. */
  const dash = await screen('#/owner-dashboard', /Receivables aging/i);
  need(dash, new RegExp(`Current\\s*${money2(trueAging.current)}\\s*\\(${trueCurrent}\\)`, 'i'), `$${fmt(trueAging.current)} current over ${trueCurrent} bills`);
  need(dash, new RegExp(`31\u201360 days\\s*${money2(trueAging.days31)}\\s*\\(${trueDays31}\\)`, 'i'), `$${fmt(trueAging.days31)} at 31 to 60 days`);
  need(dash, new RegExp(`61\u201390 days\\s*${money2(trueAging.days61)}\\s*\\(${trueDays61}\\)`, 'i'), `$${fmt(trueAging.days61)} at 61 to 90 days`);
  need(dash, new RegExp(`90\\+ days\\s*${money2(trueAging.days90)}\\s*\\(${trueDays90}\\)`, 'i'), `$${fmt(trueAging.days90)} past 90 days`);
  console.log(`the owner dashboard shows all four age bands from ${held.size} of ${invoices.length} invoices on the device`);

  /* The accounting portal shows the same four bands. */
  const portal = await screen('#/accounting-portal', /Receivables/i);
  need(portal, new RegExp(`0\u201330 days\\s*${money2(trueAging.current)}`, 'i'), `$${fmt(trueAging.current)} at 0 to 30 days`);
  need(portal, new RegExp(`31\u201360 days\\s*${money2(trueAging.days31)}`, 'i'), `$${fmt(trueAging.days31)} at 31 to 60 days`);
  need(portal, new RegExp(`61\u201390 days\\s*${money2(trueAging.days61)}`, 'i'), `$${fmt(trueAging.days61)} at 61 to 90 days`);
  need(portal, new RegExp(`90\\+ days\\s*${money2(trueAging.days90)}`, 'i'), `$${fmt(trueAging.days90)} past 90 days`);
  need(portal, new RegExp(`Receivables\\s*${money2(trueOutstanding)}`, 'i'), `$${fmt(trueOutstanding)} owed`);
  console.log(`the accounting portal shows the four age bands and $${fmt(trueOutstanding)} owed`);

  /* Owner's morning shows three bands and the money over 30 days. */
  const morning = await screen('#/morning', /0\u201330 days/i);
  need(morning, new RegExp(`0\u201330 days\\s*${money2(trueAging.current)}`, 'i'), `$${fmt(trueAging.current)} at 0 to 30 days`);
  need(morning, new RegExp(`31\u201360 days\\s*${money2(trueAging.days31)}`, 'i'), `$${fmt(trueAging.days31)} at 31 to 60 days`);
  need(morning, new RegExp(`61\\+ days\\s*${money2(trueAging.days61 + trueAging.days90)}`, 'i'), `$${fmt(trueAging.days61 + trueAging.days90)} past 60 days`);
  need(morning, new RegExp(`${money2(trueOver30)} over 30 days`, 'i'), `$${fmt(trueOver30)} over 30 days`);
  console.log(`Owner's morning shows the three bands and $${fmt(trueOver30)} over 30 days`);

  /* The aged receivables paper totals every open bill the office holds. */
  await page.goto(`${LOCAL}#/accounting`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await sleep(2_000);
  const tab = page.locator('[data-action="acct-tab"][data-id="sheets"]');
  await tab.waitFor({ timeout: 60_000 });
  await tab.click();
  const paper = page.locator('[data-action="acct-sheet"][data-id="wp-ar"]');
  await paper.waitFor({ timeout: 60_000 });
  await paper.click();
  let sheet = '';
  let opened = false;
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    /* The pill list also says Aged receivables, so the sheet's own heading is
       what says the paper has opened. */
    const heads = await page.evaluate(() => Array.from(document.querySelectorAll('#app .card-head h3')).map((x) => x.innerText.trim()).join(' | '));
    if (/Aged receivables/i.test(heads)) {
      opened = true;
      break;
    }
    await paper.click().catch(() => null);
    await sleep(1_000);
  }
  assert.ok(opened, 'the aged receivables paper did not open');
  /* The paper writes the count as a plain number, so either form is the same
     figure. The office sums arrive a moment after the first paint, so wait for
     the office totals note before reading the paper. */
  const unpaidText = fmt(trueUnpaid).replace(/,/g, ',?');
  const subRe = new RegExp(`${unpaidText} open invoices \\xB7 \\$${fmt(trueOutstanding)}(?:\\.00)? outstanding`, 'i');
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    sheet = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (subRe.test(sheet) && (sheet.includes('The totals cover all') || sheet.includes('INV-1201'))) break;
    await paper.click().catch(() => null);
    await sleep(1_000);
  }
  need(sheet, subRe, `${trueUnpaid} open bills worth $${fmt(trueOutstanding)}`);
  need(sheet, new RegExp(money2(trueAging.current), 'i'), `$${fmt(trueAging.current)} in the first column`);
  need(sheet, new RegExp(money2(trueAging.days31), 'i'), `$${fmt(trueAging.days31)} in the second column`);
  need(sheet, new RegExp(money2(trueAging.days61 + trueAging.days90), 'i'), `$${fmt(trueAging.days61 + trueAging.days90)} in the 61+ column`);
  assert.ok(sheet.includes('The totals cover all') || sheet.includes('INV-1201'), `the paper neither lists every open invoice nor says the totals cover the office: ${JSON.stringify(sheet.slice(-700))}`);
  console.log(`the aged receivables paper totals $${fmt(trueOutstanding)} over ${trueUnpaid} bills while the device lists a page`);

  assert.ok(held.size > 0 && held.size < 400, `the device holds ${held.size} invoices, which is not a page`);
  console.log(`all four screens read from ${held.size} of ${invoices.length} invoices on the device`);
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('exact aging passed: the age bands on every screen come from the office');
