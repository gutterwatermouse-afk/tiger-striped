// Any account with a sign-in can buy super tokens: customers, crew members
// and the owner/administrator. They pay by card (Stripe) or Interac e-Transfer
// at the same price ($8.50 + GST for 2 super tokens = 1,700 Super XP).
//
//   npm run build && source scripts/browser-env.sh && node scripts/test-super-xp-any-account.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3533;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-super-xp-any-'));
const DATA = path.join(DIR, 'store.json');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'any-owner@example.com', TSF_OWNER_PASSWORD: 'AnyAccountTest26!', RESEND_API_KEY: '' },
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
  try { if ((await fetch(`${TARGET}api/health`)).ok) break; } catch {}
  await sleep(250);
}

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(500);
}
const waitModalGone = (page) => page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('**/api/**', (route) => route.abort());
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);
  await waitForApp(page);

  await page.evaluate(async ({ key }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const d = new Date();
    const seatMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const partner = {
      id: 'C-ANY', name: 'Any Partner', company: 'Any Roofing', email: 'any@example.com', phone: '403-555-0100', city: 'Calgary',
      crew: 1, crews: ['Crew One'], rating: 4.8, reviews: 0, jobsDone: 0, subscription: 'active', seatPaidMonth: seatMonth,
      last4: '1234', joined: '2026-01-15', safety: 'A', onTime: 98, walletBalance: 50, walletTxns: [], bidFeesPaid: 0, bids: 0,
    };
    state.customers = [{ id: 'CUST-ANY', name: 'Customer Casey', email: 'customer@example.com', phone: '403-555-0101', address: '1 Any Street', city: 'Calgary', since: '2026-01-15' }];
    state.role = 'customer';
    state.customerSession = 'customer@example.com';
    state.staffSession = '';
    state.staffContractorId = null;
    state.ownerEmail = 'any-owner@example.com';
    state.ownerName = 'Any Owner';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'customer@example.com' };
    state.profile = { ...(state.profile || {}), email: 'customer@example.com', name: 'Customer Casey' };
    state.staffAccounts = [{
      id: 'STAFF-W', email: 'crew@example.com', role: 'worker', refId: 'C-ANY', name: 'Crew Casey', company: 'Any Roofing', crew: 'Crew One', created: new Date().toISOString(), status: 'active',
    }];
    state.alerts = [];
    state.audit = [];
    state.roofing = {
      ...(state.roofing || {}),
      contractors: [partner],
      salesStaff: [],
      workOrders: [],
      crewLog: [],
      savedWorkOrders: [],
      xpSpend: [],
      xpEarn: [],
      superWallets: [],
    };
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY });
  await page.goto('about:blank');

  const readState = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || '{}'), KEY);
  const walletOf = async (kind, key) => {
    const state = await readState();
    return ((state.roofing?.superWallets || []).find((w) => w && w.kind === kind && String(w.key || '').toLowerCase() === key.toLowerCase())) || null;
  };
  const switchRole = async (role, hash) => {
    await page.evaluate(({ key, role }) => {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      state.alerts = [];
      if (role === 'worker') {
        state.role = 'worker';
        state.customerSession = '';
        state.staffSession = 'crew@example.com';
        state.staffContractorId = 'C-ANY';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'crew@example.com' };
        state.profile = { ...(state.profile || {}), email: 'crew@example.com', name: 'Crew Casey' };
      } else if (role === 'admin') {
        state.role = 'admin';
        state.customerSession = '';
        state.staffSession = '';
        state.staffContractorId = null;
        state.ownerEmail = 'any-owner@example.com';
        state.ownerName = 'Any Owner';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'any-owner@example.com' };
        state.profile = { ...(state.profile || {}), email: 'any-owner@example.com', name: 'Any Owner' };
      }
      localStorage.setItem(key, JSON.stringify(state));
    }, { key: KEY, role });
    await page.goto('about:blank');
    await page.goto(`${TARGET}${hash}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
  };

  /* ---------- Customer buys 2 super tokens by Interac e-Transfer ---------- */
  await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#customer-super-xp-open', { timeout: 15_000 });
  const custStart = await page.evaluate(() => ({
    tokens: document.querySelector('#customer-super-tokens')?.dataset.tokens || '',
    xp: document.querySelector('#customer-super-tokens')?.dataset.superXp || '',
    text: document.querySelector('#customer-super-xp')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(custStart.tokens, '0', `Customer chip starts at ${custStart.tokens} tokens, not 0.`);
  assert.equal(custStart.xp, '0', `Customer chip starts at ${custStart.xp} Super XP, not 0.`);
  assert.ok(custStart.text.includes('$8.50 + GST') && custStart.text.includes('1,700 Super XP'), `Customer Super XP card text is wrong: ${custStart.text}`);

  await page.locator('#customer-super-xp-open').click();
  await page.waitForSelector('#modal-root #super-xp-tokens', { timeout: 10_000 });
  const custModal = await page.evaluate(() => ({
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    payOptions: [...document.querySelectorAll('#super-xp-pay option')].map((o) => o.value),
    payValue: document.getElementById('super-xp-pay')?.value || '',
  }));
  assert.ok(custModal.text.includes('Customer') && custModal.text.includes('$8.50 + GST') && custModal.text.includes('1,700 Super XP'), `Customer Buy Super XP modal text is wrong: ${custModal.text}`);
  assert.ok(!custModal.text.includes('partner funds'), `Customer Buy Super XP modal mentions partner funds: ${custModal.text}`);
  assert.deepEqual(custModal.payOptions, ['card', 'etransfer'], `Customer pay options are ${JSON.stringify(custModal.payOptions)}.`);
  await page.fill('#super-xp-tokens', '2');
  await page.selectOption('#super-xp-pay', 'etransfer');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const w = (s.roofing?.superWallets || []).find((x) => x.kind === 'customer');
    return Boolean(w && w.superXp === 1700);
  }, KEY, { timeout: 10_000 });
  const custWallet = await walletOf('customer', 'customer@example.com');
  assert.ok(custWallet, 'Customer Super XP wallet was not created.');
  assert.equal(custWallet.superXp, 1700, `Customer Super XP is ${custWallet.superXp}, not 1700.`);
  assert.equal(custWallet.superXpHistory[0]?.paidWith, 'etransfer', `Customer e-Transfer history paidWith is ${custWallet.superXpHistory[0]?.paidWith}.`);
  assert.equal(custWallet.superXpHistory[0]?.amount, 8.93, `Customer e-Transfer history amount is ${custWallet.superXpHistory[0]?.amount}.`);
  assert.equal(custWallet.superXpHistory[0]?.base, 8.5, `Customer e-Transfer history base is ${custWallet.superXpHistory[0]?.base}.`);
  assert.equal(custWallet.superXpHistory[0]?.gst, 0.43, `Customer e-Transfer history gst is ${custWallet.superXpHistory[0]?.gst}.`);
  let stateNow = await readState();
  assert.ok((stateNow.audit || []).some((a) => a.action === 'Super XP bought' && String(a.outcome || '').includes('Interac e-Transfer') && String(a.outcome || '').includes('Customer')), 'Audit is missing the customer e-Transfer Super XP buy.');

  /* ---------- Customer buys 1 super token by card (demo fallback) ---------- */
  await page.waitForSelector('#customer-super-tokens[data-tokens="2"]', { timeout: 10_000 });
  await page.locator('#customer-super-xp-open').click();
  await page.waitForSelector('#modal-root #super-xp-tokens', { timeout: 10_000 });
  await page.fill('#super-xp-tokens', '1');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const w = (s.roofing?.superWallets || []).find((x) => x.kind === 'customer');
    return Boolean(w && w.superXp === 2550);
  }, KEY, { timeout: 10_000 });
  const custWallet2 = await walletOf('customer', 'customer@example.com');
  assert.equal(custWallet2.superXp, 2550, `Customer Super XP after card buy is ${custWallet2.superXp}, not 2550.`);
  assert.equal(custWallet2.superXpHistory[0]?.paidWith, 'card', `Customer card history paidWith is ${custWallet2.superXpHistory[0]?.paidWith}.`);
  assert.equal(custWallet2.superXpHistory[0]?.amount, 4.46, `Customer card history amount is ${custWallet2.superXpHistory[0]?.amount}.`);
  const custHistoryText = await page.evaluate(() => document.querySelector('#customer-super-xp')?.textContent.replace(/\s+/g, ' ').trim() || '');
  await page.waitForSelector('#customer-super-tokens[data-tokens="3"]', { timeout: 10_000 });

  /* ---------- Crew member buys 2 super tokens by e-Transfer ---------- */
  await switchRole('worker', '#/crew');
  await page.waitForSelector('#crew-super-xp-open', { timeout: 15_000 });
  const crewStart = await page.evaluate(() => ({
    tokens: document.querySelector('#crew-super-tokens')?.dataset.tokens || '',
    xp: document.querySelector('#crew-super-tokens')?.dataset.superXp || '',
    text: document.querySelector('#crew-xp')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(crewStart.tokens, '0', `Crew chip starts at ${crewStart.tokens} tokens, not 0.`);
  assert.equal(crewStart.xp, '0', `Crew chip starts at ${crewStart.xp} Super XP, not 0.`);
  assert.ok(crewStart.text.includes('$8.50 + GST') && crewStart.text.includes('1,700 Super XP'), 'Crew XP card is missing the Super XP note.');

  await page.locator('#crew-super-xp-open').click();
  await page.waitForSelector('#modal-root #super-xp-tokens', { timeout: 10_000 });
  const crewModal = await page.evaluate(() => ({
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    payOptions: [...document.querySelectorAll('#super-xp-pay option')].map((o) => o.value),
  }));
  assert.ok(crewModal.text.includes('Crew member') && crewModal.text.includes('$8.50 + GST'), `Crew Buy Super XP modal text is wrong: ${crewModal.text}`);
  assert.ok(!crewModal.text.includes('partner funds'), `Crew Buy Super XP modal mentions partner funds: ${crewModal.text}`);
  assert.deepEqual(crewModal.payOptions, ['card', 'etransfer'], `Crew pay options are ${JSON.stringify(crewModal.payOptions)}.`);
  await page.fill('#super-xp-tokens', '2');
  await page.selectOption('#super-xp-pay', 'etransfer');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const w = (s.roofing?.superWallets || []).find((x) => x.kind === 'worker');
    return Boolean(w && w.superXp === 1700);
  }, KEY, { timeout: 10_000 });
  const crewWallet = await walletOf('worker', 'crew@example.com');
  assert.ok(crewWallet, 'Crew Super XP wallet was not created.');
  assert.equal(crewWallet.superXp, 1700, `Crew Super XP is ${crewWallet.superXp}, not 1700.`);
  assert.equal(crewWallet.superXpHistory[0]?.paidWith, 'etransfer', `Crew history paidWith is ${crewWallet.superXpHistory[0]?.paidWith}.`);
  await page.waitForSelector('#crew-super-tokens[data-tokens="2"]', { timeout: 10_000 });

  /* ---------- Owner/administrator buys 2 super tokens by card ---------- */
  await switchRole('admin', '#/xp-leaderboard');
  await page.waitForSelector('#admin-super-xp-open', { timeout: 15_000 });
  const adminStart = await page.evaluate(() => ({
    tokens: document.querySelector('#admin-super-tokens')?.dataset.tokens || '',
    xp: document.querySelector('#admin-super-tokens')?.dataset.superXp || '',
  }));
  assert.equal(adminStart.tokens, '0', `Admin chip starts at ${adminStart.tokens} tokens, not 0.`);
  assert.equal(adminStart.xp, '0', `Admin chip starts at ${adminStart.xp} Super XP, not 0.`);
  await page.locator('#admin-super-xp-open').click();
  await page.waitForSelector('#modal-root #super-xp-tokens', { timeout: 10_000 });
  const adminModal = await page.evaluate(() => ({
    text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
    payOptions: [...document.querySelectorAll('#super-xp-pay option')].map((o) => o.value),
  }));
  assert.ok(adminModal.text.includes('Administrator') && adminModal.text.includes('$8.50 + GST'), `Admin Buy Super XP modal text is wrong: ${adminModal.text}`);
  assert.ok(!adminModal.text.includes('partner funds'), `Admin Buy Super XP modal mentions partner funds: ${adminModal.text}`);
  assert.deepEqual(adminModal.payOptions, ['card', 'etransfer'], `Admin pay options are ${JSON.stringify(adminModal.payOptions)}.`);
  await page.fill('#super-xp-tokens', '2');
  await page.locator('#modal-root .modal button[type="submit"]').click();
  await waitModalGone(page);
  await page.waitForFunction((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    const w = (s.roofing?.superWallets || []).find((x) => x.kind === 'admin');
    return Boolean(w && w.superXp === 1700);
  }, KEY, { timeout: 10_000 });
  const adminWallet = await walletOf('admin', 'any-owner@example.com');
  assert.ok(adminWallet, 'Admin Super XP wallet was not created.');
  assert.equal(adminWallet.superXp, 1700, `Admin Super XP is ${adminWallet.superXp}, not 1700.`);
  assert.equal(adminWallet.superXpHistory[0]?.paidWith, 'card', `Admin history paidWith is ${adminWallet.superXpHistory[0]?.paidWith}.`);
  await page.waitForSelector('#admin-super-tokens[data-tokens="2"]', { timeout: 10_000 });

  /* ---------- Office table, history and Money card include all accounts ---------- */
  await page.waitForSelector('#xp-super-partners', { timeout: 15_000 });
  const office = await page.evaluate(() => ({
    rows: [...document.querySelectorAll('#xp-super-partners tr[data-partner-id]')].map((tr) => tr.textContent.replace(/\s+/g, ' ').trim()),
    history: [...document.querySelectorAll('#xp-super-history .super-xp-row')].map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
    text: document.querySelector('#xp-super-partners')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(office.rows.some((t) => t.includes('Customer Casey') && t.includes('Customer')), `Office Super XP table has no customer row: ${JSON.stringify(office.rows)}`);
  assert.ok(office.rows.some((t) => t.includes('Crew Casey') && t.includes('Crew member')), `Office Super XP table has no crew row: ${JSON.stringify(office.rows)}`);
  assert.ok(office.rows.some((t) => t.includes('Any Owner') && t.includes('Administrator')), `Office Super XP table has no admin row: ${JSON.stringify(office.rows)}`);
  assert.ok(office.history.some((t) => t.includes('Customer Casey') && t.includes('Customer') && t.includes('8.93') && t.includes('Interac e-Transfer')), `Office Super XP history is missing the customer e-Transfer buy: ${JSON.stringify(office.history)}`);
  assert.ok(office.history.some((t) => t.includes('Crew Casey') && t.includes('Crew member')), `Office Super XP history is missing the crew buy: ${JSON.stringify(office.history)}`);
  assert.ok(office.history.some((t) => t.includes('Any Owner') && t.includes('Administrator')), `Office Super XP history is missing the admin buy: ${JSON.stringify(office.history)}`);

  await page.goto(`${TARGET}#/money`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#money-super-xp', { timeout: 15_000 });
  const money = await page.evaluate(() => {
    const card = document.querySelector('#money-super-xp');
    const rows = [...(card?.querySelectorAll('tr[data-partner-id]') || [])].map((tr) => ({
      id: tr.dataset.partnerId,
      tokens: tr.dataset.fundTokens,
      base: tr.dataset.fundBase,
      text: tr.textContent.replace(/\s+/g, ' ').trim(),
    }));
    const st = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
    return {
      totalFundTokens: card?.dataset.fundTokens || '',
      totalFundBase: card?.dataset.fundBase || '',
      totalXpProfit: card?.dataset.xpProfit || '',
      rows,
      wallets: st.roofing?.superWallets || [],
    };
  });
  assert.equal(money.totalXpProfit, '0', `Money XP profit is ${money.totalXpProfit}, not 0.`);
  assert.equal(money.totalFundTokens, '7', `Money fund tokens is ${money.totalFundTokens}, not 7.`);
  assert.equal(money.totalFundBase, '29.75', `Money fund base is ${money.totalFundBase}, not 29.75.`);
  assert.equal(money.rows.length, 3, `Money Super XP card has ${money.rows.length} account rows, not 3.`);
  for (const w of money.wallets) {
    const row = money.rows.find((r) => r.id === w.id);
    assert.ok(row, `Money Super XP card has no row for wallet ${w.id}.`);
    assert.equal(row.tokens, String((w.superXpHistory || []).filter((r) => r.type === 'buy').reduce((n, r) => n + Math.abs(Number(r.tokens) || 0), 0)), `Money tokens for ${w.kind} are wrong.`);
  }
  const allAudits = (await readState()).audit || [];
  const buyAudits = allAudits.filter((a) => a.action === 'Super XP bought');
  assert.equal(buyAudits.length, 4, `Audit has ${buyAudits.length} Super XP bought entries, not 4.`);
  assert.ok(buyAudits.some((a) => String(a.outcome || '').includes('Administrator')), 'Audit is missing the administrator Super XP buy.');
  assert.ok(buyAudits.some((a) => String(a.outcome || '').includes('Crew member')), 'Audit is missing the crew member Super XP buy.');
  assert.ok(buyAudits.some((a) => String(a.outcome || '').includes('Customer')), 'Audit is missing the customer Super XP buy.');

  assert.deepEqual(errors, [], `Page errors happened: ${JSON.stringify(errors)}`);
  console.log('PASS Super XP can be bought by customer, crew and owner accounts.');
} finally {
  await browser.close();
  stop();
}
