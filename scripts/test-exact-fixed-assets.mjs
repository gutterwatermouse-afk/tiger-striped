// The opening asset balances, the assets and their depreciation come from the office.
//
//   node scripts/test-exact-fixed-assets.mjs
//
// This is stage seven of moving the ledger to the office. The opening entries,
// each asset bought since and every month's depreciation were built on a phone,
// when its own accounting screens were opened, out of the owned list that phone
// held. A fresh office showed nothing in those accounts, and the balance sheet's
// property lines were the device's own. The office posts the same lines from the
// owned list it holds now: the asset side of the opening at cost with the
// owner's equity that paid for it, each later purchase out of the bank, and one
// month's depreciation. This check puts four assets in an office with no bills,
// signs in on a fresh browser, and reads the sheet and the profit and loss.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3497;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-assets-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactAssets2026!';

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

/* Four assets, all bought in January 2026 and all held when the books were
   opened on 1 February 2026, so all four sit in the opening balances at cost:
   $400,000 of land to 1400, a $600,000 building to 1450 and $144,000 of truck
   and tools to 1500, against $1,144,000 of owner's equity (3100).
   The building is written off over 25 years at $2,000 a month to 1490, the
   truck over 7 years at $1,000 a month and the tools over 5 years at $1,000 a
   month, both to 1590. Land never depreciates. The office holds no bill, no job
   and no pay run, so the whole book is the property. */
const owned = [
  { id: 'OWN-LAND', name: 'Yard', group: 'Land', itemId: 'land-yard', price: 400000, at: '2026-01-05', city: 'Calgary' },
  { id: 'OWN-BLDG', name: 'Shop & yard building', group: 'Facilities', itemId: 'shop', price: 600000, at: '2026-01-05', city: 'Calgary' },
  { id: 'OWN-TRUCK', name: 'F-350 flat deck', group: 'Vehicles', itemId: 'truck-1', price: 84000, at: '2026-01-05', city: 'Calgary' },
  { id: 'OWN-TOOLS', name: 'Roofing tools', group: 'Equipment', itemId: 'eq-tools', price: 60000, at: '2026-01-05', city: 'Calgary' },
];

/* What the sheet and the profit and loss must carry, worked out by hand. The
   months run from the bought month to this one, and no asset goes past the end
   of its life. */
