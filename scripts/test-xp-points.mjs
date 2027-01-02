// XP is exact for the contractor partner and for each crew separately.
//
//   node scripts/test-xp-points.mjs
//
// The check runs a real browser against a local server with the API blocked, so
// the seeded office is the one under test. It checks:
//   1. Installed XP: 1 XP per whole 10 bundles installed (floor, never rounded
//      up), added across all the partner's jobs and separately across a crew's
//      own crewInstalled day logs. An open job still pays installed XP but no
//      job-done XP.
//   2. Job-done XP bands with the higher band owning each shared boundary:
//      0-39 = 10, 40-78 = 15, 79-99 = 20, 100-149 = 25, 150-300 = 30, and over
//      300 stays at 30. Jobs at 0, 10, 39, 40, 79, 80, 100, 101, 150, 151,
//      300 and 301 bundles are seeded so 79, 100 and 150 prove the higher band.
//   3. Crew XP is separate from the contractor partner XP. A crew gets the
//      job-done XP for a done job it was named on (even with no logs) or logged
//      at least one bundle on. Another partner's job gives neither this partner
//      nor its crews any XP.
//   4. Placement: partner XP sits above the partner hero card, crew XP sits in
//      its own card before the crews list, the partner cards list shows the
//      partner XP, and the crew portal shows the signed-in crew's XP and the
//      contractor partner XP as two separate figures.
//   5. Leaderboard: the XP leaderboard page ranks partners and crews on two
//      separate boards by exact total XP. C-XP is first among partners at 391,
//      C-OTHER second at 50, C-TRADE third at 40; Crew Alpha (C-XP) is first
//      among crews at 242, Crew Beta second at 179, Crew Alpha at C-OTHER third
//      at 50, Crew Side fourth at 21, Crew Heat fifth at 19, Crew Zero sixth at
//      10. Same-named crews at two partners stay separate rows, and equal XP
//      shares a rank.
//   6. Contractor Today: a contractor partner sees their own partner XP and
//      rank (#n of the partners) in a card above Today's stats, with links to
//      the XP leaderboard and their partner card; a crew login does not get it.
//   7. Trade selector: the XP leaderboard has an All trades tab and one tab for
//      each of the 16 trades. Picking a trade filters both boards to that trade's
//      work orders only: C-TRADE leads Siding at 21 XP with Crew Side at 21, and
//      leads Heating & cooling at 19 XP with Crew Heat at 19. C-TRADE's other
//      trade work does not count on those boards, Roofing keeps C-XP at 391 and
//      leaves C-TRADE out, and a trade with no work shows an empty board.
//   8. Crew access: a crew login can open the XP leaderboard from a link on
//      the My crew page and from the menu. It sees both boards and the trade
//      selector, Siding filters to C-TRADE 21 and Crew Side 21, and partner and
//      crew names on the boards are plain text with no partner card links.
//   9. Time filters, share and crew rank: the XP leaderboard has All time, This
//      year (365 days), This month (30 days), This week (7 days) and Today.
//      Roofing jobs sit 48-60 days back, the Siding job 10 days back and the
//      Heating & cooling job today. This year matches All time, This month shows
//      only C-TRADE 40 with Crew Side 21 and Crew Heat 19, and This week and
//      Today show only C-TRADE 19 and Crew Heat 19. The Share button gives the
//      exact trade and time link. My crew shows Rank #1 of 7 crews for Crew
//      Alpha.
//  10. Crew trades and crew Today trade filter: crew trades come from the work
//      orders the crew was named on or logged work on. C-TRADE's Crew Side
//      shows Siding and Crew Heat shows Heating & cooling on the partner profile
//      and on My crew. Crew Heat's Today has All trades, Siding and Heating &
//      cooling tabs; filtering shows only that trade's job. Crew Heat shows
//      Rank #5 of 7 crews on the all-time crew board. Crew Today also has an
//      All days / Today only filter that works with the trade tabs; Today only
//      keeps jobs with units, a safety sign-off or a finish dated today, so
//      Heating & cooling is the only job shown and Siding + Today only is empty.
//  11. Cards, Today filter and shares: Partner cards has the same trade and
//      time tabs (including Today); a time range filters the cards to partners
//      with work in that range and shows their XP and rank for it. The XP
//      leaderboard Today filter shows C-TRADE 19 and Crew Heat 19; Siding Today
//      is empty. My crew has a Share my rank button that builds a text with the
//      crew name, rank and XP. Partner rank by trade shows on the partner
//      profile and on the contractor Today XP card.
//  12. Crew XP on crew cards and My crew board filters: the partner profile
//      Crews card shows each crew's XP beside its name and trades. The My crew
//      board (The partner's crews) has trade tabs and All time / This year /
//      This month / This week / Today time tabs; they narrow the rows to crews
//      with XP in that view and show each crew's XP and rank for it. Siding +
//      This month shows only Crew Side 21 XP; HVAC + Today shows only Crew Heat
//      19 XP; All trades + Today shows only Crew Heat; Siding + Today is empty.
//  13. XP on crew badges, board rank column and crew card filters: the crew
//      badge in the profile Crews card and the My crew header badge carry XP
//      (Crew Side · 21 XP, Crew Alpha · 242 XP). The My crew board has its own
//      Rank column (#5 of 7 for Crew Heat). The Crew XP cards on the partner
//      profile have trade and time tabs: Siding + This month shows only Crew
//      Side 21 XP, HVAC + Today shows only Crew Heat 19 XP, Siding + Today is
//      empty, and the tabs keep each other's filter in the link.
//  14. Spending XP: a crew login and a signed-in partner get a Spend XP card
//      with available XP and three rewards: Gold name (50 XP), Tiger badge
//      (100 XP) and Crown badge (200 XP). Spending opens a confirmation sheet
//      and lowers only the available balance; career XP and the leaderboard
//      stay the same. Crew Alpha spends 150 XP on Gold name and Tiger badge
//      (242 earned, 92 left) and cannot afford Crown; C-XP spends 350 partner
//      XP on all three (391 earned, 41 left). Crew Heat at 19 XP cannot buy
//      any. Owned rewards show on the cards and board, and Gold name shows in
//      gold. A user who does not own the XP sees no Spend XP card.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3521;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-xp-points-'));
const DATA = path.join(DIR, 'store.json');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'xp-owner@example.com', TSF_OWNER_PASSWORD: 'XpPointsTest26!', RESEND_API_KEY: '' },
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

const daysAgo = (n) => {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Edmonton' });
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};
const testDay = (key) => {
  const m = String(key).match(/^2026-11-(\d{2})$/);
  return m ? daysAgo(60 - (Number(m[1]) - 3)) : key;
};
const shiftDays = (obj) => Object.fromEntries(Object.entries(obj || {}).map(([d, v]) => [testDay(d), v]));

const job = (id, winnerId, bundles, installed, status, crewInstalled, crewName, trade = 'roofing') => ({
  id,
  customer: 'XP Customer',
  customerEmail: 'xp.customer@example.com',
  address: `${id} Street`,
  city: 'Calgary',
  postal: 'T2P 2M5',
  trade,
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  bundles,
  areaSqft: Math.max(100, bundles * 50),
  estimate: 20000,
  status,
  createdAt: '2026-11-01T10:00:00.000Z',
  installed: shiftDays(installed),
  crewInstalled: shiftDays(crewInstalled),
  crewPhotos: [],
  materials: [],
  permits: [],
  safetySignoffs: [],
  auction: {
    status: 'closed',
    winnerId,
    awardedAt: '2026-11-02T10:00:00.000Z',
    manualPricing: true,
    listedPerBundle: 100,
    reservePerBundle: 80,
    bids: [{ id: `B-${id}`, contractorId: winnerId, status: 'won', crewName: crewName || '', perBundle: 100, amount: bundles * 100, at: '2026-11-02T09:00:00.000Z' }],
    watchers: [],
  },
});

const partner = (id, name, company, crews) => ({
  id,
  name,
  company,
  email: `${id.toLowerCase()}@example.com`,
  phone: '403-555-0100',
  city: 'Calgary',
  crew: crews.length,
  crews,
  rating: 4.8,
  reviews: 2,
  jobsDone: 0,
  subscription: 'active',
  seatPaidMonth: '2026-12',
  last4: '1234',
  joined: '2026-01-15',
  safety: 'A',
  onTime: 98,
});

const PARTNER = partner('C-XP', 'Exact Partner', 'Exact XP Roofing', ['Crew Alpha', 'Crew Beta', 'Crew Zero', 'Crew Idle']);
const OTHER = partner('C-OTHER', 'Other Partner', 'Other Roofing', ['Crew Alpha']);
const TRADE = partner('C-TRADE', 'Trade Partner', 'Trade Roofing', ['Crew Side', 'Crew Heat']);

