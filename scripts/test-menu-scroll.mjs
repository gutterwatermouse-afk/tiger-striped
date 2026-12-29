// Browser test for the side menu scroll memory and page-top behaviour.
// Run with: source scripts/browser-env.sh && node scripts/test-menu-scroll.mjs
import { firefox } from 'playwright';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import fs from 'node:fs';

const PORT = 3270;
const DIR = `/tmp/menu-scroll-${process.pid}`;
fs.rmSync(DIR, { recursive: true, force: true });
const BASE = `http://127.0.0.1:${PORT}`;
const API = `${BASE}/api`;
const OWNER = 'gutterwatermouse@gmail.com';

const srv = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TSF_DATA_FILE: `${DIR}/store.json`,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: 'TestOwnerPass123!',
    RESEND_API_KEY: '',
    STRIPE_SECRET_KEY: '',
  },
  stdio: 'ignore',
});
const stop = () => {
  try { srv.kill('SIGTERM'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) { try { if ((await fetch(`${API}/health`)).ok) break; } catch {} await sleep(250); }

let cookie = '';
const call = async (path, opts = {}) => {
  const headers = { ...(opts.headers || {}) };
  if (opts.body && !headers['content-type']) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const res = await fetch(API + path, { method: opts.method || (opts.body ? 'POST' : 'GET'), headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const set = res.headers.getSetCookie?.() || [];
  if (set.length) cookie = set.map((c) => c.split(';')[0]).join('; ');
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

let r = await call('/login', { body: { email: OWNER, password: 'TestOwnerPass123!' } });
if (r.status !== 200) { console.log('FAIL owner login', r.status); stop(); process.exit(1); }
const today = new Date().toISOString().slice(0, 10);
const ws = {
  version: 15, cleanSlate: true, resetEpoch: 'menu-scroll-test', ownerEmail: OWNER, ownerName: 'Owner', adminEpoch: '2026-11-16-owner-1',
  security: { requireTwoFactor: false },
  customers: [], invoices: [], escrows: [], purchaseOrders: [], documents: [], applications: [], contractorApplications: [],
  staffAccounts: [{ email: OWNER, role: 'admin', refId: '', name: 'Owner' }],
  payroll: { employees: [], runs: [] },
  accounting: { seq: 1, journal: [{ id: 'JE-1', key: 'manual:seed', date: today, at: `${today}T12:00:00.000Z`, memo: 'Seed', ref: 'seed', source: 'manual', lines: [{ code: '1000', dr: 1000, cr: 0 }, { code: '4000', dr: 0, cr: 1000 }], total: 1000 }], expenses: [] },
  store: { funds: 0, owned: [], ledger: [] },
  alerts: [], audit: [], salesChats: {}, receiptScans: [],
  tigerStore: { items: [], orders: [], carts: {}, ads: [], adPayments: [], giftCards: [] },
  market: { listings: [] }, messenger: { threads: [] }, tradesbook: { posts: [] },
  roofing: {
    contractors: [], salesStaff: [], workOrders: [], documents: [], dailyProgress: [], safetySignoffs: [], crewLog: [], reviews: [], payouts: [], emails: [], receipts: [],
    quotes: [], estimates: [], quoteRequests: [], subscriptions: { perSeat: 400, mrr: 0, seatPayments: [] }, bidFee: 8.5, feeTiers: [], weatherCity: 'Calgary',
  },
};
r = await call('/state', { method: 'PUT', body: { data: ws, baseRev: 0, partial: false } });
if (!r.data?.ok) { console.log('FAIL seed workspace', r.status); stop(); process.exit(1); }

const out = [];
const check = (name, ok, detail = '') => { out.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' :: ' + detail : ''}`); };
const state = {
  ...JSON.parse(JSON.stringify(ws)),
  role: 'admin',
  auth: { onboarded: true, signedOut: false, loginDue: false, email: OWNER },
  profile: { email: OWNER, name: 'Owner' },
  staffSession: '',
  toolDelivery: { applications: [], requests: [], documents: [], counters: {}, driverViewId: '' },
  messages: [], sessions: [],
};

const browser = await firefox.launch();
const makePage = async (viewport) => {
  const ctx = await browser.newContext({
    viewport,
    storageState: { cookies: [], origins: [{ origin: BASE, localStorage: [
      { name: 'tsf-viking-demo-v1', value: JSON.stringify(state) },
      { name: 'tsf-install-dismissed-at', value: String(Date.now()) },
      { name: 'ts-tour-seen-admin', value: '1' },
    ] }] },
  });
  const pair = cookie.split(';')[0];
  const at = pair.indexOf('=');
  await ctx.addCookies([{ name: pair.slice(0, at), value: pair.slice(at + 1), url: BASE }]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  return { ctx, page, errors };
};
const menuState = (page) => page.evaluate(() => {
  const side = document.querySelector('#app .sidebar');
  const active = side ? side.querySelector('.nav a.active') : null;
  const box = side?.getBoundingClientRect();
  const item = active?.getBoundingClientRect();
  return {
    sideTop: side ? Math.round(side.scrollTop) : -1,
    sideMax: side ? Math.round(side.scrollHeight - side.clientHeight) : 0,
    activeHref: active ? active.getAttribute('href') : '',
    activeVisible: Boolean(box && item && item.top >= box.top - 1 && item.bottom <= box.bottom + 1),
    winY: Math.round(window.scrollY),
    navOpen: document.body.classList.contains('nav-open'),
  };
});
const scrollSide = (page, y) => page.evaluate((top) => {
  const side = document.querySelector('#app .sidebar');
  if (!side) return -1;
  side.scrollTop = top;
  return Math.round(side.scrollTop);
}, y);
const groupState = (page) => page.evaluate(() => {
  const side = document.querySelector('#app .sidebar');
  const folds = side ? [...side.querySelectorAll('.nav-fold')] : [];
  const allLinks = side ? [...side.querySelectorAll('.nav a')] : [];
  const box = side?.getBoundingClientRect();
  const visible = (el) => {
    if (!el || !box || el.closest('details:not([open])')) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1 && r.left >= box.left - 1 && r.right <= box.right + 1;
  };
  return {
    folds: folds.map((d) => {
      const links = [...d.querySelectorAll('.nav a')];
      return {
        key: d.dataset.navGroup || '',
        bar: d.querySelector('summary.nav-bar')?.innerText.replace(/\s+/g, ' ').trim() || '',
        open: d.open,
        links: links.length,
        renderedLinks: links.filter((a) => !a.closest('details:not([open])') && a.getClientRects().length > 0).length,
        visibleLinks: links.filter(visible).length,
        hrefs: links.map((a) => a.getAttribute('href')),
      };
    }),
    looseLinks: allLinks.filter((a) => !a.closest('.nav-fold')).length,
    flatGroups: side ? [...side.children].filter((el) => el.classList?.contains('nav') || el.classList?.contains('nav-group')).length : 0,
  };
});
const barClick = async (page, key) => {
  const found = await page.evaluate((k) => {
    const side = document.querySelector('#app .sidebar');
    const sum = side?.querySelector(`.nav-fold[data-nav-group="${k}"] > summary.nav-bar`);
    if (!side || !sum) return false;
    const box = side.getBoundingClientRect();
    const r = sum.getBoundingClientRect();
    if (r.top < box.top + 4) side.scrollTop -= box.top + 8 - r.top;
    else if (r.bottom > box.bottom - 4) side.scrollTop += r.bottom - box.bottom + 8;
    return true;
  }, key);
  if (!found) throw new Error('menu bar not found: ' + key);
  await page.waitForTimeout(80);
  await page.locator(`#app .sidebar .nav-fold[data-nav-group="${key}"] > summary.nav-bar`).click();
  await page.waitForTimeout(220);
};
const openPhoneMenu = async (page) => {
  const toggle = page.locator('.mobile-tabs [data-action="nav-toggle"]');
  const isOpen = () => page.evaluate(() => document.body.classList.contains('nav-open'));
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (!(await isOpen())) {
      try {
        await toggle.click({ timeout: 3500 });
        await page.waitForFunction(() => document.body.classList.contains('nav-open'), null, { timeout: 2500 });
      } catch (err) {
        // Start-up can replace the button or close the drawer once. Try again.
        await page.waitForTimeout(450);
        continue;
      }
    }
    // A late start-up hash change can close the drawer; open it again if that happens.
    await page.waitForTimeout(450);
    if (await isOpen()) break;
    await page.waitForTimeout(250);
  }
  await page.waitForTimeout(200);
};
const scrollToLink = (page, href) => page.evaluate((h) => {
  const side = document.querySelector('#app .sidebar');
  const a = side?.querySelector(`a[href="${h}"]`);
  if (!side || !a) return { ok: false };
  const det = a.closest('details');
  if (det && !det.open) det.open = true;
  const box = side.getBoundingClientRect();
  const item = a.getBoundingClientRect();
  side.scrollTop = Math.max(0, side.scrollTop + (item.top - box.top) - 120);
  return { ok: true, top: Math.round(side.scrollTop) };
}, href);

/* ---------- Desktop menu ---------- */
const desk = await makePage({ width: 1280, height: 640 });
await desk.page.goto(`${BASE}/#/today`, { waitUntil: 'domcontentloaded' });
await desk.page.waitForSelector('#app .shell', { timeout: 20000 });
await desk.page.waitForTimeout(1400);
let m = await menuState(desk.page);
check('desktop menu has its own scroll area', m.sideMax > 20 && m.sideTop === 0, JSON.stringify(m));

let gs = await groupState(desk.page);
const tradeHrefs = ['#/roofing', '#/rhino', '#/honeybadger', '#/solar', '#/hvac', '#/electrical', '#/plumbing', '#/steam', '#/carpentry', '#/drywall', '#/welding', '#/windows', '#/eavestrough', '#/painting', '#/insulation', '#/concrete'];
const tradesFold = gs.folds.find((f) => f.key === 'trades');
check('every menu grouping is a sideways bar and no link sits loose in the sidebar',
  gs.folds.length === 7 && gs.looseLinks === 0 && gs.flatGroups === 0 && gs.folds.every((f) => f.bar && /\d+ (trades|links?|shops)$/.test(f.bar) && f.links > 0),
  JSON.stringify(gs.folds.map((f) => ({ key: f.key, bar: f.bar, links: f.links }))));
check('only the grouping of the open page starts open', gs.folds.find((f) => f.key === 'home')?.open === true && gs.folds.filter((f) => f.open).length === 1,
  JSON.stringify(gs.folds.filter((f) => f.open).map((f) => f.key)));
check('Trades bar says 16 trades and holds the 16 trade portals',
  tradesFold && /Trades/.test(tradesFold.bar) && /16 trades/.test(tradesFold.bar) && tradesFold.links === 16 && tradeHrefs.every((h) => tradesFold.hrefs.includes(h)) && tradesFold.open === false && tradesFold.visibleLinks === 0,
  JSON.stringify(tradesFold));

await barClick(desk.page, 'trades');
gs = await groupState(desk.page);
let tf = gs.folds.find((f) => f.key === 'trades');
m = await menuState(desk.page);
check('pushing the Trades bar opens all 16 trade links in the sidebar', tf.open === true && tf.renderedLinks === 16 && m.sideMax > 150,
  JSON.stringify({ open: tf.open, rendered: tf.renderedLinks, sideMax: m.sideMax }));
// Fold the two open bars (Home and Trades), then check every grouping bar.
await barClick(desk.page, 'trades');
await barClick(desk.page, 'home');
gs = await groupState(desk.page);
for (const f of gs.folds) {
  if (f.open) throw new Error('menu bar still open before the bar test: ' + f.key);
}
let allBarsOk = true;
const barLog = [];
for (const f of gs.folds) {
  await barClick(desk.page, f.key);
  const opened = (await groupState(desk.page)).folds.find((x) => x.key === f.key);
  await barClick(desk.page, f.key);
  const closed2 = (await groupState(desk.page)).folds.find((x) => x.key === f.key);
  if (!(opened.open && opened.renderedLinks === f.links && !closed2.open && closed2.renderedLinks === 0)) allBarsOk = false;
  barLog.push(`${f.key}:${opened.renderedLinks}/${f.links}`);
}
check('pushing every grouping bar opens its links and pushing again folds them', allBarsOk, barLog.join(' '));

const target1 = '#/material-buyback';
let pre = await scrollToLink(desk.page, target1);
await desk.page.waitForTimeout(250);
m = await menuState(desk.page);
const before1 = m.sideTop;
await desk.page.locator(`#app .sidebar a[href="${target1}"]`).click();
await desk.page.waitForFunction(() => location.hash === '#/material-buyback', null, { timeout: 10000 });
await desk.page.waitForTimeout(900);
m = await menuState(desk.page);
check('desktop menu keeps its scroll place after opening a portal and keeps the portal in view',
  before1 > 0 && Math.abs(m.sideTop - before1) <= 6 && m.activeHref === target1 && m.activeVisible,
  JSON.stringify({ before1, pre, m }));

// Main page page must start at top when another portal opens.
await desk.page.evaluate(() => { const v = document.getElementById('view'); if (v) v.style.minHeight = '2200px'; window.scrollTo(0, 420); });
await desk.page.waitForTimeout(200);
const winBefore = (await menuState(desk.page)).winY;
const target2 = '#/accounting';
pre = await scrollToLink(desk.page, target2);
await desk.page.waitForTimeout(200);
m = await menuState(desk.page);
const before2 = m.sideTop;
await desk.page.locator(`#app .sidebar a[href="${target2}"]`).click();
await desk.page.waitForFunction(() => location.hash === '#/accounting', null, { timeout: 10000 });
await desk.page.waitForTimeout(1000);
m = await menuState(desk.page);
check('opening another portal scrolls the page to the top and keeps the menu place',
  winBefore > 100 && m.winY === 0 && before2 > 0 && Math.abs(m.sideTop - before2) <= 8 && m.activeHref === target2 && m.activeVisible,
  JSON.stringify({ winBefore, before2, m }));

// Clicking the active portal again still scrolls the page to the top.
await desk.page.evaluate(() => { const v = document.getElementById('view'); if (v) v.style.minHeight = '2200px'; window.scrollTo(0, 500); });
await desk.page.waitForTimeout(200);
const sameBefore = (await menuState(desk.page)).winY;
await desk.page.locator(`#app .sidebar a[href="${target2}"]`).click();
await desk.page.waitForTimeout(500);
m = await menuState(desk.page);
check('clicking the active menu item scrolls the page to the top', sameBefore > 100 && m.winY === 0, JSON.stringify({ sameBefore, m }));

/* ---------- Phone menu drawer ---------- */
const phone = await makePage({ width: 390, height: 640 });
await phone.page.goto(`${BASE}/#/today`, { waitUntil: 'domcontentloaded' });
await phone.page.waitForSelector('#app .shell', { timeout: 20000 });
await phone.page.waitForTimeout(2600);
await openPhoneMenu(phone.page);
m = await menuState(phone.page);
check('phone menu opens as a drawer with its own scroll area', m.navOpen && m.sideMax > 100, JSON.stringify(m));

gs = await groupState(phone.page);
tf = gs.folds.find((f) => f.key === 'trades');
check('phone menu shows the grouping bars with Trades folded and counted', gs.folds.length === 7 && gs.looseLinks === 0 && tf && /16 trades/.test(tf.bar) && tf.open === false && tf.visibleLinks === 0,
  JSON.stringify({ count: gs.folds.length, trades: tf && { bar: tf.bar, open: tf.open } }));
const clippedBars = await phone.page.evaluate(() => [...document.querySelectorAll('#app .sidebar .nav-bar-name > span')].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent));
check('phone menu bar names fit without being cut off', clippedBars.length === 0, JSON.stringify(clippedBars));
await barClick(phone.page, 'trades');
gs = await groupState(phone.page);
tf = gs.folds.find((f) => f.key === 'trades');
check('pushing Trades on the phone opens all 16 trade links in the drawer', tf.open === true && tf.renderedLinks === 16 && tf.links === 16,
  JSON.stringify({ open: tf.open, rendered: tf.renderedLinks, links: tf.links }));

const keep = Math.min(260, Math.max(80, m.sideMax - 60));
await scrollSide(phone.page, keep);
await phone.page.waitForTimeout(300);
const phoneKeep = (await menuState(phone.page)).sideTop;
await phone.page.locator('.nav-backdrop').click({ position: { x: 370, y: 300 }, force: true });
await phone.page.waitForTimeout(300);
const closed = await menuState(phone.page);
await openPhoneMenu(phone.page);
m = await menuState(phone.page);
check('phone menu holds its scroll place after close and reopen',
  !closed.navOpen && m.navOpen && phoneKeep > 20 && Math.abs(m.sideTop - phoneKeep) <= 4,
  JSON.stringify({ phoneKeep, closed, m }));

// Tap a portal lower in the menu, then open the menu again.
pre = await scrollToLink(phone.page, '#/accounting');
await phone.page.waitForTimeout(300);
m = await menuState(phone.page);
const phoneTap = m.sideTop;
await phone.page.locator('#app .sidebar a[href="#/accounting"]').click();
await phone.page.waitForFunction(() => location.hash === '#/accounting', null, { timeout: 10000 });
await phone.page.waitForTimeout(1000);
const afterTap = await menuState(phone.page);
await openPhoneMenu(phone.page);
m = await menuState(phone.page);
check('phone menu reopens at the same place with the portal just opened in view',
  !afterTap.navOpen && m.navOpen && phoneTap > 0 && Math.abs(m.sideTop - phoneTap) <= 8 && m.activeHref === '#/accounting' && m.activeVisible,
  JSON.stringify({ phoneTap, afterTap, m }));

// Push Trades, scroll to the last trade, tap it, then open the drawer again.
pre = await scrollToLink(phone.page, '#/concrete');
await phone.page.waitForTimeout(250);
m = await menuState(phone.page);
const tradeTap = m.sideTop;
await phone.page.locator('#app .sidebar a[href="#/concrete"]').click();
await phone.page.waitForFunction(() => location.hash === '#/concrete', null, { timeout: 10000 });
await phone.page.waitForTimeout(900);
const afterTrade = await menuState(phone.page);
await openPhoneMenu(phone.page);
m = await menuState(phone.page);
gs = await groupState(phone.page);
tf = gs.folds.find((f) => f.key === 'trades');
check('phone Trades portal opens from the bar, reopens with Trades open and the trade in view',
  !afterTrade.navOpen && m.navOpen && afterTrade.activeHref === '#/concrete' && afterTrade.activeVisible && tf.open === true
    && m.activeHref === '#/concrete' && m.activeVisible && Math.abs(m.sideTop - tradeTap) <= 8,
  JSON.stringify({ tradeTap, afterTrade, m, trades: tf && { open: tf.open, visible: tf.visibleLinks } }));

const errors = [...desk.errors, ...phone.errors].filter((e) => !/ResizeObserver|Script error/.test(e));
check('no uncaught page errors on the menu tests', errors.length === 0, errors.slice(0, 3).join(' | '));

await desk.page.screenshot({ path: 'tmp/menu-scroll-desktop.png', fullPage: false });
await phone.page.screenshot({ path: 'tmp/menu-scroll-phone.png', fullPage: false });
await browser.close();
stop();
const failed = out.filter((x) => !x).length;
console.log(`RESULT ${out.length - failed}/${out.length} passed`);
if (failed) process.exit(1);