const round2 = (n) => Math.round(n * 100) / 100;
const now = new Date();
const months = Math.max(1, (now.getUTCFullYear() - 2026) * 12 + now.getUTCMonth() + 1);
const depBuilding = round2(2000 * Math.min(months, 300));
const depTruck = round2(1000 * Math.min(months, 84));
const depTools = round2(1000 * Math.min(months, 60));
const depTotal = round2(depBuilding + depTruck + depTools);
const openingAssets = 400000 + 600000 + 84000 + 60000;
const bookValue = round2(openingAssets - depTotal);
const trueAccounts = {
  '1400': { dr: 400000, cr: 0 },
  '1450': { dr: 600000, cr: 0 },
  '1490': { dr: 0, cr: depBuilding },
  '1500': { dr: 144000, cr: 0 },
  '1590': { dr: 0, cr: round2(depTruck + depTools) },
  '3100': { dr: 0, cr: openingAssets },
  '6350': { dr: depTotal, cr: 0 },
};
assert.equal(round2(openingAssets - (bookValue + depTotal)), 0, 'the hand figures do not tie');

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
      customers: [],
      invoices: [],
      escrows: [],
      roofing: { workOrders: [], contractors: [], estimates: [], quotes: [], outsidePartners: [] },
      store: { funds: 0, city: 'Calgary', owned },
      accounting: { openedAt: '2026-02-01T00:00:00.000Z' },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 200)}`);

/* The office's own ledger covers the property, so the sheet has the whole book. */
const lean = await (await api('/state?lean=1')).json();
const ledger = lean.sums && lean.sums.ledger;
assert.ok(ledger && ledger.accounts, 'the office answered no ledger with the first page');
assert.equal(ledger.assets, true, 'the office does not say it posts the assets');
assert.equal(ledger.assetCount, owned.length, `the office posted ${ledger.assetCount} of ${owned.length} assets`);
assert.equal(ledger.depreciationMonths, Math.min(months, 300) + Math.min(months, 84) + Math.min(months, 60), `the office posted ${ledger.depreciationMonths} months of depreciation`);
for (const [code, want] of Object.entries(trueAccounts)) {
  const got = ledger.accounts[code] || { dr: 0, cr: 0 };
  assert.equal(got.dr, round2(want.dr), `account ${code} carries a debit of $${got.dr}, not $${round2(want.dr)}`);
  assert.equal(got.cr, round2(want.cr), `account ${code} carries a credit of $${got.cr}, not $${round2(want.cr)}`);
}
const ledgerAccounts = Object.keys(ledger.accounts);
console.log(`the office posts ${owned.length} assets and ${ledger.depreciationMonths} months of depreciation: $${openingAssets.toLocaleString('en-CA')} at cost and $${depTotal.toLocaleString('en-CA')} written off, so $${bookValue.toLocaleString('en-CA')} at book value`);
assert.deepEqual(ledgerAccounts.sort(), Object.keys(trueAccounts).sort(), `the office posts the accounts ${ledgerAccounts.join(', ')}, not the property accounts`);

/* The profit and loss reads the same depreciation from the office's books. */
const booksDep = lean.sums && lean.sums.books && lean.sums.books.total && lean.sums.books.total.byAccount ? lean.sums.books.total.byAccount['6350'] : null;
assert.equal(round2(Number(booksDep) || 0), depTotal, `the books carry $${Number(booksDep) || 0} of depreciation, not $${depTotal}`);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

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
  await sleep(6_000);
  await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').length > 2000, { timeout: 60_000 }).catch(() => null);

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
    if (/Current year earnings/i.test(text)) break;
    await sleep(500);
  }

  /* The sheet's own rows and totals, at the office's figures only. A device
     that still built its own copy would show every one of them twice. */
  assert.match(text, new RegExp(`1400 [^$]*?${money(400000)}`), 'the sheet does not carry the office land');
  assert.match(text, new RegExp(`1450 [^$]*?${money(600000)}`), 'the sheet does not carry the office building');
  assert.match(text, new RegExp(`1500 [^$]*?${money(144000)}`), 'the sheet does not carry the office equipment');
  assert.match(text, new RegExp(`1490 [^$]*?${money(depBuilding)}`), 'the sheet does not carry the office building depreciation');
  assert.match(text, new RegExp(`1590 [^$]*?${money(depTruck + depTools)}`), 'the sheet does not carry the office equipment depreciation');
  assert.match(text, new RegExp(`Property & equipment at book value[^$]*?${money(bookValue)}`), `the sheet does not show $${bookValue} at book value`);
  assert.match(text, new RegExp(`assets [^$]*?${money(bookValue)}`, 'i'), `the sheet does not show $${bookValue} of assets: ${JSON.stringify(text.slice(0, 400))}`);
  assert.match(text, new RegExp(`Total assets[^$]*?${money(bookValue)}`), 'the sheet does not total the office assets');
  assert.match(text, new RegExp(`3000 [^$]*?${money(openingAssets)}|Owner's equity[^$]*?${money(openingAssets)}`), 'the sheet does not carry the owner equity that paid for the assets');
  assert.match(text, new RegExp(`Current year earnings[^$]*?-${money(depTotal)}`), 'the sheet does not carry the depreciation as a loss');
  assert.match(text, new RegExp(`Total liabilities & equity[^$]*?${money(bookValue)}`), 'the sheet does not tie the liabilities and equity to the assets');
  assert.match(text, /ties to assets/, 'the sheet does not say it ties');
  assert.match(text, /the opening asset balances, the assets bought since and their depreciation are the office's own entries/i, 'the sheet does not say the property is the office\'s');
  console.log(`the sheet shows $${openingAssets.toLocaleString('en-CA')} of property at cost, $${depTotal.toLocaleString('en-CA')} written off, $${bookValue.toLocaleString('en-CA')} of assets and ties`);

  /* The device built none of these entries itself. */
  const device = await page.evaluate(() => {
    try {
      return JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}')?.accounting?.journal || [];
    } catch {
      return [];
    }
  });
  const copies = device.filter((e) => /^(asset:|dep:)/.test(String(e && e.key || '')) || (Array.isArray(e && e.lines) && e.lines.some((l) => ['1400', '1450', '1490', '1500', '1590', '6350'].includes(String(l && l.code)))));
  assert.equal(copies.length, 0, `the device still holds ${copies.length} asset ${copies.length === 1 ? 'entry' : 'entries'}`);
  console.log(`the device holds ${device.length} entries of its own and none of the property`);

  /* The profit and loss reads the same depreciation, so the two papers agree. */
  await page.locator('[data-action="acct-tab"][data-id="pl"]').first().click();
  for (let waited = 0; waited < 30_000; waited += 1_000) {
    text = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    if (/Net income/i.test(text) && /6350/.test(text)) break;
    await sleep(500);
  }
  assert.match(text, new RegExp(`6350[^$]*?\\(${money(depTotal)}\\)`), `the profit and loss does not show $${depTotal} of depreciation`);
  assert.match(text, new RegExp(`Net income[^$]*?-${money(depTotal)}`), 'the profit and loss does not carry the depreciation as a loss');
  console.log(`the profit and loss shows the same $${depTotal.toLocaleString('en-CA')} of depreciation and a net income of -$${depTotal.toLocaleString('en-CA')}`);

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  await context.close();
} finally {
  await browser.close();
}

stop();
console.log('exact fixed assets passed: the opening assets and their depreciation come from the office');