const jobs = [
  job('WO-XP-ZERO', 'C-XP', 0, { '2026-11-01': 0 }, 'completed', {}, 'Crew Zero'),
  job('WO-XP-10', 'C-XP', 10, { '2026-11-03': 4, '2026-11-04': 6 }, 'completed', { 'Crew Alpha': { '2026-11-03': 4, '2026-11-04': 6 } }, 'Crew Alpha'),
  job('WO-XP-39', 'C-XP', 39, { '2026-11-03': 20, '2026-11-04': 19 }, 'completed', { 'Crew Alpha': { '2026-11-03': 20, '2026-11-04': 19 } }, 'Crew Alpha'),
  job('WO-XP-40', 'C-XP', 40, { '2026-11-05': 40 }, 'completed', { 'Crew Alpha': { '2026-11-05': 25 }, 'Crew Beta': { '2026-11-05': 15 } }, 'Crew Alpha'),
  job('WO-XP-79', 'C-XP', 79, { '2026-11-06': 79 }, 'completed', { 'Crew Beta': { '2026-11-06': 79 } }, 'Crew Beta'),
  job('WO-XP-80', 'C-XP', 80, { '2026-11-07': 80 }, 'completed', { 'Crew Alpha': { '2026-11-07': 80 } }, 'Crew Alpha'),
  job('WO-XP-100', 'C-XP', 100, { '2026-11-08': 100 }, 'completed', { 'Crew Alpha': { '2026-11-08': 50 }, 'Crew Beta': { '2026-11-08': 50 } }, 'Crew Alpha'),
  job('WO-XP-101', 'C-XP', 101, { '2026-11-09': 101 }, 'completed', { 'Crew Alpha': { '2026-11-09': 101 } }, 'Crew Alpha'),
  job('WO-XP-150', 'C-XP', 150, { '2026-11-10': 150 }, 'completed', { 'Crew Beta': { '2026-11-10': 150 } }, 'Crew Beta'),
  job('WO-XP-151', 'C-XP', 151, { '2026-11-11': 151 }, 'completed', { 'Crew Alpha': { '2026-11-11': 151 } }, 'Crew Alpha'),
  job('WO-XP-300', 'C-XP', 300, { '2026-11-12': 300 }, 'completed', { 'Crew Beta': { '2026-11-12': 300 } }, 'Crew Beta'),
  job('WO-XP-301', 'C-XP', 301, { '2026-11-13': 301 }, 'completed', { 'Crew Alpha': { '2026-11-13': 301 } }, 'Crew Alpha'),
  job('WO-XP-OPEN', 'C-XP', 60, { '2026-11-14': 15 }, 'awarded', { 'Crew Alpha': { '2026-11-14': 15 } }, 'Crew Alpha'),
  job('WO-XP-OTHER', 'C-OTHER', 200, { '2026-11-15': 200 }, 'completed', { 'Crew Alpha': { '2026-11-15': 200 } }, 'Crew Alpha'),
  job('WO-XP-SIDING', 'C-TRADE', 60, { [daysAgo(10)]: 60 }, 'completed', { 'Crew Side': { [daysAgo(10)]: 60 } }, 'Crew Side', 'siding'),
  job('WO-XP-HVAC', 'C-TRADE', 40, { [daysAgo(0)]: 40 }, 'completed', { 'Crew Heat': { [daysAgo(0)]: 40 } }, 'Crew Heat', 'hvac'),
];

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(500);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('**/api/**', (route) => route.abort());
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);
  await waitForApp(page);

  await page.evaluate(async (key) => {
    localStorage.removeItem(key);
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);

  await page.evaluate(async ({ key, partnerOne, partnerTwo, partnerThree, allJobs }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.staffSession = '';
    state.staffContractorId = null;
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.alerts = [];
    state.audit = [];
    state.staffAccounts = [];
    state.roofing = state.roofing || {};
    state.roofing.contractors = [partnerOne, partnerTwo, partnerThree];
    state.roofing.workOrders = allJobs;
    state.roofing.crewLog = [];
    state.roofing.savedWorkOrders = [];
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, { key: KEY, partnerOne: PARTNER, partnerTwo: OTHER, partnerThree: TRADE, allJobs: jobs });

  /* ---------- Partner card: partner XP and separate crew XP ---------- */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/contractor/C-XP`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp', { timeout: 15_000 });
  await page.waitForSelector('#crew-xp', { timeout: 15_000 });

  const card = await page.evaluate(() => {
    const xp = document.querySelector('#partner-xp');
    const hero = document.querySelector('.player-card.hero');
    const crewXp = document.querySelector('#crew-xp');
    const cards = [...document.querySelectorAll('#app .card')];
    const crewsCard = cards.find((el) => el.querySelector('h3')?.textContent.trim() === 'Crews');
    const tiles = {};
    document.querySelectorAll('#crew-xp [data-crew]').forEach((el) => {
      tiles[el.dataset.crew] = {
        xp: el.dataset.xp,
        trades: el.dataset.trades || '',
        installed: el.dataset.installed,
        installXp: el.dataset.installXp,
        doneJobs: el.dataset.doneJobs,
        doneXp: el.dataset.doneXp,
        text: el.textContent.replace(/\s+/g, ' ').trim(),
      };
    });
    return {
      total: xp?.dataset.xp,
      installed: xp?.dataset.installed,
      installXp: xp?.dataset.installXp,
      doneJobs: xp?.dataset.doneJobs,
      doneXp: xp?.dataset.doneXp,
      totalText: document.querySelector('#partner-xp-total')?.textContent.trim(),
      installText: document.querySelector('#partner-xp-install')?.textContent.trim(),
      jobsText: document.querySelector('#partner-xp-jobs')?.textContent.trim(),
      ruleText: xp?.textContent.replace(/\s+/g, ' ').trim() || '',
      xpAboveHero: Boolean(xp && hero && (xp.compareDocumentPosition(hero) & Node.DOCUMENT_POSITION_FOLLOWING)),
      crewXpBeforeCrews: Boolean(crewXp && crewsCard && (crewXp.compareDocumentPosition(crewsCard) & Node.DOCUMENT_POSITION_FOLLOWING)),
      tiles,
    };
  });

  assert.equal(card.total, '391', `Partner XP is ${card.total}, not 391.`);
  assert.equal(card.installed, '1366', `Partner installed bundles are ${card.installed}, not 1366.`);
  assert.equal(card.installXp, '136', `Partner installed XP is ${card.installXp}, not 136 (floor 1366 / 10).`);
  assert.equal(card.doneJobs, '12', `Partner done jobs are ${card.doneJobs}, not 12.`);
  assert.equal(card.doneXp, '255', `Partner job-done XP is ${card.doneXp}, not 255.`);
  assert.equal(card.totalText, '391 XP', `Partner total shows "${card.totalText}".`);
  assert.equal(card.installText, '136 XP', `Partner installed XP shows "${card.installText}".`);
  assert.equal(card.jobsText, '255 XP', `Partner job-done XP shows "${card.jobsText}".`);
  assert.ok(card.ruleText.includes('0–39 = 10') && card.ruleText.includes('40–78 = 15') && card.ruleText.includes('79–99 = 20') && card.ruleText.includes('100–149 = 25') && card.ruleText.includes('150–300 = 30'), 'The partner XP card does not show the exact non-overlapping switched bands.');
  assert.equal(card.xpAboveHero, true, 'The partner XP card is not above the partner hero card.');
  assert.equal(card.crewXpBeforeCrews, true, 'The crew XP card is not before the crews card.');

  const expectCrew = (name, values) => {
    const tile = card.tiles[name];
    assert.ok(tile, `Crew XP tile for ${name} is missing.`);
    assert.equal(tile.xp, String(values.total), `${name} XP is ${tile.xp}, not ${values.total}.`);
    assert.equal(tile.installed, String(values.installed), `${name} installed bundles are ${tile.installed}, not ${values.installed}.`);
    assert.equal(tile.installXp, String(values.installXp), `${name} installed XP is ${tile.installXp}, not ${values.installXp}.`);
    assert.equal(tile.doneJobs, String(values.doneJobs), `${name} done jobs are ${tile.doneJobs}, not ${values.doneJobs}.`);
    assert.equal(tile.doneXp, String(values.doneXp), `${name} job-done XP is ${tile.doneXp}, not ${values.doneXp}.`);
    assert.ok(tile.text.includes(`${values.total} XP`), `${name} tile does not show ${values.total} XP: ${tile.text}`);
  };
  expectCrew('Crew Alpha', { total: 242, installed: 772, installXp: 77, doneJobs: 8, doneXp: 165 });
  expectCrew('Crew Beta', { total: 179, installed: 594, installXp: 59, doneJobs: 5, doneXp: 120 });
  expectCrew('Crew Zero', { total: 10, installed: 0, installXp: 0, doneJobs: 1, doneXp: 10 });
  expectCrew('Crew Idle', { total: 0, installed: 0, installXp: 0, doneJobs: 0, doneXp: 0 });
  assert.equal(card.tiles['Crew Alpha'].trades, 'roofing', `Crew Alpha profile trades are "${card.tiles['Crew Alpha'].trades}", not roofing.`);
  assert.equal(card.tiles['Crew Idle'].trades, '', `Crew Idle profile trades are "${card.tiles['Crew Idle'].trades}", not empty.`);
  assert.equal(Object.keys(card.tiles).length, 4, 'There should be four crew XP tiles.');
  console.log('partner card: partner XP 391 above the hero, crew XP 242 / 179 / 10 / 0 separate above the crews list, Crew Alpha trades show Roofing');

  /* ---------- Partner cards list: partner XP only, scoped to each partner ---------- */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/contractors/roofing`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('.player-card[href="#/contractor/C-XP"]', { timeout: 15_000 });
  const list = await page.evaluate(() => {
    const read = (id) => {
      const el = document.querySelector(`.player-card[href="#/contractor/${id}"]`);
      return el ? { xp: el.dataset.partnerXp, text: el.textContent.replace(/\s+/g, ' ').trim() } : null;
    };
    return { ours: read('C-XP'), other: read('C-OTHER') };
  });
  assert.equal(list.ours?.xp, '391', `The partner list shows ${list.ours?.xp} XP for C-XP, not 391.`);
  assert.ok(list.ours?.text.includes('391 XP'), `The partner list card does not show 391 XP: ${list.ours?.text}`);
  assert.equal(list.other?.xp, '50', `The other partner shows ${list.other?.xp} XP, not 50 (its own 200-bundle job only).`);
  assert.ok(list.other?.text.includes('50 XP'), `The other partner card does not show 50 XP: ${list.other?.text}`);
  console.log('partner cards list: C-XP shows 391 XP and C-OTHER shows its own 50 XP');

  /* ---------- Partner cards: trade and time filters ---------- */
  const readCards = async (trade, period = '') => {
    await page.goto('about:blank');
    await page.goto(`${TARGET}#/contractors/${trade}${period ? `?period=${period}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await waitForApp(page);
    await page.waitForSelector('#card-period-tabs', { timeout: 15_000 });
    return page.evaluate(() => {
      const cards = {};
      document.querySelectorAll('.player-card[href^="#/contractor/"]').forEach((el) => {
        const id = el.getAttribute('href').split('/').pop();
        cards[id] = { xp: el.dataset.partnerXp || '', rank: el.dataset.xpRank || '', period: el.dataset.period || '', text: el.textContent.replace(/\s+/g, ' ').trim() };
      });
      return {
        trade: document.querySelector('#card-trade-tabs')?.dataset.trade || '',
        period: document.querySelector('#card-period-tabs')?.dataset.period || '',
        periodTabs: [...document.querySelectorAll('#card-period-tabs a')].map((a) => ({ period: a.dataset.period || '', text: a.textContent.trim(), href: a.getAttribute('href') || '', active: a.classList.contains('active') })),
        tradeTabs: [...document.querySelectorAll('#card-trade-tabs a')].map((a) => ({ trade: a.dataset.trade || '', href: a.getAttribute('href') || '', active: a.classList.contains('active') })),
        cards,
        text: document.querySelector('#app')?.innerText.replace(/\s+/g, ' ') || '',
      };
    });
  };
  const cardsAll = await readCards('roofing');
  assert.equal(cardsAll.trade, 'roofing', `Cards trade is "${cardsAll.trade}", not roofing.`);
  assert.equal(cardsAll.period, '', `Cards default period is "${cardsAll.period}", not All time.`);
  assert.deepEqual(cardsAll.periodTabs.map((t) => t.text), ['All time', 'This year', 'This month', 'This week', 'Today'], 'The cards time tabs are not in the expected order.');
  assert.equal(cardsAll.periodTabs.find((t) => t.active)?.text, 'All time', 'Cards default time tab is not All time.');
  assert.equal(cardsAll.cards['C-XP']?.xp, '391', `Cards C-XP roofing XP is ${cardsAll.cards['C-XP']?.xp}, not 391.`);
  assert.equal(cardsAll.cards['C-XP']?.rank, '1', `Cards C-XP roofing rank is ${cardsAll.cards['C-XP']?.rank}, not 1.`);
  assert.equal(cardsAll.cards['C-OTHER']?.xp, '50', `Cards C-OTHER roofing XP is ${cardsAll.cards['C-OTHER']?.xp}, not 50.`);
  assert.equal(cardsAll.periodTabs.find((t) => t.period === 'today')?.href, '#/contractors/roofing?period=today', 'The cards Today tab does not keep the trade.');
  assert.equal(cardsAll.tradeTabs.find((t) => t.trade === 'hvac')?.href, '#/contractors/hvac', 'A cards trade tab has an odd href on All time.');

  const cardsSidingMonth = await readCards('siding', 'month');
  assert.equal(cardsSidingMonth.period, 'month', `Cards Siding period is "${cardsSidingMonth.period}", not month.`);
  assert.equal(cardsSidingMonth.trade, 'siding', `Cards month trade is "${cardsSidingMonth.trade}", not siding.`);
  assert.equal(cardsSidingMonth.periodTabs.find((t) => t.active)?.text, 'This month', 'Cards This month tab is not active.');
  assert.equal(cardsSidingMonth.cards['C-TRADE']?.xp, '21', `Cards C-TRADE Siding month XP is ${cardsSidingMonth.cards['C-TRADE']?.xp}, not 21.`);
  assert.equal(cardsSidingMonth.cards['C-TRADE']?.rank, '1', `Cards C-TRADE Siding month rank is ${cardsSidingMonth.cards['C-TRADE']?.rank}, not 1.`);
  assert.ok(!cardsSidingMonth.cards['C-XP'], 'Cards Siding month shows C-XP with no Siding work in the last 30 days.');
  assert.equal(cardsSidingMonth.tradeTabs.find((t) => t.trade === 'roofing')?.href, '#/contractors/roofing?period=month', 'The cards Roofing tab does not keep the month filter.');
  assert.equal(cardsSidingMonth.periodTabs.find((t) => t.period === 'today')?.href, '#/contractors/siding?period=today', 'The cards Today tab does not keep the Siding filter.');
  assert.ok(cardsSidingMonth.cards['C-TRADE']?.text.includes('XP #1 of 1'), `Cards C-TRADE Siding month does not show its XP rank: ${cardsSidingMonth.cards['C-TRADE']?.text}`);

  const cardsHvacToday = await readCards('hvac', 'today');
  assert.equal(cardsHvacToday.period, 'today', `Cards HVAC period is "${cardsHvacToday.period}", not today.`);
  assert.equal(cardsHvacToday.periodTabs.find((t) => t.active)?.text, 'Today', 'Cards Today tab is not active.');
  assert.equal(cardsHvacToday.cards['C-TRADE']?.xp, '19', `Cards C-TRADE HVAC Today XP is ${cardsHvacToday.cards['C-TRADE']?.xp}, not 19.`);
  assert.ok(!cardsHvacToday.cards['C-XP'], 'Cards HVAC Today shows C-XP with no Heating & cooling work.');
  const cardsRoofingWeek = await readCards('roofing', 'week');
  assert.equal(Object.keys(cardsRoofingWeek.cards).length, 0, `Cards Roofing week has ${Object.keys(cardsRoofingWeek.cards).length} cards, not 0.`);
  assert.ok(cardsRoofingWeek.text.includes('No Roofing cards in this range'), `Cards Roofing week empty state is missing: ${cardsRoofingWeek.text.slice(0, 200)}`);
  console.log('cards filters: 5 time tabs with Today; Siding month shows only C-TRADE 21 XP rank 1 of 1; HVAC Today shows C-TRADE 19 XP; Roofing week is empty');

  /* ---------- XP leaderboard: partners and crews ranked separately ---------- */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/xp-leaderboard`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp-board', { timeout: 15_000 });
  await page.waitForSelector('#crew-xp-board', { timeout: 15_000 });
  const boards = await page.evaluate(() => {
    const read = (selector) => [...document.querySelectorAll(selector)].map((tr) => ({
      partnerId: tr.dataset.partnerId || '',
      crew: tr.dataset.crew || '',
      rank: tr.dataset.rank || '',
      xp: tr.dataset.xp || '',
      text: tr.textContent.replace(/\s+/g, ' ').trim(),
    }));
    return {
      title: document.querySelector('#app h1')?.textContent.trim() || '',
      navLink: Boolean(document.querySelector('#app a[href="#/xp-leaderboard"]')),
      partners: read('#partner-xp-board tbody tr'),
      crews: read('#crew-xp-board tbody tr'),
      tabs: [...document.querySelectorAll('#xp-trade-tabs a')].map((a) => ({ trade: a.dataset.trade || '', text: a.textContent.trim(), href: a.getAttribute('href') || '', active: a.classList.contains('active') })),
    };
  });
  assert.equal(boards.title, 'XP leaderboard', `Leaderboard heading is "${boards.title}".`);
  assert.equal(boards.navLink, true, 'The XP leaderboard menu link is missing.');
  assert.ok(boards.partners.length >= 2, `Expected at least two partner rows, saw ${boards.partners.length}.`);
  assert.equal(boards.partners[0].partnerId, 'C-XP', `First partner row is ${boards.partners[0].partnerId}, not C-XP.`);
  assert.equal(boards.partners[0].rank, '1', `C-XP rank is ${boards.partners[0].rank}, not 1.`);
  assert.equal(boards.partners[0].xp, '391', `C-XP leaderboard XP is ${boards.partners[0].xp}, not 391.`);
  assert.ok(boards.partners[0].text.includes('391') && boards.partners[0].text.includes('Exact XP Roofing'), `C-XP partner row is missing its XP or company: ${boards.partners[0].text}`);
  const otherPartner = boards.partners.find((r) => r.partnerId === 'C-OTHER');
  assert.ok(otherPartner, 'C-OTHER is missing from the partner leaderboard.');
  assert.equal(otherPartner.xp, '50', `C-OTHER leaderboard XP is ${otherPartner.xp}, not 50.`);
  assert.equal(otherPartner.rank, '2', `C-OTHER rank is ${otherPartner.rank}, not 2.`);
  assert.ok(boards.partners.findIndex((r) => r.partnerId === 'C-XP') < boards.partners.findIndex((r) => r.partnerId === 'C-OTHER'), 'C-XP is not ranked above C-OTHER.');
  const tradePartner = boards.partners.find((r) => r.partnerId === 'C-TRADE');
  assert.ok(tradePartner, 'C-TRADE is missing from the all-trades partner leaderboard.');
  assert.equal(tradePartner.xp, '40', `C-TRADE all-trades XP is ${tradePartner.xp}, not 40 (21 siding + 19 heating & cooling).`);
  assert.equal(tradePartner.rank, '3', `C-TRADE all-trades rank is ${tradePartner.rank}, not 3.`);
  assert.equal(boards.tabs.length, 17, `Expected All trades plus 16 trade tabs, saw ${boards.tabs.length}.`);
  assert.equal(boards.tabs[0].text, 'All trades', `The first trade tab is "${boards.tabs[0].text}", not All trades.`);
  assert.equal(boards.tabs[0].active, true, 'All trades is not the active tab on #/xp-leaderboard.');
  const crewRow = (partnerId, crew) => boards.crews.find((r) => r.partnerId === partnerId && r.crew === crew);
  const alpha = crewRow('C-XP', 'Crew Alpha');
  const beta = crewRow('C-XP', 'Crew Beta');
  const otherAlpha = crewRow('C-OTHER', 'Crew Alpha');
  const side = crewRow('C-TRADE', 'Crew Side');
  const heat = crewRow('C-TRADE', 'Crew Heat');
  const zero = crewRow('C-XP', 'Crew Zero');
  const idle = crewRow('C-XP', 'Crew Idle');
  for (const [label, row] of [['Crew Alpha at C-XP', alpha], ['Crew Beta at C-XP', beta], ['Crew Alpha at C-OTHER', otherAlpha], ['Crew Side at C-TRADE', side], ['Crew Heat at C-TRADE', heat], ['Crew Zero at C-XP', zero], ['Crew Idle at C-XP', idle]]) {
    assert.ok(row, `${label} is missing from the crew leaderboard.`);
  }
  assert.equal(alpha.xp, '242', `Crew Alpha at C-XP XP is ${alpha.xp}, not 242.`);
  assert.equal(alpha.rank, '1', `Crew Alpha at C-XP rank is ${alpha.rank}, not 1.`);
  assert.ok(alpha.text.includes('242') && alpha.text.includes('Exact XP Roofing'), `Crew Alpha leader row is missing its XP or partner: ${alpha.text}`);
  assert.equal(beta.xp, '179', `Crew Beta at C-XP XP is ${beta.xp}, not 179.`);
  assert.equal(beta.rank, '2', `Crew Beta at C-XP rank is ${beta.rank}, not 2.`);
  assert.equal(otherAlpha.xp, '50', `Crew Alpha at C-OTHER XP is ${otherAlpha.xp}, not 50.`);
  assert.equal(otherAlpha.rank, '3', `Crew Alpha at C-OTHER rank is ${otherAlpha.rank}, not 3.`);
  assert.ok(otherAlpha.text.includes('Other Roofing'), `C-OTHER Crew Alpha leader row is missing its partner name: ${otherAlpha.text}`);
  assert.equal(side.xp, '21', `Crew Side all-trades XP is ${side.xp}, not 21.`);
  assert.equal(side.rank, '4', `Crew Side all-trades rank is ${side.rank}, not 4.`);
  assert.equal(heat.xp, '19', `Crew Heat all-trades XP is ${heat.xp}, not 19.`);
  assert.equal(heat.rank, '5', `Crew Heat all-trades rank is ${heat.rank}, not 5.`);
  assert.equal(zero.xp, '10', `Crew Zero at C-XP XP is ${zero.xp}, not 10.`);
  assert.equal(zero.rank, '6', `Crew Zero at C-XP rank is ${zero.rank}, not 6.`);
  assert.equal(idle.xp, '0', `Crew Idle at C-XP XP is ${idle.xp}, not 0.`);
  assert.notEqual(boards.crews.indexOf(alpha), boards.crews.indexOf(otherAlpha), 'The two Crew Alpha rows were merged into one.');
  assert.ok(boards.crews.indexOf(alpha) < boards.crews.indexOf(beta) && boards.crews.indexOf(beta) < boards.crews.indexOf(otherAlpha), 'The crew leaderboard is not ordered by XP (242, 179, 50).');
  const zeroRows = boards.crews.filter((r) => r.xp === '0');
  assert.ok(zeroRows.length >= 1, 'No zero-XP crews on the board.');
  assert.ok(zeroRows.every((r) => r.rank === zeroRows[0].rank), `Equal 0 XP rows do not share a rank: ${JSON.stringify(zeroRows.map((r) => [r.crew, r.rank]))}`);
  console.log('XP leaderboard: partners C-XP 391, C-OTHER 50, C-TRADE 40; crews Crew Alpha 242, Crew Beta 179, C-OTHER Crew Alpha 50, Crew Side 21, Crew Heat 19, Crew Zero 10; equal 0 XP shares a rank');

  /* ---------- XP leaderboard: trade selector filters both boards ---------- */
  const readTrade = async (trade, period = '') => {
    const hash = `#/xp-leaderboard${trade ? `/${trade}` : ''}${period ? `?period=${period}` : ''}`;
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForFunction(({ t, p }) => document.querySelector('#xp-trade-tabs')?.dataset.trade === t && document.querySelector('#xp-period-tabs')?.dataset.period === p, { t: trade, p: period });
    await page.waitForTimeout(100);
    return page.evaluate(() => {
      const read = (selector) => [...document.querySelectorAll(selector)].map((tr) => ({
        partnerId: tr.dataset.partnerId || '',
        crew: tr.dataset.crew || '',
        rank: tr.dataset.rank || '',
        xp: tr.dataset.xp || '',
        text: tr.textContent.replace(/\s+/g, ' ').trim(),
      }));
      return {
        selected: document.querySelector('#xp-trade-tabs')?.dataset.trade,
        period: document.querySelector('#xp-period-tabs')?.dataset.period,
        tabs: [...document.querySelectorAll('#xp-trade-tabs a')].map((a) => ({ trade: a.dataset.trade || '', text: a.textContent.trim(), href: a.getAttribute('href') || '', active: a.classList.contains('active') })),
        periodTabs: [...document.querySelectorAll('#xp-period-tabs a')].map((a) => ({ period: a.dataset.period || '', text: a.textContent.trim(), href: a.getAttribute('href') || '', active: a.classList.contains('active') })),
        shareButton: Boolean(document.querySelector('#app .page-head [data-action="xp-share"]')),
        partners: read('#partner-xp-board tbody tr'),
        crews: read('#crew-xp-board tbody tr'),
        partnerText: document.querySelector('#partner-xp-board')?.textContent.replace(/\s+/g, ' ').trim() || '',
        crewText: document.querySelector('#crew-xp-board')?.textContent.replace(/\s+/g, ' ').trim() || '',
        pageText: document.querySelector('#app')?.innerText.replace(/\s+/g, ' ') || '',
      };
    });
  };

  const siding = await readTrade('siding');
  assert.equal(siding.selected, 'siding', `Trade selector is on "${siding.selected}", not siding.`);
  assert.equal(siding.tabs.length, 17, `Siding view has ${siding.tabs.length} trade tabs, not 17.`);
  assert.equal(siding.periodTabs.length, 5, `Expected 5 time tabs, saw ${siding.periodTabs.length}.`);
  assert.equal(siding.periodTabs.find((t) => t.active)?.text, 'All time', 'All time is not the active time tab by default.');
  assert.equal(siding.tabs.filter((t) => t.active).length, 1, 'More than one trade tab is active on Siding.');
  assert.equal(siding.tabs.find((t) => t.active)?.text, 'Siding', 'The active tab on Siding is not Siding.');
  assert.equal(siding.tabs.find((t) => t.trade === 'siding')?.href, '#/xp-leaderboard/siding', 'The Siding tab does not link to the Siding board.');
  assert.equal(siding.tabs.find((t) => t.trade === '')?.href, '#/xp-leaderboard', 'The All trades tab does not link back to the full board.');
  for (const trade of ['roofing', 'siding', 'stone', 'solar', 'hvac', 'electrical', 'plumbing', 'steam', 'carpentry', 'drywall', 'welding', 'windows', 'eavestrough', 'painting', 'insulation', 'concrete']) {
    assert.ok(siding.tabs.some((t) => t.trade === trade), `The ${trade} trade tab is missing.`);
  }
  assert.equal(siding.partners.length, 1, `Siding partner board has ${siding.partners.length} rows, not 1.`);
  assert.equal(siding.partners[0]?.partnerId, 'C-TRADE', `Siding partner leader is ${siding.partners[0]?.partnerId}, not C-TRADE.`);
  assert.equal(siding.partners[0]?.xp, '21', `C-TRADE Siding XP is ${siding.partners[0]?.xp}, not 21 (60 squares: 6 installed + 15 job done).`);
  assert.equal(siding.partners[0]?.rank, '1', `C-TRADE Siding rank is ${siding.partners[0]?.rank}, not 1.`);
  assert.ok(!siding.partners.some((r) => r.partnerId === 'C-XP'), 'C-XP appears on the Siding partner board with no Siding work.');
  assert.equal(siding.crews.length, 1, `Siding crew board has ${siding.crews.length} rows, not 1.`);
  assert.equal(siding.crews[0]?.crew, 'Crew Side', `Siding crew leader is ${siding.crews[0]?.crew}, not Crew Side.`);
  assert.equal(siding.crews[0]?.xp, '21', `Crew Side Siding XP is ${siding.crews[0]?.xp}, not 21.`);
  assert.ok(!siding.crews.some((r) => r.crew === 'Crew Heat'), 'Crew Heat appears on the Siding crew board with no Siding work.');
  assert.ok(siding.partnerText.includes('squares installed'), `The Siding board does not label squares: ${siding.partnerText}`);
  assert.ok(siding.pageText.includes('Siding'), 'The Siding view does not name the selected trade.');

  const hvac = await readTrade('hvac');
  assert.equal(hvac.selected, 'hvac', `Trade selector is on "${hvac.selected}", not hvac.`);
  assert.equal(hvac.tabs.find((t) => t.active)?.text, 'Heating & cooling', 'The active tab on Heating & cooling is wrong.');
  assert.equal(hvac.partners.length, 1, `Heating & cooling partner board has ${hvac.partners.length} rows, not 1.`);
  assert.equal(hvac.partners[0]?.partnerId, 'C-TRADE', `Heating & cooling partner leader is ${hvac.partners[0]?.partnerId}, not C-TRADE.`);
  assert.equal(hvac.partners[0]?.xp, '19', `C-TRADE Heating & cooling XP is ${hvac.partners[0]?.xp}, not 19 (40 tons: 4 installed + 15 job done).`);
  assert.equal(hvac.crews.length, 1, `Heating & cooling crew board has ${hvac.crews.length} rows, not 1.`);
  assert.equal(hvac.crews[0]?.crew, 'Crew Heat', `Heating & cooling crew leader is ${hvac.crews[0]?.crew}, not Crew Heat.`);
  assert.equal(hvac.crews[0]?.xp, '19', `Crew Heat Heating & cooling XP is ${hvac.crews[0]?.xp}, not 19.`);
  assert.ok(!hvac.crews.some((r) => r.crew === 'Crew Side'), 'Crew Side appears on the Heating & cooling crew board with no Heating & cooling work.');
  assert.ok(hvac.partnerText.includes('tons installed'), `The Heating & cooling board does not label tons: ${hvac.partnerText}`);

  const roofing = await readTrade('roofing');
  assert.equal(roofing.selected, 'roofing', `Trade selector is on "${roofing.selected}", not roofing.`);
  assert.equal(roofing.partners[0]?.partnerId, 'C-XP', `Roofing partner leader is ${roofing.partners[0]?.partnerId}, not C-XP.`);
  assert.equal(roofing.partners[0]?.xp, '391', `C-XP Roofing XP is ${roofing.partners[0]?.xp}, not 391.`);
  assert.ok(!roofing.partners.some((r) => r.partnerId === 'C-TRADE'), 'C-TRADE appears on the Roofing board with no Roofing work.');
  assert.equal(roofing.crews[0]?.crew, 'Crew Alpha', `Roofing crew leader is ${roofing.crews[0]?.crew}, not Crew Alpha.`);
  assert.equal(roofing.crews[0]?.xp, '242', `Crew Alpha Roofing XP is ${roofing.crews[0]?.xp}, not 242.`);
  assert.ok(!roofing.crews.some((r) => r.crew === 'Crew Side' || r.crew === 'Crew Heat'), 'A C-TRADE crew appears on the Roofing board.');

  const stone = await readTrade('stone');
  assert.equal(stone.selected, 'stone', `Trade selector is on "${stone.selected}", not stone.`);
  assert.equal(stone.tabs.find((t) => t.active)?.text, 'Masonry stone', 'The active tab on Masonry stone is wrong.');
  assert.equal(stone.partners.length, 0, `Masonry stone partner board has ${stone.partners.length} rows, not 0.`);
  assert.equal(stone.crews.length, 0, `Masonry stone crew board has ${stone.crews.length} rows, not 0.`);
  assert.ok(stone.partnerText.includes('No Masonry stone partner work yet'), `Masonry stone partner empty state is missing: ${stone.partnerText}`);
  assert.ok(stone.crewText.includes('No Masonry stone crew work yet'), `Masonry stone crew empty state is missing: ${stone.crewText}`);

  const backAll = await readTrade('');
  assert.equal(backAll.selected, '', `Trade selector is on "${backAll.selected}", not all trades.`);
  assert.equal(backAll.tabs[0].active, true, 'All trades tab is not active after returning to #/xp-leaderboard.');
  assert.equal(backAll.partners[0]?.partnerId, 'C-XP', 'Returning to All trades does not rank C-XP first.');
  assert.equal(backAll.partners[0]?.xp, '391', 'Returning to All trades does not restore C-XP at 391 XP.');
  console.log('trade selector: 17 tabs; Siding C-TRADE 21 / Crew Side 21, Heating & cooling C-TRADE 19 / Crew Heat 19, Roofing C-XP 391, Masonry stone empty');

  /* ---------- XP leaderboard: time filters and share link ---------- */
  const yearBoard = await readTrade('', 'year');
  assert.equal(yearBoard.period, 'year', `Time selector is on "${yearBoard.period}", not year.`);
  assert.equal(yearBoard.periodTabs.length, 5, `This year view has ${yearBoard.periodTabs.length} time tabs, not 5.`);
  assert.equal(yearBoard.periodTabs.find((t) => t.active)?.text, 'This year', 'This year is not the active time tab.');
  assert.deepEqual(yearBoard.periodTabs.map((t) => t.text), ['All time', 'This year', 'This month', 'This week', 'Today'], 'The time tabs are not in the expected order.');
  assert.equal(yearBoard.partners[0]?.partnerId, 'C-XP', `This year partner leader is ${yearBoard.partners[0]?.partnerId}, not C-XP.`);
  assert.equal(yearBoard.partners[0]?.xp, '391', `C-XP This year XP is ${yearBoard.partners[0]?.xp}, not 391.`);
  assert.equal(yearBoard.crews[0]?.crew, 'Crew Alpha', `This year crew leader is ${yearBoard.crews[0]?.crew}, not Crew Alpha.`);
  assert.equal(yearBoard.crews[0]?.xp, '242', `Crew Alpha This year XP is ${yearBoard.crews[0]?.xp}, not 242.`);

  const monthBoard = await readTrade('', 'month');
  assert.equal(monthBoard.period, 'month', `Time selector is on "${monthBoard.period}", not month.`);
  assert.equal(monthBoard.periodTabs.find((t) => t.active)?.text, 'This month', 'This month is not the active time tab.');
  assert.equal(monthBoard.partners.length, 1, `This month partner board has ${monthBoard.partners.length} rows, not 1.`);
  assert.equal(monthBoard.partners[0]?.partnerId, 'C-TRADE', `This month partner leader is ${monthBoard.partners[0]?.partnerId}, not C-TRADE.`);
  assert.equal(monthBoard.partners[0]?.xp, '40', `C-TRADE This month XP is ${monthBoard.partners[0]?.xp}, not 40 (10 installed + 30 job done).`);
  assert.equal(monthBoard.partners[0]?.rank, '1', `C-TRADE This month rank is ${monthBoard.partners[0]?.rank}, not 1.`);
  assert.ok(!monthBoard.partners.some((r) => r.partnerId === 'C-XP'), 'C-XP appears on This month with no work in the last 30 days.');
  assert.equal(monthBoard.crews.length, 2, `This month crew board has ${monthBoard.crews.length} rows, not 2.`);
  const monthSide = monthBoard.crews.find((r) => r.crew === 'Crew Side');
  const monthHeat = monthBoard.crews.find((r) => r.crew === 'Crew Heat');
  assert.ok(monthSide && monthHeat, 'This month crew board is missing Crew Side or Crew Heat.');
  assert.equal(monthSide.xp, '21', `Crew Side This month XP is ${monthSide.xp}, not 21.`);
  assert.equal(monthSide.rank, '1', `Crew Side This month rank is ${monthSide.rank}, not 1.`);
  assert.equal(monthHeat.xp, '19', `Crew Heat This month XP is ${monthHeat.xp}, not 19.`);
  assert.equal(monthHeat.rank, '2', `Crew Heat This month rank is ${monthHeat.rank}, not 2.`);

  const weekBoard = await readTrade('', 'week');
  assert.equal(weekBoard.period, 'week', `Time selector is on "${weekBoard.period}", not week.`);
  assert.equal(weekBoard.periodTabs.find((t) => t.active)?.text, 'This week', 'This week is not the active time tab.');
  assert.equal(weekBoard.partners.length, 1, `This week partner board has ${weekBoard.partners.length} rows, not 1.`);
  assert.equal(weekBoard.partners[0]?.partnerId, 'C-TRADE', `This week partner leader is ${weekBoard.partners[0]?.partnerId}, not C-TRADE.`);
  assert.equal(weekBoard.partners[0]?.xp, '19', `C-TRADE This week XP is ${weekBoard.partners[0]?.xp}, not 19 (4 installed + 15 job done).`);
  assert.equal(weekBoard.crews.length, 1, `This week crew board has ${weekBoard.crews.length} rows, not 1.`);
  assert.equal(weekBoard.crews[0]?.crew, 'Crew Heat', `This week crew leader is ${weekBoard.crews[0]?.crew}, not Crew Heat.`);
  assert.equal(weekBoard.crews[0]?.xp, '19', `Crew Heat This week XP is ${weekBoard.crews[0]?.xp}, not 19.`);
  assert.ok(!weekBoard.crews.some((r) => r.crew === 'Crew Side'), 'Crew Side appears on This week with its job 10 days back.');
  assert.equal(weekBoard.periodTabs.find((t) => t.period === 'month')?.href, '#/xp-leaderboard?period=month', 'The This month tab does not link to the month board.');

  const sidingMonth = await readTrade('siding', 'month');
  assert.equal(sidingMonth.partners.length, 1, `Siding This month partner board has ${sidingMonth.partners.length} rows, not 1.`);
  assert.equal(sidingMonth.partners[0]?.xp, '21', `C-TRADE Siding This month XP is ${sidingMonth.partners[0]?.xp}, not 21.`);
  assert.equal(sidingMonth.crews[0]?.crew, 'Crew Side', `Siding This month crew leader is ${sidingMonth.crews[0]?.crew}, not Crew Side.`);
  assert.equal(sidingMonth.crews[0]?.xp, '21', `Crew Side Siding This month XP is ${sidingMonth.crews[0]?.xp}, not 21.`);
  assert.equal(sidingMonth.tabs.find((t) => t.trade === '')?.href, '#/xp-leaderboard?period=month', 'The All trades tab does not keep the month filter.');
  assert.equal(sidingMonth.periodTabs.find((t) => t.period === 'week')?.href, '#/xp-leaderboard/siding?period=week', 'The This week tab does not keep the Siding filter.');
  assert.ok(sidingMonth.partnerText.includes('squares installed'), `Siding This month board does not label squares: ${sidingMonth.partnerText}`);

  const sidingWeek = await readTrade('siding', 'week');
  const todayBoard = await readTrade('', 'today');
  assert.equal(todayBoard.period, 'today', `Time selector is on "${todayBoard.period}", not today.`);
  assert.equal(todayBoard.periodTabs.find((t) => t.active)?.text, 'Today', 'Today is not the active time tab.');
  assert.equal(todayBoard.partners.length, 1, `Today partner board has ${todayBoard.partners.length} rows, not 1.`);
  assert.equal(todayBoard.partners[0]?.partnerId, 'C-TRADE', `Today partner leader is ${todayBoard.partners[0]?.partnerId}, not C-TRADE.`);
  assert.equal(todayBoard.partners[0]?.xp, '19', `C-TRADE Today XP is ${todayBoard.partners[0]?.xp}, not 19 (4 installed + 15 job done).`);
  assert.equal(todayBoard.crews.length, 1, `Today crew board has ${todayBoard.crews.length} rows, not 1.`);
  assert.equal(todayBoard.crews[0]?.crew, 'Crew Heat', `Today crew leader is ${todayBoard.crews[0]?.crew}, not Crew Heat.`);
  assert.equal(todayBoard.crews[0]?.xp, '19', `Crew Heat Today XP is ${todayBoard.crews[0]?.xp}, not 19.`);
  assert.ok(!todayBoard.crews.some((r) => r.crew === 'Crew Side'), 'Crew Side appears on Today with its job 10 days back.');
  assert.equal(todayBoard.periodTabs.find((t) => t.period === 'week')?.href, '#/xp-leaderboard?period=week', 'The This week tab does not link to the week board.');

  const sidingToday = await readTrade('siding', 'today');
  assert.equal(sidingToday.partners.length, 0, `Siding Today partner board has ${sidingToday.partners.length} rows, not 0.`);
  assert.equal(sidingToday.crews.length, 0, `Siding Today crew board has ${sidingToday.crews.length} rows, not 0.`);
  assert.ok(sidingToday.partnerText.includes('No Siding partner XP today'), `Siding Today partner empty state is missing: ${sidingToday.partnerText}`);
  assert.ok(sidingToday.crewText.includes('No Siding crew XP today'), `Siding Today crew empty state is missing: ${sidingToday.crewText}`);

  assert.equal(sidingWeek.partners.length, 0, `Siding This week partner board has ${sidingWeek.partners.length} rows, not 0.`);
  assert.equal(sidingWeek.crews.length, 0, `Siding This week crew board has ${sidingWeek.crews.length} rows, not 0.`);
  assert.ok(sidingWeek.partnerText.includes('No Siding partner XP this week'), `Siding This week partner empty state is missing: ${sidingWeek.partnerText}`);
  assert.ok(sidingWeek.crewText.includes('No Siding crew XP this week'), `Siding This week crew empty state is missing: ${sidingWeek.crewText}`);

  /* Share button: the link carries the open trade and time view. */
  await readTrade('siding', 'month');
  await page.evaluate(() => { try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch {} });
  assert.equal(await page.locator('#app .page-head [data-action="xp-share"]').count(), 1, 'The XP leaderboard Share button is missing.');
  await page.locator('#app .page-head [data-action="xp-share"]').click();
  await page.waitForSelector('#share-xp-url', { timeout: 10_000 });
  const shareUrl = await page.locator('#share-xp-url').inputValue();
  assert.equal(shareUrl, `${TARGET}#/xp-leaderboard/siding?period=month`, `Share link is "${shareUrl}".`);
  const shareSheetText = (await page.locator('#modal-root .modal').innerText()).replace(/\s+/g, ' ');
  assert.match(shareSheetText, /copy link/i, `The share sheet has no Copy link button: ${shareSheetText.slice(0, 200)}`);
  console.log('time filters: This year C-XP 391 / Crew Alpha 242, This month C-TRADE 40 / Crew Side 21 / Crew Heat 19, This week and Today C-TRADE 19 / Crew Heat 19, Siding week and today empty; share link carries trade and period');

  /* ---------- Partner profile: each crew's trades from its work orders ---------- */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/contractor/C-TRADE`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#crew-xp', { timeout: 15_000 });
  const tradeCrewProfile = await page.evaluate(() => {
    const tiles = {};
    document.querySelectorAll('#crew-xp [data-crew]').forEach((el) => {
      tiles[el.dataset.crew] = { trades: el.dataset.trades || '', text: el.textContent.replace(/\s+/g, ' ').trim() };
    });
    const ranks = {};
    document.querySelectorAll('#partner-trade-ranks tr[data-trade]').forEach((tr) => {
      ranks[tr.dataset.trade] = { rank: tr.dataset.rank || '', of: tr.dataset.of || '', text: tr.textContent.replace(/\s+/g, ' ').trim() };
    });
    const crewCards = {};
    document.querySelectorAll('#partner-crews [data-crew]').forEach((el) => {
      crewCards[el.dataset.crew] = { xp: el.dataset.crewXp || '', text: el.textContent.replace(/\s+/g, ' ').trim() };
    });
    return { tiles, ranks, crewCards, ranksText: document.querySelector('#partner-trade-ranks')?.textContent.replace(/\s+/g, ' ').trim() || '' };
  });
  assert.equal(tradeCrewProfile.tiles['Crew Side']?.trades, 'siding', `Crew Side profile trades are "${tradeCrewProfile.tiles['Crew Side']?.trades}", not siding.`);
  assert.ok(tradeCrewProfile.tiles['Crew Side']?.text.includes('Trades: Siding'), `Crew Side profile tile is missing Siding: ${tradeCrewProfile.tiles['Crew Side']?.text}`);
  assert.equal(tradeCrewProfile.tiles['Crew Heat']?.trades, 'hvac', `Crew Heat profile trades are "${tradeCrewProfile.tiles['Crew Heat']?.trades}", not hvac.`);
  assert.ok(tradeCrewProfile.tiles['Crew Heat']?.text.includes('Trades: Heating & cooling'), `Crew Heat profile tile is missing Heating & cooling: ${tradeCrewProfile.tiles['Crew Heat']?.text}`);
  assert.equal(tradeCrewProfile.ranks['siding']?.rank, '1', `C-TRADE Siding rank by trade is ${tradeCrewProfile.ranks['siding']?.rank}, not 1.`);
  assert.equal(tradeCrewProfile.ranks['siding']?.of, '1', `C-TRADE Siding trade board size is ${tradeCrewProfile.ranks['siding']?.of}, not 1.`);
  assert.ok(tradeCrewProfile.ranks['siding']?.text.includes('21'), `C-TRADE Siding rank row is missing 21 XP: ${tradeCrewProfile.ranks['siding']?.text}`);
  assert.equal(tradeCrewProfile.ranks['hvac']?.rank, '1', `C-TRADE Heating & cooling rank by trade is ${tradeCrewProfile.ranks['hvac']?.rank}, not 1.`);
  assert.equal(tradeCrewProfile.ranks['hvac']?.of, '1', `C-TRADE Heating & cooling trade board size is ${tradeCrewProfile.ranks['hvac']?.of}, not 1.`);
  assert.ok(tradeCrewProfile.ranks['hvac']?.text.includes('19'), `C-TRADE Heating & cooling rank row is missing 19 XP: ${tradeCrewProfile.ranks['hvac']?.text}`);
  assert.ok(!tradeCrewProfile.ranks['roofing'], 'C-TRADE shows a Roofing rank by trade with no Roofing work.');
  assert.equal(tradeCrewProfile.crewCards['Crew Side']?.xp, '21', `Crews card Crew Side XP is ${tradeCrewProfile.crewCards['Crew Side']?.xp}, not 21.`);
  assert.ok(tradeCrewProfile.crewCards['Crew Side']?.text.includes('21 XP'), `Crews card Crew Side is missing 21 XP: ${tradeCrewProfile.crewCards['Crew Side']?.text}`);
  assert.equal(tradeCrewProfile.crewCards['Crew Heat']?.xp, '19', `Crews card Crew Heat XP is ${tradeCrewProfile.crewCards['Crew Heat']?.xp}, not 19.`);
  assert.ok(tradeCrewProfile.crewCards['Crew Heat']?.text.includes('19 XP'), `Crews card Crew Heat is missing 19 XP: ${tradeCrewProfile.crewCards['Crew Heat']?.text}`);
  assert.ok(tradeCrewProfile.crewCards['Crew Side']?.text.includes('Crew Side · 21 XP'), `Crews card Crew Side badge is missing the XP: ${tradeCrewProfile.crewCards['Crew Side']?.text}`);
  assert.ok(tradeCrewProfile.crewCards['Crew Heat']?.text.includes('Crew Heat · 19 XP'), `Crews card Crew Heat badge is missing the XP: ${tradeCrewProfile.crewCards['Crew Heat']?.text}`);

  /* Crew cards on the partner profile can be filtered by trade and time range. */
  const readCrewCards = async (trade = '', period = '') => {
    const parts = [];
    if (trade) parts.push(`trade=${trade}`);
    if (period) parts.push(`period=${period}`);
    const hash = `#/contractor/C-TRADE${parts.length ? `?${parts.join('&')}` : ''}`;
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForFunction(({ t, p }) => document.querySelector('#crew-card-trades')?.dataset.trade === t && document.querySelector('#crew-card-period')?.dataset.period === p, { t: trade, p: period });
    await page.waitForTimeout(100);
    return page.evaluate(() => {
      const cards = {};
      document.querySelectorAll('#crew-xp .xp-crew-card[data-crew]').forEach((el) => {
        cards[el.dataset.crew] = { xp: el.dataset.xp || '', rank: el.dataset.xpRank || '', text: el.textContent.replace(/\s+/g, ' ').trim() };
      });
      return {
        trade: document.querySelector('#crew-card-trades')?.dataset.trade || '',
        period: document.querySelector('#crew-card-period')?.dataset.period || '',
        tradeTabs: [...document.querySelectorAll('#crew-card-trades a')].map((a) => ({ trade: a.dataset.trade || '', text: a.textContent.trim(), href: a.getAttribute('href') || '', active: a.classList.contains('active') })),
        periodTabs: [...document.querySelectorAll('#crew-card-period a')].map((a) => ({ period: a.dataset.period || '', text: a.textContent.trim(), href: a.getAttribute('href') || '', active: a.classList.contains('active') })),
        cards,
        text: document.querySelector('#crew-xp')?.textContent.replace(/\s+/g, ' ').trim() || '',
      };
    });
  };
  const crewCardsAll = await readCrewCards();
  assert.equal(crewCardsAll.trade, '', `Crew cards default trade is "${crewCardsAll.trade}", not All trades.`);
  assert.equal(crewCardsAll.period, '', `Crew cards default period is "${crewCardsAll.period}", not All time.`);
  assert.deepEqual(crewCardsAll.tradeTabs.map((t) => t.text), ['All trades', 'Siding', 'Heating & cooling'], 'Crew cards trade tabs are wrong.');
  assert.deepEqual(crewCardsAll.periodTabs.map((t) => t.text), ['All time', 'This year', 'This month', 'This week', 'Today'], 'Crew cards time tabs are wrong.');
  assert.equal(crewCardsAll.tradeTabs.find((t) => t.active)?.text, 'All trades', 'Crew cards All trades is not active by default.');
  assert.equal(crewCardsAll.periodTabs.find((t) => t.active)?.text, 'All time', 'Crew cards All time is not active by default.');
  assert.equal(crewCardsAll.cards['Crew Side']?.xp, '21', `Crew cards default Crew Side XP is ${crewCardsAll.cards['Crew Side']?.xp}, not 21.`);
  assert.equal(crewCardsAll.cards['Crew Heat']?.xp, '19', `Crew cards default Crew Heat XP is ${crewCardsAll.cards['Crew Heat']?.xp}, not 19.`);
  assert.equal(crewCardsAll.periodTabs.find((t) => t.period === 'today')?.href, '#/contractor/C-TRADE?period=today', 'Crew cards Today tab does not link to the today filter.');

  const crewCardsSidingMonth = await readCrewCards('siding', 'month');
  assert.equal(crewCardsSidingMonth.trade, 'siding', `Crew cards Siding month trade is "${crewCardsSidingMonth.trade}".`);
  assert.equal(crewCardsSidingMonth.period, 'month', `Crew cards Siding month period is "${crewCardsSidingMonth.period}".`);
  assert.deepEqual(Object.keys(crewCardsSidingMonth.cards), ['Crew Side'], `Crew cards Siding month cards are ${Object.keys(crewCardsSidingMonth.cards).join(', ')}.`);
  assert.equal(crewCardsSidingMonth.cards['Crew Side']?.xp, '21', `Crew cards Siding month Crew Side XP is ${crewCardsSidingMonth.cards['Crew Side']?.xp}, not 21.`);
  assert.equal(crewCardsSidingMonth.cards['Crew Side']?.rank, '1', `Crew cards Siding month Crew Side rank is ${crewCardsSidingMonth.cards['Crew Side']?.rank}, not 1.`);
  assert.ok(crewCardsSidingMonth.cards['Crew Side']?.text.includes('Rank #1 of 1 crews') && crewCardsSidingMonth.cards['Crew Side']?.text.includes('Siding') && crewCardsSidingMonth.cards['Crew Side']?.text.includes('This month'), `Crew cards Siding month card text is wrong: ${crewCardsSidingMonth.cards['Crew Side']?.text}`);
  assert.equal(crewCardsSidingMonth.tradeTabs.find((t) => t.trade === 'hvac')?.href, '#/contractor/C-TRADE?trade=hvac&period=month', 'Crew cards HVAC tab does not keep the month filter.');
  assert.equal(crewCardsSidingMonth.periodTabs.find((t) => t.period === 'today')?.href, '#/contractor/C-TRADE?trade=siding&period=today', 'Crew cards Today tab does not keep the Siding filter.');

  const crewCardsHvacToday = await readCrewCards('hvac', 'today');
  assert.deepEqual(Object.keys(crewCardsHvacToday.cards), ['Crew Heat'], `Crew cards HVAC Today cards are ${Object.keys(crewCardsHvacToday.cards).join(', ')}.`);
  assert.equal(crewCardsHvacToday.cards['Crew Heat']?.xp, '19', `Crew cards HVAC Today Crew Heat XP is ${crewCardsHvacToday.cards['Crew Heat']?.xp}, not 19.`);
  assert.equal(crewCardsHvacToday.cards['Crew Heat']?.rank, '1', `Crew cards HVAC Today Crew Heat rank is ${crewCardsHvacToday.cards['Crew Heat']?.rank}, not 1.`);
  assert.equal(crewCardsHvacToday.periodTabs.find((t) => t.active)?.text, 'Today', 'Crew cards HVAC Today Today tab is not active.');

  const crewCardsSidingToday = await readCrewCards('siding', 'today');
  assert.deepEqual(Object.keys(crewCardsSidingToday.cards), [], `Crew cards Siding Today cards are ${Object.keys(crewCardsSidingToday.cards).join(', ')}.`);
  assert.ok(crewCardsSidingToday.text.includes('No crew XP for Siding'), `Crew cards Siding Today empty message is missing: ${crewCardsSidingToday.text}`);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/contractor/C-TRADE`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#crew-xp', { timeout: 15_000 });
  console.log('partner profile: C-TRADE crew trades show Siding for Crew Side and Heating & cooling for Crew Heat; Crews card badges show Crew Side · 21 XP and Crew Heat · 19 XP; rank by trade shows Siding #1 of 1 (21 XP) and Heating & cooling #1 of 1 (19 XP); crew cards filters: Siding month shows only Crew Side 21 XP rank 1, HVAC Today shows only Crew Heat 19 XP, Siding Today is empty');

  /* ---------- Contractor Today: own partner XP and rank ---------- */
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'contractor';
    state.customerSession = '';
    state.staffContractorId = 'C-XP';
    state.staffSession = 'c-xp@example.com';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'c-xp@example.com' };
    state.profile = { ...(state.profile || {}), email: 'c-xp@example.com', name: 'Exact Partner' };
    state.staffAccounts = [];
    state.alerts = [];
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#today-partner-xp', { timeout: 15_000 });
  const todayXp = await page.evaluate(() => {
    const el = document.querySelector('#today-partner-xp');
    const tradeRanks = {};
    document.querySelectorAll('#today-partner-trade-ranks [data-trade]').forEach((sp) => {
      tradeRanks[sp.dataset.trade] = { rank: sp.dataset.rank || '', of: sp.dataset.of || '', text: sp.textContent.replace(/\s+/g, ' ').trim() };
    });
    return {
      xp: el?.dataset.xp,
      rank: el?.dataset.rank,
      partners: el?.dataset.partners,
      total: document.querySelector('#today-partner-xp-total')?.textContent.trim(),
      rankText: document.querySelector('#today-partner-xp-rank')?.textContent.trim(),
      text: el?.textContent.replace(/\s+/g, ' ').trim() || '',
      tradeRanks,
      tradeRanksText: document.querySelector('#today-partner-trade-ranks')?.textContent.replace(/\s+/g, ' ').trim() || '',
      leaderboardLink: Boolean(el?.querySelector('a[href="#/xp-leaderboard"]')),
      cardLink: Boolean(el?.querySelector('a[href="#/contractor/C-XP"]')),
      heading: document.querySelector('#app h1')?.textContent.trim() || '',
    };
  });
  assert.ok(todayXp.heading.length > 0, 'The Today page did not render for the contractor partner.');
  assert.equal(todayXp.xp, '391', `Contractor Today XP is ${todayXp.xp}, not 391.`);
  assert.equal(todayXp.rank, '1', `Contractor Today rank is ${todayXp.rank}, not 1.`);
  assert.ok(Number(todayXp.partners) >= 2, `Contractor Today partner count is ${todayXp.partners}, not at least 2.`);
  assert.equal(todayXp.total, '391 XP', `Contractor Today XP shows "${todayXp.total}".`);
  assert.ok(todayXp.rankText.includes('#1 of') && todayXp.rankText.includes('contractor partner'), `Contractor Today rank text is "${todayXp.rankText}".`);
  assert.ok(todayXp.text.includes('Exact XP Roofing'), `Contractor Today XP card is missing the partner name: ${todayXp.text}`);
  assert.equal(todayXp.leaderboardLink, true, 'The Today XP card has no XP leaderboard link.');
  assert.equal(todayXp.cardLink, true, 'The Today XP card has no partner card link.');
  assert.equal(todayXp.tradeRanks['roofing']?.rank, '1', `Today partner Roofing rank by trade is ${todayXp.tradeRanks['roofing']?.rank}, not 1.`);
  assert.equal(todayXp.tradeRanks['roofing']?.of, '2', `Today partner Roofing trade board size is ${todayXp.tradeRanks['roofing']?.of}, not 2.`);
  assert.ok(todayXp.tradeRanksText.includes('Roofing') && todayXp.tradeRanksText.includes('#1 of 2'), `Today partner rank by trade is missing Roofing #1 of 2: ${todayXp.tradeRanksText}`);
  assert.ok(!todayXp.tradeRanks['siding'], 'Today partner shows a Siding rank by trade with no Siding work.');
  console.log(`contractor Today: partner XP 391 and rank #1 of ${todayXp.partners} shown with leaderboard and partner card links; rank by trade shows Roofing #1 of 2`);

  /* ---------- Crew portal: signed-in crew XP and partner XP separate ---------- */
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'worker';
    state.customerSession = '';
    state.staffContractorId = 'C-XP';
    state.staffSession = 'alpha.worker@example.com';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'alpha.worker@example.com' };
    state.profile = { ...(state.profile || {}), email: 'alpha.worker@example.com', name: 'Alpha Worker' };
    state.staffAccounts = [{ id: 'STAFF-XP-A', email: 'alpha.worker@example.com', role: 'worker', refId: 'C-XP', crew: 'Crew Alpha', name: 'Alpha Worker', company: 'Exact XP Roofing', created: '2026-12-01T10:00:00.000Z', status: 'active' }];
    state.alerts = [];
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/crew`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#crew-xp', { timeout: 15_000 });
  const portal = await page.evaluate(() => {
    const own = document.querySelector('#crew-xp-own');
    const partnerXp = document.querySelector('#crew-partner-xp');
    const rows = {};
    document.querySelectorAll('#crew-xp ~ * tr[data-crew], #crew-xp ~ div tr[data-crew]').forEach((tr) => {
      rows[tr.dataset.crew] = tr.dataset.xp;
    });
    document.querySelectorAll('tr[data-crew]').forEach((tr) => {
      rows[tr.dataset.crew] = tr.dataset.xp;
    });
    return {
      ownCrew: own?.dataset.crew,
      ownXp: own?.dataset.xp,
      ownRank: own?.dataset.rank,
      ownCrews: own?.dataset.crews,
      ownRankText: document.querySelector('#crew-xp-rank')?.textContent.trim(),
      headerRankText: document.querySelector('#crew-xp .card-head')?.textContent.replace(/\s+/g, ' ').trim() || '',
      ownTrades: document.querySelector('#crew-trades')?.dataset.trades || '',
      ownTradesText: document.querySelector('#crew-trades')?.textContent.replace(/\s+/g, ' ').trim() || '',
      headerBadgeText: document.querySelector('#crew-header-badge')?.textContent.trim() || '',
      ownTotal: document.querySelector('#crew-xp-total')?.textContent.trim(),
      ownText: own?.textContent.replace(/\s+/g, ' ').trim() || '',
      partnerXp: partnerXp?.dataset.partnerXp,
      partnerTotal: document.querySelector('#crew-partner-xp-total')?.textContent.trim(),
      rows,
      headerBoardLink: Boolean(document.querySelector('#app .page-head a[href="#/xp-leaderboard"]')),
      portalBoardLink: Boolean(document.querySelector('#crew-portal a[href="#/xp-leaderboard"]')),
      rankShareButton: Boolean(document.querySelector('#crew-xp [data-action="crew-rank-share"]')),
      pageText: document.querySelector('#app')?.innerText.replace(/\s+/g, ' ') || '',
    };
  });
  assert.equal(portal.ownCrew, 'Crew Alpha', `The crew portal is for ${portal.ownCrew}, not Crew Alpha.`);
  assert.equal(portal.headerBadgeText, 'Crew Alpha · 242 XP', `The My crew header badge is "${portal.headerBadgeText}", not "Crew Alpha · 242 XP".`);
  assert.equal(portal.ownXp, '242', `Crew portal own XP is ${portal.ownXp}, not 242.`);
  assert.equal(portal.ownRank, '1', `Crew portal own rank is ${portal.ownRank}, not 1.`);
  assert.ok(Number(portal.ownCrews) >= 7, `Crew portal crew count is ${portal.ownCrews}, not at least 7.`);
  assert.equal(portal.ownRankText, `Rank #1 of ${portal.ownCrews} crews on the XP leaderboard`, `Crew portal own rank text is "${portal.ownRankText}".`);
  assert.ok(portal.headerRankText.includes(`Rank #1 of ${portal.ownCrews}`), `Crew portal header rank badge is missing: ${portal.headerRankText}`);
  assert.equal(portal.ownTrades, 'roofing', `Crew Alpha profile trades are "${portal.ownTrades}", not roofing.`);
  assert.ok(portal.ownTradesText.includes('Roofing'), `Crew Alpha profile trade text is "${portal.ownTradesText}".`);
  assert.equal(portal.ownTotal, '242 XP', `Crew portal own XP shows "${portal.ownTotal}".`);
  assert.ok(portal.ownText.includes('772 bundles installed') && portal.ownText.includes('77 XP install') && portal.ownText.includes('8 jobs done') && portal.ownText.includes('165 XP job done'), `Crew portal own breakdown is wrong: ${portal.ownText}`);
  assert.equal(portal.partnerXp, '391', `Crew portal partner XP is ${portal.partnerXp}, not 391.`);
  assert.equal(portal.partnerTotal, '391 XP', `Crew portal partner XP shows "${portal.partnerTotal}".`);
  assert.ok(portal.partnerTotal !== portal.ownTotal, 'Crew XP and partner XP are not shown as separate figures.');
  assert.equal(portal.rows['Crew Alpha'], '242', `Crew board row for Crew Alpha is ${portal.rows['Crew Alpha']}, not 242.`);
  assert.equal(portal.rows['Crew Beta'], '179', `Crew board row for Crew Beta is ${portal.rows['Crew Beta']}, not 179.`);
  assert.equal(portal.rows['Crew Zero'], '10', `Crew board row for Crew Zero is ${portal.rows['Crew Zero']}, not 10.`);
  assert.equal(portal.rows['Crew Idle'], '0', `Crew board row for Crew Idle is ${portal.rows['Crew Idle']}, not 0.`);
  assert.equal(portal.headerBoardLink, true, 'The My crew page has no XP leaderboard link in its header.');
  assert.equal(portal.portalBoardLink, true, 'The My crew portal card has no XP leaderboard link.');
  assert.equal(portal.rankShareButton, true, 'The My crew XP card has no Share my rank button.');
  assert.ok(!/escrow|payout|invoice|partner pay/i.test(portal.ownText), 'The crew XP card shows money language.');

  /* Share my rank: the share sheet carries the crew name, rank and XP. */
  await page.evaluate(() => { try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch {} });
  await page.locator('#crew-xp [data-action="crew-rank-share"]').click();
  await page.waitForSelector('#share-crew-rank-text', { timeout: 10_000 });
  const crewRankShare = await page.evaluate(() => ({
    value: document.querySelector('#share-crew-rank-text')?.value || '',
    modalText: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.ok(crewRankShare.value.includes('Crew Alpha'), `Crew rank share text is missing Crew Alpha: ${crewRankShare.value}`);
  assert.ok(crewRankShare.value.includes('Rank #1 of 7 crews'), `Crew rank share text is missing Rank #1 of 7 crews: ${crewRankShare.value}`);
  assert.ok(crewRankShare.value.includes('242 XP'), `Crew rank share text is missing 242 XP: ${crewRankShare.value}`);
  assert.ok(crewRankShare.value.includes('#/xp-leaderboard'), `Crew rank share text is missing the XP leaderboard link: ${crewRankShare.value}`);
  assert.ok(crewRankShare.modalText.includes('Copy rank'), 'The crew rank share sheet has no Copy rank button.');
  assert.equal(await page.locator('#modal-root [data-action="crew-rank-copy"]').count(), 1, 'The crew rank share sheet has no copy handler.');
  await page.goto('about:blank');
  console.log('crew rank share: Share my rank opens a sheet with "Crew Alpha at Exact XP Roofing: Rank #1 of 7 crews with 242 XP" and a Copy rank button');
  console.log(`crew portal: signed-in Crew Alpha sees 242 XP, rank #1 of ${portal.ownCrews} crews, 391 XP for the partner, and 242 / 179 / 10 / 0 on the crew board`);

  /* ---------- Crew login: can open the XP leaderboard and trade boards ---------- */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/xp-leaderboard`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp-board', { timeout: 15_000 });
  await page.waitForSelector('#crew-xp-board', { timeout: 15_000 });
  const crewBoards = await page.evaluate(() => {
    const read = (selector) => [...document.querySelectorAll(selector)].map((tr) => ({
      partnerId: tr.dataset.partnerId || '',
      crew: tr.dataset.crew || '',
      rank: tr.dataset.rank || '',
      xp: tr.dataset.xp || '',
      text: tr.textContent.replace(/\s+/g, ' ').trim(),
    }));
    return {
      title: document.querySelector('#app h1')?.textContent.trim() || '',
      restricted: /Restricted|Not your screen/.test(document.querySelector('#app')?.innerText || ''),
      navLink: Boolean(document.querySelector('#app .nav a[href="#/xp-leaderboard"]')),
      tabs: document.querySelectorAll('#xp-trade-tabs a').length,
      activeTab: document.querySelector('#xp-trade-tabs a.active')?.textContent.trim() || '',
      periodTabs: document.querySelectorAll('#xp-period-tabs a').length,
      activePeriod: document.querySelector('#xp-period-tabs a.active')?.textContent.trim() || '',
      shareButton: Boolean(document.querySelector('#app .page-head [data-action="xp-share"]')),
      partnerCardsLink: Boolean(document.querySelector('#app .page-head a[href="#/contractors"]')),
      partners: read('#partner-xp-board tbody tr'),
      crews: read('#crew-xp-board tbody tr'),
      cardLinks: document.querySelectorAll('#partner-xp-board a[href^="#/contractor/"], #crew-xp-board a[href^="#/contractor/"]').length,
    };
  });
  assert.equal(crewBoards.title, 'XP leaderboard', `Crew leaderboard heading is "${crewBoards.title}".`);
  assert.equal(crewBoards.restricted, false, 'A crew login sees a restricted screen instead of the XP leaderboard.');
  assert.equal(crewBoards.navLink, true, 'A crew login has no XP leaderboard link in the menu.');
  assert.equal(crewBoards.tabs, 17, `A crew login sees ${crewBoards.tabs} trade tabs, not 17.`);
  assert.equal(crewBoards.activeTab, 'All trades', `Crew All trades tab is "${crewBoards.activeTab}".`);
  assert.equal(crewBoards.periodTabs, 5, `A crew login sees ${crewBoards.periodTabs} time tabs, not 5.`);
  assert.equal(crewBoards.activePeriod, 'All time', `Crew All time tab is "${crewBoards.activePeriod}".`);
  assert.equal(crewBoards.shareButton, true, 'A crew login has no Share button on the XP leaderboard.');
  assert.equal(crewBoards.partnerCardsLink, false, 'A crew login sees the Partner cards button.');
  assert.equal(crewBoards.partners[0]?.partnerId, 'C-XP', `Crew partner board leader is ${crewBoards.partners[0]?.partnerId}, not C-XP.`);
  assert.equal(crewBoards.partners[0]?.xp, '391', `Crew partner board C-XP XP is ${crewBoards.partners[0]?.xp}, not 391.`);
  assert.equal(crewBoards.crews[0]?.crew, 'Crew Alpha', `Crew board leader for a crew login is ${crewBoards.crews[0]?.crew}, not Crew Alpha.`);
  assert.equal(crewBoards.crews[0]?.xp, '242', `Crew board Crew Alpha XP for a crew login is ${crewBoards.crews[0]?.xp}, not 242.`);
  assert.equal(crewBoards.cardLinks, 0, 'A crew login sees partner card links on the XP leaderboard.');

  await page.evaluate(() => { location.hash = '#/xp-leaderboard/siding'; });
  await page.waitForFunction(() => document.querySelector('#xp-trade-tabs')?.dataset.trade === 'siding', null, { timeout: 10_000 });
  await page.waitForTimeout(100);
  const crewSiding = await page.evaluate(() => {
    const read = (selector) => [...document.querySelectorAll(selector)].map((tr) => ({
      partnerId: tr.dataset.partnerId || '',
      crew: tr.dataset.crew || '',
      xp: tr.dataset.xp || '',
    }));
    return {
      partners: read('#partner-xp-board tbody tr'),
      crews: read('#crew-xp-board tbody tr'),
      cardLinks: document.querySelectorAll('#partner-xp-board a[href^="#/contractor/"], #crew-xp-board a[href^="#/contractor/"]').length,
    };
  });
  assert.equal(crewSiding.partners.length, 1, `Crew Siding partner board has ${crewSiding.partners.length} rows, not 1.`);
  assert.equal(crewSiding.partners[0]?.xp, '21', `Crew Siding C-TRADE XP is ${crewSiding.partners[0]?.xp}, not 21.`);
  assert.equal(crewSiding.crews.length, 1, `Crew Siding crew board has ${crewSiding.crews.length} rows, not 1.`);
  assert.equal(crewSiding.crews[0]?.crew, 'Crew Side', `Crew Siding crew leader is ${crewSiding.crews[0]?.crew}, not Crew Side.`);
  assert.equal(crewSiding.crews[0]?.xp, '21', `Crew Side Siding XP for a crew login is ${crewSiding.crews[0]?.xp}, not 21.`);
  assert.equal(crewSiding.cardLinks, 0, 'A crew login sees partner card links on the Siding board.');
  console.log('crew access: XP leaderboard opens from My crew and the menu; All trades 391 / 242, Siding 21 / 21, no partner card links');

  /* A crew login's Today page must not show the contractor partner XP card. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  const workerTodayCard = await page.locator('#today-partner-xp').count();
  assert.equal(workerTodayCard, 0, 'A crew login sees the contractor partner XP card on Today.');
  console.log('crew Today: no contractor partner XP card');

  /* ---------- Crew Today: trade filter, Crew Heat trades and rank ---------- */
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'worker';
    state.customerSession = '';
    state.staffContractorId = 'C-TRADE';
    state.staffSession = 'heat.worker@example.com';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'heat.worker@example.com' };
    state.profile = { ...(state.profile || {}), email: 'heat.worker@example.com', name: 'Heat Worker' };
    state.staffAccounts = [{ id: 'STAFF-XP-H', email: 'heat.worker@example.com', role: 'worker', refId: 'C-TRADE', crew: 'Crew Heat', name: 'Heat Worker', company: 'Trade Roofing', created: '2026-12-01T10:00:00.000Z', status: 'active' }];
    state.alerts = [];
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#crew-today-trades', { timeout: 15_000 });
  const readTodayTrade = async (trade, todayOnly = false) => {
    const parts = [];
    if (trade) parts.push(`trade=${trade}`);
    if (todayOnly) parts.push('today=1');
    const hash = `#/today${parts.length ? `?${parts.join('&')}` : ''}`;
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForFunction(({ t, d }) => document.querySelector('#crew-today-trades')?.dataset.trade === t && document.querySelector('#crew-today-trades')?.dataset.today === d, { t: trade, d: todayOnly ? '1' : '' });
    await page.waitForTimeout(100);
    return page.evaluate(() => ({
      selected: document.querySelector('#crew-today-trades')?.dataset.trade || '',
      today: document.querySelector('#crew-today-trades')?.dataset.today || '',
      tabs: [...document.querySelectorAll('#crew-today-trades a')].map((a) => ({ trade: a.dataset.trade || '', text: a.textContent.trim(), href: a.getAttribute('href') || '', active: a.classList.contains('active') })),
      dayTabs: [...document.querySelectorAll('#crew-today-day a')].map((a) => ({ today: a.dataset.today || '', text: a.textContent.trim(), href: a.getAttribute('href') || '', active: a.classList.contains('active') })),
      note: document.querySelector('#crew-today-note')?.textContent.replace(/\s+/g, ' ').trim() || '',
      heading: document.querySelector('#app h1')?.textContent.trim() || '',
      text: document.querySelector('#app')?.innerText.replace(/\s+/g, ' ') || '',
      partnerXpCard: Boolean(document.querySelector('#today-partner-xp')),
    }));
  };
  const todayAll = await readTodayTrade('');
  assert.equal(todayAll.tabs.length, 3, `Crew Today has ${todayAll.tabs.length} trade tabs, not 3.`);
  assert.deepEqual(todayAll.tabs.map((t) => t.text), ['All trades', 'Siding', 'Heating & cooling'], 'Crew Today trade tabs are wrong.');
  assert.equal(todayAll.tabs.find((t) => t.active)?.text, 'All trades', 'Crew Today All trades is not active by default.');
  assert.equal(todayAll.tabs.find((t) => t.trade === 'hvac')?.href, '#/today?trade=hvac', 'Crew Today Heating & cooling tab does not link to the hvac filter.');
  assert.equal(todayAll.dayTabs.length, 2, `Crew Today has ${todayAll.dayTabs.length} day tabs, not 2.`);
  assert.deepEqual(todayAll.dayTabs.map((t) => t.text), ['All days', 'Today only'], 'Crew Today day tabs are wrong.');
  assert.equal(todayAll.dayTabs.find((t) => t.active)?.text, 'All days', 'Crew Today All days is not active by default.');
  assert.equal(todayAll.dayTabs.find((t) => t.today === '1')?.href, '#/today?today=1', 'Crew Today Today only tab does not link to the today filter.');
  assert.equal(todayAll.note, '', 'Crew Today shows the today-only note with All days active.');
  assert.ok(todayAll.text.includes('WO-XP-SIDING') && todayAll.text.includes('WO-XP-HVAC'), 'Crew Today All trades does not show both partner jobs.');
  assert.equal(todayAll.partnerXpCard, false, 'Crew Today shows the contractor partner XP card.');
  const todaySiding = await readTodayTrade('siding');
  assert.equal(todaySiding.selected, 'siding', `Crew Today trade is "${todaySiding.selected}", not siding.`);
  assert.equal(todaySiding.tabs.find((t) => t.active)?.text, 'Siding', 'Crew Today Siding is not the active tab.');
  assert.ok(todaySiding.text.includes('WO-XP-SIDING'), 'Crew Today Siding does not show the Siding job.');
  assert.ok(!todaySiding.text.includes('WO-XP-HVAC'), 'Crew Today Siding still shows the Heating & cooling job.');
  const todayHvac = await readTodayTrade('hvac');
  assert.equal(todayHvac.selected, 'hvac', `Crew Today trade is "${todayHvac.selected}", not hvac.`);
  assert.equal(todayHvac.tabs.find((t) => t.active)?.text, 'Heating & cooling', 'Crew Today Heating & cooling is not the active tab.');
  assert.ok(todayHvac.text.includes('WO-XP-HVAC'), 'Crew Today Heating & cooling does not show its job.');
  assert.ok(!todayHvac.text.includes('WO-XP-SIDING'), 'Crew Today Heating & cooling still shows the Siding job.');

  /* Today only works on top of the trade filter. The HVAC job is dated today;
     the Siding job is 10 days back. */
  const todayOnlyAll = await readTodayTrade('', true);
  assert.equal(todayOnlyAll.today, '1', `Crew Today today flag is "${todayOnlyAll.today}", not 1.`);
  assert.equal(todayOnlyAll.dayTabs.find((t) => t.active)?.text, 'Today only', 'Crew Today Today only tab is not active.');
  assert.equal(todayOnlyAll.dayTabs.find((t) => t.today === '')?.href, '#/today', 'Crew Today All days tab does not clear the today filter.');
  assert.equal(todayOnlyAll.tabs.find((t) => t.trade === '')?.href, '#/today?today=1', 'Crew Today All trades tab does not keep the today filter.');
  assert.equal(todayOnlyAll.tabs.find((t) => t.trade === 'siding')?.href, '#/today?trade=siding&today=1', 'Crew Today Siding tab does not keep the today filter.');
  assert.equal(todayOnlyAll.tabs.find((t) => t.trade === 'hvac')?.href, '#/today?trade=hvac&today=1', 'Crew Today Heating & cooling tab does not keep the today filter.');
  assert.ok(todayOnlyAll.text.includes('WO-XP-HVAC'), 'Crew Today Today only does not show the job dated today.');
  assert.ok(!todayOnlyAll.text.includes('WO-XP-SIDING'), 'Crew Today Today only still shows the job 10 days back.');
  assert.ok(todayOnlyAll.note.includes('Today only'), `Crew Today today-only note is missing: ${todayOnlyAll.note}`);
  assert.equal(todayOnlyAll.partnerXpCard, false, 'Crew Today Today only shows the contractor partner XP card.');

  const todayOnlySiding = await readTodayTrade('siding', true);
  assert.equal(todayOnlySiding.selected, 'siding', `Crew Today Siding + Today only trade is "${todayOnlySiding.selected}".`);
  assert.equal(todayOnlySiding.today, '1', `Crew Today Siding + Today only flag is "${todayOnlySiding.today}".`);
  assert.equal(todayOnlySiding.tabs.find((t) => t.active)?.text, 'Siding', 'Crew Today Siding + Today only is not on the Siding tab.');
  assert.equal(todayOnlySiding.dayTabs.find((t) => t.active)?.text, 'Today only', 'Crew Today Siding + Today only is not on Today only.');
  assert.equal(todayOnlySiding.dayTabs.find((t) => t.today === '')?.href, '#/today?trade=siding', 'Crew Today Siding + Today only All days tab does not keep the trade.');
  assert.ok(!todayOnlySiding.text.includes('WO-XP-SIDING'), 'Crew Today Siding + Today only shows the Siding job from 10 days back.');
  assert.ok(!todayOnlySiding.text.includes('WO-XP-HVAC'), 'Crew Today Siding + Today only shows the Heating & cooling job.');
  assert.equal(todayOnlySiding.heading, 'You are clear for now', `Crew Today Siding + Today only heading is "${todayOnlySiding.heading}".`);

  const todayOnlyHvac = await readTodayTrade('hvac', true);
  assert.equal(todayOnlyHvac.selected, 'hvac', `Crew Today Heating & cooling + Today only trade is "${todayOnlyHvac.selected}".`);
  assert.equal(todayOnlyHvac.today, '1', `Crew Today Heating & cooling + Today only flag is "${todayOnlyHvac.today}".`);
  assert.ok(todayOnlyHvac.text.includes('WO-XP-HVAC'), 'Crew Today Heating & cooling + Today only does not show its job.');
  assert.ok(!todayOnlyHvac.text.includes('WO-XP-SIDING'), 'Crew Today Heating & cooling + Today only still shows the Siding job.');
  assert.equal(todayOnlyHvac.dayTabs.find((t) => t.today === '')?.href, '#/today?trade=hvac', 'Crew Today Heating & cooling + Today only All days tab does not keep the trade.');

  await page.goto('about:blank');
  await page.goto(`${TARGET}#/crew`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#crew-trades', { timeout: 15_000 });
  const heatProfile = await page.evaluate(() => ({
    trades: document.querySelector('#crew-trades')?.dataset.trades || '',
    tradesText: document.querySelector('#crew-trades')?.textContent.replace(/\s+/g, ' ').trim() || '',
    rank: document.querySelector('#crew-xp-own')?.dataset.rank || '',
    crews: document.querySelector('#crew-xp-own')?.dataset.crews || '',
    rankText: document.querySelector('#crew-xp-rank')?.textContent.trim() || '',
    headerRankText: document.querySelector('#crew-xp .card-head')?.textContent.replace(/\s+/g, ' ').trim() || '',
  }));
  assert.equal(heatProfile.trades, 'hvac', `Crew Heat profile trades are "${heatProfile.trades}", not hvac.`);
  assert.ok(heatProfile.tradesText.includes('Heating & cooling'), `Crew Heat profile trade text is "${heatProfile.tradesText}".`);
  assert.equal(heatProfile.rank, '5', `Crew Heat rank is ${heatProfile.rank}, not 5.`);
  assert.equal(heatProfile.crews, '7', `Crew Heat crew count is ${heatProfile.crews}, not 7.`);
  assert.equal(heatProfile.rankText, 'Rank #5 of 7 crews on the XP leaderboard', `Crew Heat rank text is "${heatProfile.rankText}".`);
  assert.ok(heatProfile.headerRankText.includes('Rank #5 of 7'), `Crew Heat header rank badge is missing: ${heatProfile.headerRankText}`);
  console.log('crew Today: tabs All trades / Siding / Heating & cooling plus All days / Today only; Siding shows only WO-XP-SIDING, Heating & cooling shows only WO-XP-HVAC; Today only shows only WO-XP-HVAC, and Siding + Today only is clear; Crew Heat profile shows hvac and Rank #5 of 7');

  /* ---------- My crew board: trade and time filters, XP on each crew row ---------- */
  const readCrewBoard = async (trade = '', period = '') => {
    const parts = [];
    if (trade) parts.push(`trade=${trade}`);
    if (period) parts.push(`period=${period}`);
    const hash = `#/crew${parts.length ? `?${parts.join('&')}` : ''}`;
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForFunction(({ t, p }) => document.querySelector('#crew-board-trades')?.dataset.trade === t && document.querySelector('#crew-board-period')?.dataset.period === p, { t: trade, p: period });
    await page.waitForTimeout(100);
    return page.evaluate(() => {
      const rows = {};
      document.querySelectorAll('#crew-board tbody tr[data-crew]').forEach((tr) => {
        rows[tr.dataset.crew] = { xp: tr.dataset.xp || '', rank: tr.dataset.xpRank || '', text: tr.textContent.replace(/\s+/g, ' ').trim() };
      });
      return {
        trade: document.querySelector('#crew-board-trades')?.dataset.trade || '',
        period: document.querySelector('#crew-board-period')?.dataset.period || '',
        tradeTabs: [...document.querySelectorAll('#crew-board-trades a')].map((a) => ({ trade: a.dataset.trade || '', text: a.textContent.trim(), href: a.getAttribute('href') || '', active: a.classList.contains('active') })),
        periodTabs: [...document.querySelectorAll('#crew-board-period a')].map((a) => ({ period: a.dataset.period || '', text: a.textContent.trim(), href: a.getAttribute('href') || '', active: a.classList.contains('active') })),
        headers: [...document.querySelectorAll('#crew-board thead th')].map((th) => th.textContent.trim()),
        rows,
        text: document.querySelector('#crew-board')?.textContent.replace(/\s+/g, ' ').trim() || '',
      };
    });
  };
  const boardAll = await readCrewBoard();
  assert.equal(boardAll.trade, '', `My crew board default trade is "${boardAll.trade}", not All trades.`);
  assert.equal(boardAll.period, '', `My crew board default period is "${boardAll.period}", not All time.`);
  assert.deepEqual(boardAll.tradeTabs.map((t) => t.text), ['All trades', 'Siding', 'Heating & cooling'], 'My crew board trade tabs are wrong.');
  assert.deepEqual(boardAll.periodTabs.map((t) => t.text), ['All time', 'This year', 'This month', 'This week', 'Today'], 'My crew board time tabs are wrong.');
  assert.equal(boardAll.tradeTabs.find((t) => t.active)?.text, 'All trades', 'My crew board All trades is not active by default.');
  assert.equal(boardAll.periodTabs.find((t) => t.active)?.text, 'All time', 'My crew board All time is not active by default.');
  assert.equal(boardAll.rows['Crew Side']?.xp, '21', `My crew board Crew Side XP is ${boardAll.rows['Crew Side']?.xp}, not 21.`);
  assert.equal(boardAll.rows['Crew Heat']?.xp, '19', `My crew board Crew Heat XP is ${boardAll.rows['Crew Heat']?.xp}, not 19.`);
  assert.equal(boardAll.rows['Crew Heat']?.rank, '5', `My crew board Crew Heat rank is ${boardAll.rows['Crew Heat']?.rank}, not 5.`);
  assert.deepEqual(boardAll.headers, ['Crew', 'Rank', 'XP', 'This week', 'Target', 'Of target', 'This month', 'All time', 'Jobs', 'Days'], 'My crew board headers are wrong.');
  assert.ok(boardAll.rows['Crew Heat']?.text.includes('19 XP') && boardAll.rows['Crew Heat']?.text.includes('#5 of 7'), `My crew board Crew Heat row is missing XP or rank: ${boardAll.rows['Crew Heat']?.text}`);
  assert.ok(boardAll.rows['Crew Side']?.text.includes('21 XP') && boardAll.rows['Crew Side']?.text.includes('#4 of 7'), `My crew board Crew Side row is missing XP or rank: ${boardAll.rows['Crew Side']?.text}`);
  assert.equal(boardAll.periodTabs.find((t) => t.period === 'today')?.href, '#/crew?period=today', 'My crew board Today tab does not link to the today filter.');

  const boardSidingMonth = await readCrewBoard('siding', 'month');
  assert.equal(boardSidingMonth.trade, 'siding', `My crew board Siding month trade is "${boardSidingMonth.trade}".`);
  assert.equal(boardSidingMonth.period, 'month', `My crew board Siding month period is "${boardSidingMonth.period}".`);
  assert.equal(boardSidingMonth.periodTabs.find((t) => t.active)?.text, 'This month', 'My crew board This month tab is not active.');
  assert.equal(boardSidingMonth.tradeTabs.find((t) => t.active)?.text, 'Siding', 'My crew board Siding tab is not active.');
  assert.deepEqual(Object.keys(boardSidingMonth.rows), ['Crew Side'], `My crew board Siding month rows are ${Object.keys(boardSidingMonth.rows).join(', ')}.`);
  assert.equal(boardSidingMonth.rows['Crew Side']?.xp, '21', `My crew board Siding month Crew Side XP is ${boardSidingMonth.rows['Crew Side']?.xp}, not 21.`);
  assert.equal(boardSidingMonth.rows['Crew Side']?.rank, '1', `My crew board Siding month Crew Side rank is ${boardSidingMonth.rows['Crew Side']?.rank}, not 1.`);
  assert.equal(boardSidingMonth.tradeTabs.find((t) => t.trade === 'hvac')?.href, '#/crew?trade=hvac&period=month', 'My crew board HVAC tab does not keep the month filter.');
  assert.equal(boardSidingMonth.periodTabs.find((t) => t.period === 'today')?.href, '#/crew?trade=siding&period=today', 'My crew board Today tab does not keep the Siding filter.');

  const boardHvacToday = await readCrewBoard('hvac', 'today');
  assert.equal(boardHvacToday.trade, 'hvac', `My crew board HVAC Today trade is "${boardHvacToday.trade}".`);
  assert.equal(boardHvacToday.period, 'today', `My crew board HVAC Today period is "${boardHvacToday.period}".`);
  assert.deepEqual(Object.keys(boardHvacToday.rows), ['Crew Heat'], `My crew board HVAC Today rows are ${Object.keys(boardHvacToday.rows).join(', ')}.`);
  assert.equal(boardHvacToday.rows['Crew Heat']?.xp, '19', `My crew board HVAC Today Crew Heat XP is ${boardHvacToday.rows['Crew Heat']?.xp}, not 19.`);
  assert.equal(boardHvacToday.rows['Crew Heat']?.rank, '1', `My crew board HVAC Today Crew Heat rank is ${boardHvacToday.rows['Crew Heat']?.rank}, not 1.`);
  assert.equal(boardHvacToday.periodTabs.find((t) => t.active)?.text, 'Today', 'My crew board HVAC Today Today tab is not active.');

  const boardAllToday = await readCrewBoard('', 'today');
  assert.deepEqual(Object.keys(boardAllToday.rows), ['Crew Heat'], `My crew board All trades Today rows are ${Object.keys(boardAllToday.rows).join(', ')}.`);
  assert.equal(boardAllToday.rows['Crew Heat']?.xp, '19', `My crew board All trades Today Crew Heat XP is ${boardAllToday.rows['Crew Heat']?.xp}, not 19.`);
  assert.equal(boardAllToday.tradeTabs.find((t) => t.trade === 'hvac')?.href, '#/crew?trade=hvac&period=today', 'My crew board HVAC tab does not keep the today filter.');
  assert.equal(boardAllToday.periodTabs.find((t) => t.period === 'week')?.href, '#/crew?period=week', 'My crew board This week tab does not clear the trade.');

  const boardSidingToday = await readCrewBoard('siding', 'today');
  assert.deepEqual(Object.keys(boardSidingToday.rows), [], `My crew board Siding Today rows are ${Object.keys(boardSidingToday.rows).join(', ')}.`);
  assert.ok(boardSidingToday.text.includes('No Siding crew XP'), `My crew board Siding Today empty message is missing: ${boardSidingToday.text}`);
  await page.goto('about:blank');
  console.log('my crew board: Rank column plus 3 trade tabs and 5 time tabs with Today; Siding month shows only Crew Side 21 XP rank #1; HVAC Today and All trades Today show only Crew Heat 19 XP; Siding Today is empty; My crew header badge shows Crew Alpha · 242 XP');

  /* ---------- Spend XP: rewards, balance, career XP unchanged ---------- */
  const switchUser = async (role) => {
    if (!page.url().startsWith(TARGET)) {
      await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await waitForApp(page);
    }
    await page.evaluate(async ({ key, role }) => {
      const state = JSON.parse(localStorage.getItem(key) || '{}');
      /* The quick local copy can leave the big work-order list in its own
         record. Read that record before switching, or the next user would see
         no earned XP. */
      const workOrders = await new Promise((resolve) => {
        try {
          const req = indexedDB.open('tsf-demo-store', 1);
          req.onupgradeneeded = () => {
            try { req.result.createObjectStore('kv'); } catch {}
          };
          req.onsuccess = () => {
            const db = req.result;
            try {
              if (!db.objectStoreNames.contains('kv')) return resolve(null);
              const get = db.transaction('kv', 'readonly').objectStore('kv').get('part:workOrders');
              get.onsuccess = () => resolve(get.result || null);
              get.onerror = () => resolve(null);
            } catch { resolve(null); }
          };
          req.onerror = () => resolve(null);
          req.onblocked = () => resolve(null);
          setTimeout(() => resolve(null), 1500);
        } catch { resolve(null); }
      });
      if (Array.isArray(workOrders) && workOrders.length) {
        state.roofing = { ...(state.roofing || {}), workOrders };
      }
      state.alerts = [];
      if (role === 'alpha') {
        state.role = 'worker';
        state.customerSession = '';
        state.staffContractorId = 'C-XP';
        state.staffSession = 'alpha.worker@example.com';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'alpha.worker@example.com' };
        state.profile = { ...(state.profile || {}), email: 'alpha.worker@example.com', name: 'Alpha Worker' };
        state.staffAccounts = [{ id: 'STAFF-XP-A', email: 'alpha.worker@example.com', role: 'worker', refId: 'C-XP', crew: 'Crew Alpha', name: 'Alpha Worker', company: 'Exact XP Roofing', created: '2026-12-01T10:00:00.000Z', status: 'active' }];
      } else if (role === 'partner') {
        state.role = 'contractor';
        state.customerSession = '';
        state.staffContractorId = 'C-XP';
        state.staffSession = 'c-xp@example.com';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'c-xp@example.com' };
        state.profile = { ...(state.profile || {}), email: 'c-xp@example.com', name: 'Exact Partner' };
        state.staffAccounts = [];
      } else {
        state.role = 'admin';
        state.customerSession = '';
        state.staffSession = '';
        state.staffContractorId = null;
        state.ownerEmail = 'owner@example.com';
        state.ownerName = 'Owner Account';
        state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
        state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
        state.staffAccounts = [];
      }
      localStorage.setItem(key, JSON.stringify(state));
      await new Promise((resolve) => {
        const req = indexedDB.deleteDatabase('tsf-demo-store');
        req.onsuccess = resolve;
        req.onerror = resolve;
        req.onblocked = resolve;
      });
    }, { key: KEY, role });
    await page.goto('about:blank');
  };
  const readShop = (selector) => page.evaluate((sel) => {
    const shop = document.querySelector(sel);
    const items = {};
    shop?.querySelectorAll('.xp-shop-item').forEach((el) => {
      items[el.dataset.reward || ''] = {
        cost: el.dataset.cost || '',
        owned: el.dataset.owned || '',
        button: Boolean(el.querySelector('[data-action="xp-reward-open"]')),
        text: el.textContent.replace(/\s+/g, ' ').trim(),
      };
    });
    return {
      exists: Boolean(shop),
      available: shop?.dataset.available || '',
      spent: shop?.dataset.spent || '',
      kind: shop?.dataset.kind || '',
      partnerId: shop?.dataset.partnerId || '',
      crew: shop?.dataset.crew || '',
      items,
      buttons: shop?.querySelectorAll('[data-action="xp-reward-open"]').length || 0,
      text: shop?.textContent.replace(/\s+/g, ' ').trim() || '',
    };
  }, selector);
  const buyReward = async (selector, rewardId, nextAvailable) => {
    await page.locator(`${selector} [data-reward="${rewardId}"] [data-action="xp-reward-open"]`).click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
    const sheet = await page.evaluate(() => ({
      title: document.querySelector('#modal-root .modal-head h3')?.textContent.trim() || '',
      text: document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '',
      submit: document.querySelector('#modal-root .modal button[type="submit"]')?.textContent.trim() || '',
      hidden: {
        kind: document.querySelector('#xp-buy-kind')?.value || '',
        partner: document.querySelector('#xp-buy-partner')?.value || '',
        crew: document.querySelector('#xp-buy-crew')?.value || '',
        reward: document.querySelector('#xp-buy-reward')?.value || '',
      },
    }));
    await page.locator('#modal-root .modal button[type="submit"]').click();
    await page.waitForFunction(({ sel, next }) => document.querySelector(sel)?.dataset.available === next, { sel: selector, next: nextAvailable }, { timeout: 10_000 });
    await page.waitForFunction(() => !document.querySelector('#modal-root .modal'), null, { timeout: 10_000 });
    return sheet;
  };

  /* Crew Heat has 19 XP, so every reward is out of reach and no Spend button shows. */
  await page.goto(`${TARGET}#/crew`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#crew-xp-shop', { timeout: 15_000 });
  const heatShop = await readShop('#crew-xp-shop');
  assert.equal(heatShop.available, '19', `Crew Heat shop available XP is ${heatShop.available}, not 19.`);
  assert.equal(heatShop.buttons, 0, 'Crew Heat has a Spend XP button with only 19 XP.');
  assert.ok(heatShop.items.gold?.text.includes('Need 31 more XP'), `Crew Heat Gold name should need 31 more XP: ${heatShop.items.gold?.text}`);
  await page.goto('about:blank');

  /* Crew Alpha: 242 XP buys Gold name (50) and Tiger badge (100), leaving 92. */
  await switchUser('alpha');
  await page.goto(`${TARGET}#/crew`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#crew-xp-shop', { timeout: 15_000 });
  const crewShop0 = await readShop('#crew-xp-shop');
  assert.equal(crewShop0.kind, 'crew', `Crew shop kind is "${crewShop0.kind}", not crew.`);
  assert.equal(crewShop0.partnerId, 'C-XP', `Crew shop partner is "${crewShop0.partnerId}", not C-XP.`);
  assert.equal(crewShop0.crew, 'Crew Alpha', `Crew shop crew is "${crewShop0.crew}", not Crew Alpha.`);
  assert.equal(crewShop0.available, '242', `Crew Alpha shop starts with ${crewShop0.available} XP, not 242.`);
  assert.equal(crewShop0.spent, '0', `Crew Alpha shop starts with ${crewShop0.spent} XP spent, not 0.`);
  assert.equal(crewShop0.buttons, 3, `Crew Alpha shop has ${crewShop0.buttons} Spend buttons, not 3.`);
  assert.equal(crewShop0.items.gold?.cost, '50', `Gold name costs ${crewShop0.items.gold?.cost}, not 50.`);
  assert.equal(crewShop0.items.tiger?.cost, '100', `Tiger badge costs ${crewShop0.items.tiger?.cost}, not 100.`);
  assert.equal(crewShop0.items.crown?.cost, '200', `Crown badge costs ${crewShop0.items.crown?.cost}, not 200.`);
  assert.ok(crewShop0.text.includes('Career XP and rank stay on the leaderboard'), `Crew shop does not say rank stays: ${crewShop0.text}`);
  assert.ok(crewShop0.text.includes('No money, fees or pay'), `Crew shop does not say no money is involved: ${crewShop0.text}`);
  assert.equal(await page.locator('#crew-xp-available').innerText(), '242 XP available to spend · 0 XP spent', 'Crew Alpha initial available XP line is wrong.');

  const crewGoldSheet = await buyReward('#crew-xp-shop', 'gold', '192');
  assert.equal(crewGoldSheet.title, 'Spend 50 XP?', `Crew Gold name confirm title is "${crewGoldSheet.title}".`);
  assert.ok(crewGoldSheet.text.includes('This spends 50 XP from 242 available'), `Crew Gold name confirm is missing the cost: ${crewGoldSheet.text}`);
  assert.ok(crewGoldSheet.text.includes('Career XP and rank stay the same') && crewGoldSheet.text.includes('cannot be undone'), `Crew Gold name confirm warnings are incomplete: ${crewGoldSheet.text}`);
  assert.deepEqual(crewGoldSheet.hidden, { kind: 'crew', partner: 'C-XP', crew: 'Crew Alpha', reward: 'gold' }, 'Crew Gold name confirm fields are wrong.');
  const crewGold = await page.evaluate((key) => {
    const own = document.querySelector('#crew-xp-own');
    const spend = JSON.parse(localStorage.getItem(key) || '{}').roofing?.xpSpend || [];
    return {
      total: document.querySelector('#crew-xp-total')?.textContent.trim() || '',
      availableLine: document.querySelector('#crew-xp-available')?.textContent.trim() || '',
      ownAvailable: own?.dataset.xpAvailable || '',
      ownSpent: own?.dataset.xpSpent || '',
      ownRewards: own?.dataset.rewards || '',
      badges: document.querySelector('#crew-xp-rewards')?.textContent.replace(/\s+/g, ' ').trim() || '',
      headerGold: Boolean(document.querySelector('#crew-header-badge .xp-gold-name')),
      spend,
    };
  }, KEY);
  assert.equal(crewGold.total, '242 XP', `Crew Alpha total XP after spending is ${crewGold.total}, not 242 XP.`);
  assert.equal(crewGold.availableLine, '192 XP available to spend · 50 XP spent', `Crew Alpha available line after Gold name is "${crewGold.availableLine}".`);
  assert.equal(crewGold.ownAvailable, '192', `Crew Alpha own available is ${crewGold.ownAvailable}, not 192.`);
  assert.equal(crewGold.ownSpent, '50', `Crew Alpha own spent is ${crewGold.ownSpent}, not 50.`);
  assert.equal(crewGold.ownRewards, 'gold', `Crew Alpha own rewards are "${crewGold.ownRewards}", not gold.`);
  assert.ok(crewGold.badges.includes('Gold name'), `Crew Alpha XP card is missing the Gold name badge: ${crewGold.badges}`);
  assert.equal(crewGold.headerGold, true, 'The My crew header badge name is not gold after buying Gold name.');
  assert.equal(crewGold.spend.length, 1, 'The Gold name purchase was not saved once.');
  assert.equal(crewGold.spend[0]?.kind, 'crew', 'Gold name purchase kind is not crew.');
  assert.equal(crewGold.spend[0]?.partnerId, 'C-XP', 'Gold name purchase partner is not C-XP.');
  assert.equal(crewGold.spend[0]?.crew, 'Crew Alpha', 'Gold name purchase crew is not Crew Alpha.');
  assert.equal(crewGold.spend[0]?.rewardId, 'gold', 'Gold name purchase reward is not gold.');
  assert.equal(crewGold.spend[0]?.cost, 50, 'Gold name purchase cost is not 50.');

  const crewTigerSheet = await buyReward('#crew-xp-shop', 'tiger', '92');
  assert.equal(crewTigerSheet.title, 'Spend 100 XP?', `Crew Tiger badge confirm title is "${crewTigerSheet.title}".`);
  assert.ok(crewTigerSheet.text.includes('This spends 100 XP from 192 available'), `Crew Tiger badge confirm is missing the cost: ${crewTigerSheet.text}`);
  const crewShop1 = await readShop('#crew-xp-shop');
  const crewAfter = await page.evaluate((key) => {
    const own = document.querySelector('#crew-xp-own');
    const spend = JSON.parse(localStorage.getItem(key) || '{}').roofing?.xpSpend || [];
    return {
      total: document.querySelector('#crew-xp-total')?.textContent.trim() || '',
      availableLine: document.querySelector('#crew-xp-available')?.textContent.trim() || '',
      ownRewards: own?.dataset.rewards || '',
      badges: document.querySelector('#crew-xp-rewards')?.textContent.replace(/\s+/g, ' ').trim() || '',
      spend,
    };
  }, KEY);
  assert.equal(crewShop1.available, '92', `Crew Alpha shop has ${crewShop1.available} XP left, not 92.`);
  assert.equal(crewShop1.spent, '150', `Crew Alpha shop has spent ${crewShop1.spent} XP, not 150.`);
  assert.equal(crewShop1.buttons, 0, 'Crew Alpha still has a Spend button after spending down to 92 XP.');
  assert.equal(crewShop1.items.gold?.owned, '1', 'Gold name is not marked owned.');
  assert.equal(crewShop1.items.tiger?.owned, '1', 'Tiger badge is not marked owned.');
  assert.equal(crewShop1.items.crown?.owned, '0', 'Crown badge is marked owned without buying it.');
  assert.ok(crewShop1.items.crown?.text.includes('Need 108 more XP'), `Crew Alpha Crown badge should need 108 more XP: ${crewShop1.items.crown?.text}`);
  assert.equal(crewAfter.total, '242 XP', `Crew Alpha total XP after two buys is ${crewAfter.total}, not 242 XP.`);
  assert.equal(crewAfter.availableLine, '92 XP available to spend · 150 XP spent', `Crew Alpha available line after two buys is "${crewAfter.availableLine}".`);
  assert.equal(crewAfter.ownRewards, 'gold,tiger', `Crew Alpha own rewards after two buys are "${crewAfter.ownRewards}".`);
  assert.ok(crewAfter.badges.includes('Gold name') && crewAfter.badges.includes('Tiger badge'), `Crew Alpha XP card badges are incomplete: ${crewAfter.badges}`);
  assert.equal(crewAfter.spend.length, 2, `Crew Alpha spend rows are ${crewAfter.spend.length}, not 2.`);
  assert.equal(crewAfter.spend.reduce((sum, row) => sum + (Number(row.cost) || 0), 0), 150, 'Crew Alpha spend rows do not add up to 150 XP.');

  /* Career XP and the leaderboard do not go down when XP is spent. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/xp-leaderboard`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#crew-xp-board', { timeout: 15_000 });
  const spentLeaderboard = await page.evaluate(() => {
    const tr = document.querySelector('#crew-xp-board tr[data-partner-id="C-XP"][data-crew="Crew Alpha"]');
    return { xp: tr?.dataset.xp || '', rank: tr?.dataset.rank || '' };
  });
  assert.equal(spentLeaderboard.xp, '242', `Crew Alpha leaderboard XP after spending is ${spentLeaderboard.xp}, not 242.`);
  assert.equal(spentLeaderboard.rank, '1', `Crew Alpha leaderboard rank after spending is ${spentLeaderboard.rank}, not 1.`);

  /* My crew board row carries the owned rewards and gold name. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/crew`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#crew-board', { timeout: 15_000 });
  const crewBoardRewards = await page.evaluate(() => {
    const tr = document.querySelector('#crew-board tbody tr[data-crew="Crew Alpha"]');
    return {
      rewards: tr?.dataset.rewards || '',
      text: tr?.textContent.replace(/\s+/g, ' ').trim() || '',
      gold: Boolean(tr?.querySelector('td:first-child .xp-gold-name')),
    };
  });
  assert.equal(crewBoardRewards.rewards, 'gold,tiger', `Crew Alpha board row rewards are "${crewBoardRewards.rewards}", not gold,tiger.`);
  assert.ok(crewBoardRewards.text.includes('Gold name') && crewBoardRewards.text.includes('Tiger badge'), `Crew Alpha board row is missing its rewards: ${crewBoardRewards.text}`);
  assert.equal(crewBoardRewards.gold, true, 'Crew Alpha board row name is not gold after buying Gold name.');
  await page.goto('about:blank');

  /* Partner C-XP: sees Crew Alpha's rewards, spends partner XP on all three. */
  await switchUser('partner');
  await page.goto(`${TARGET}#/contractor/C-XP`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp', { timeout: 15_000 });
  await page.waitForSelector('#partner-xp-shop', { timeout: 15_000 });
  const partnerShop0 = await readShop('#partner-xp-shop');
  assert.equal(partnerShop0.kind, 'partner', `Partner shop kind is "${partnerShop0.kind}", not partner.`);
  assert.equal(partnerShop0.available, '391', `Partner shop starts with ${partnerShop0.available} XP, not 391.`);
  assert.equal(partnerShop0.spent, '0', `Partner shop starts with ${partnerShop0.spent} spent, not 0.`);
  assert.equal(partnerShop0.buttons, 3, `Partner shop has ${partnerShop0.buttons} Spend buttons, not 3.`);
  assert.equal(await page.locator('#crew-xp-shop').count(), 0, 'A partner login sees a crew Spend XP card.');
  const partnerCrewView = await page.evaluate(() => {
    const tile = document.querySelector('#crew-xp .xp-crew-card[data-crew="Crew Alpha"]');
    const badge = document.querySelector('#partner-crews [data-crew="Crew Alpha"]');
    return {
      tileRewards: tile?.dataset.rewards || '',
      tileText: tile?.textContent.replace(/\s+/g, ' ').trim() || '',
      tileGold: Boolean(tile?.querySelector('.xp-gold-name')),
      crewsBadgeRewards: badge?.dataset.crewRewards || '',
      crewsBadgeText: badge?.textContent.replace(/\s+/g, ' ').trim() || '',
      crewsBadgeGold: Boolean(badge?.querySelector('.xp-gold-name')),
      partnerAvailable: document.querySelector('#partner-xp-available')?.textContent.trim() || '',
    };
  });
  assert.equal(partnerCrewView.tileRewards, 'gold,tiger', `Crew Alpha profile tile rewards are "${partnerCrewView.tileRewards}", not gold,tiger.`);
  assert.ok(partnerCrewView.tileText.includes('Gold name') && partnerCrewView.tileText.includes('Tiger badge'), `Crew Alpha profile tile is missing its rewards: ${partnerCrewView.tileText}`);
  assert.equal(partnerCrewView.tileGold, true, 'Crew Alpha profile tile name is not gold.');
  assert.equal(partnerCrewView.crewsBadgeRewards, 'gold,tiger', `Crews card Crew Alpha rewards are "${partnerCrewView.crewsBadgeRewards}", not gold,tiger.`);
  assert.ok(partnerCrewView.crewsBadgeText.includes('Gold name') && partnerCrewView.crewsBadgeText.includes('Tiger badge'), `Crews card Crew Alpha badge is missing its rewards: ${partnerCrewView.crewsBadgeText}`);
  assert.equal(partnerCrewView.crewsBadgeGold, true, 'Crews card Crew Alpha badge name is not gold.');
  assert.equal(partnerCrewView.partnerAvailable, '391 XP available to spend · 0 XP spent', `Partner available line at start is "${partnerCrewView.partnerAvailable}".`);

  const partnerGoldSheet = await buyReward('#partner-xp-shop', 'gold', '341');
  assert.equal(partnerGoldSheet.title, 'Spend 50 XP?', `Partner Gold name confirm title is "${partnerGoldSheet.title}".`);
  assert.deepEqual(partnerGoldSheet.hidden, { kind: 'partner', partner: 'C-XP', crew: '', reward: 'gold' }, 'Partner Gold name confirm fields are wrong.');
  const partnerTigerSheet = await buyReward('#partner-xp-shop', 'tiger', '241');
  assert.equal(partnerTigerSheet.title, 'Spend 100 XP?', `Partner Tiger badge confirm title is "${partnerTigerSheet.title}".`);
  const partnerCrownSheet = await buyReward('#partner-xp-shop', 'crown', '41');
  assert.equal(partnerCrownSheet.title, 'Spend 200 XP?', `Partner Crown badge confirm title is "${partnerCrownSheet.title}".`);
  const partnerShop1 = await readShop('#partner-xp-shop');
  const partnerAfter = await page.evaluate((key) => {
    const rewards = document.querySelector('#partner-xp-rewards');
    const spend = JSON.parse(localStorage.getItem(key) || '{}').roofing?.xpSpend || [];
    return {
      total: document.querySelector('#partner-xp-total')?.textContent.trim() || '',
      availableLine: document.querySelector('#partner-xp-available')?.textContent.trim() || '',
      availableAttr: document.querySelector('#partner-xp-available')?.dataset.available || '',
      spentAttr: document.querySelector('#partner-xp-available')?.dataset.spent || '',
      rewards: rewards?.dataset.rewards || '',
      badges: rewards?.textContent.replace(/\s+/g, ' ').trim() || '',
      h1Gold: Boolean(document.querySelector('#app h1.xp-gold-name')),
      spend,
    };
  }, KEY);
  assert.equal(partnerShop1.available, '41', `Partner shop has ${partnerShop1.available} XP left, not 41.`);
  assert.equal(partnerShop1.spent, '350', `Partner shop has spent ${partnerShop1.spent} XP, not 350.`);
  assert.equal(partnerShop1.buttons, 0, 'Partner shop still has a Spend button after buying all three rewards.');
  assert.equal(partnerShop1.items.gold?.owned, '1', 'Partner Gold name is not marked owned.');
  assert.equal(partnerShop1.items.tiger?.owned, '1', 'Partner Tiger badge is not marked owned.');
  assert.equal(partnerShop1.items.crown?.owned, '1', 'Partner Crown badge is not marked owned.');
  assert.equal(partnerAfter.total, '391 XP', `Partner total XP after spending is ${partnerAfter.total}, not 391 XP.`);
  assert.equal(partnerAfter.availableLine, '41 XP available to spend · 350 XP spent', `Partner available line after spending is "${partnerAfter.availableLine}".`);
  assert.equal(partnerAfter.availableAttr, '41', `Partner available attribute is ${partnerAfter.availableAttr}, not 41.`);
  assert.equal(partnerAfter.spentAttr, '350', `Partner spent attribute is ${partnerAfter.spentAttr}, not 350.`);
  assert.equal(partnerAfter.rewards, 'gold,tiger,crown', `Partner rewards are "${partnerAfter.rewards}", not gold,tiger,crown.`);
  assert.ok(partnerAfter.badges.includes('Gold name') && partnerAfter.badges.includes('Tiger badge') && partnerAfter.badges.includes('Crown badge'), `Partner reward badges are incomplete: ${partnerAfter.badges}`);
  assert.equal(partnerAfter.h1Gold, true, 'The partner name is not gold after buying Gold name.');
  assert.equal(partnerAfter.spend.length, 5, `Total spend rows are ${partnerAfter.spend.length}, not 5.`);
  assert.equal(partnerAfter.spend.filter((row) => row.kind === 'partner' && row.partnerId === 'C-XP').reduce((sum, row) => sum + (Number(row.cost) || 0), 0), 350, 'Partner C-XP spend rows do not add up to 350 XP.');
  assert.equal(partnerAfter.spend.reduce((sum, row) => sum + (Number(row.cost) || 0), 0), 500, 'All spend rows do not add up to 500 XP.');

  /* The office can read the rewards but gets no Spend XP card for someone else's XP. */
  await switchUser('admin');
  await page.goto(`${TARGET}#/contractor/C-XP`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await waitForApp(page);
  await page.waitForSelector('#partner-xp', { timeout: 15_000 });
  const adminView = await page.evaluate(() => ({
    partnerShop: Boolean(document.querySelector('#partner-xp-shop')),
    crewShop: Boolean(document.querySelector('#crew-xp-shop')),
    availableLine: document.querySelector('#partner-xp-available')?.textContent.trim() || '',
    rewards: document.querySelector('#partner-xp-rewards')?.dataset.rewards || '',
    h1Gold: Boolean(document.querySelector('#app h1.xp-gold-name')),
  }));
  assert.equal(adminView.partnerShop, false, 'The office gets a Spend XP card for a partner\'s XP.');
  assert.equal(adminView.crewShop, false, 'The office gets a Spend XP card for a crew\'s XP.');
  assert.equal(adminView.availableLine, '41 XP available to spend · 350 XP spent', `The office sees the wrong partner available line: ${adminView.availableLine}`);
  assert.equal(adminView.rewards, 'gold,tiger,crown', `The office sees the wrong partner rewards: ${adminView.rewards}`);
  assert.equal(adminView.h1Gold, true, 'The partner Gold name is not visible to the office.');
  await page.goto('about:blank');
  console.log('spend XP: Crew Heat 19 XP has no Spend button; Crew Alpha buys Gold name and Tiger badge (242 earned, 92 left, 150 spent, 242 still on the leaderboard) and cannot afford Crown; C-XP buys all three (391 earned, 41 left, 350 spent); owned rewards show on cards and boards; the office sees no Spend XP card');

  assert.deepEqual(errors, [], `The app reported browser errors: ${errors.join(' | ')}`);
  console.log(`XP check passed on ${TARGET}`);
} finally {
  await browser.close();
  stop();
}
