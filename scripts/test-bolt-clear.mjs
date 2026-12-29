// Bolt audit: no metal bolt sits on writing or a control on any screen.
//
//   source scripts/browser-env.sh; node scripts/test-bolt-clear.mjs
//   node scripts/test-bolt-clear.mjs --only=admin --view=desktop
//   node scripts/test-bolt-clear.mjs --popups=1
//
// Pages are opened offline from a seeded office for every role at desktop and
// phone widths. The Raise floor pop-up is opened at four sizes, measured right
// after it opens (while it scales in) and after it settles, and after scrolling.
// A pass means every page and pop-up has zero bolt overlaps with text or controls.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { baseOffice } from './fixture-phone.mjs';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? 'true']; }));
const PORT = Number(args.port || 3592);
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const STATE_FILE = path.resolve(args.state || 'files/4-roof-jobs-ai-fix2-results-state.json');
const ONLY = args.only || '';
const VIEW = args.view || 'both';
const POPUPS_ONLY = args.popups === '1';
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-bolts-'));
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: path.join(DIR, 'store.json'), RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 100; i += 1) {
  try { if ((await fetch(TARGET)).ok) break; } catch {}
  await sleep(120);
}

const ROUTES = {
  today: '', 'whats-new': '', money: '', 'owner-dashboard': '', 'data-tools': '', setup: '',
  inbox: '', 'customer-timeline': '', welcome: '', rhino: '', honeybadger: '', solar: '', hvac: '',
  electrical: '', plumbing: '', steam: '', carpentry: '', drywall: '', welding: '', windows: '',
  eavestrough: '', painting: '', insulation: '', concrete: '', 'auction-portal': '', contractors: '',
  partners: '', 'main-partner': '', 'outside-partner': '', reviews: '', olympics: '',
  contractor: 'C-01', roofing: '', map: '', auctions: '', 'bid-rules': '', job: 'JOB-1042',
  'measure-roof': 'JOB-1042', codes: '', cloud: '', privacy: '', scan: '', disputes: '',
  contract: 'JOB-1042', 'contractor-agreement': 'JOB-1042', 'jobs-in-progress': '',
  estimator: '', 'work-orders': '', 'supplier-prices': '', 'saved-work-orders': '',
  'manual-estimate': '', 'customer-tickets': '', 'sales-leaderboard': '',
  'contractor-apply': '', 'contractor-applications': '', interview: '',
  'roofing-documents': '', 'insurance-portal': '', insurance: '', receipts: '',
  'escrow-register': '', escrow: '', 'partner-receipts': '', subscriptions: '',
  quote: '', ballpark: '', support: '', audit: '', team: '', 'admin-edit': '',
  catalogue: '', assets: '', quotes: '', 'quote-view': 'Q-1042', 'partner-money': '',
  'quote-portal': '', accounting: '', reno: '', 'accounting-portal': '', morning: '',
  'health-safety': '', 'purchase-orders': '', 'sales-den': '', 'sales-customers': '',
  'sales-customer': 'CUS-1', messenger: '', 'make-the-sale': '', customer: '',
  'customer-inside': '', 'customer-stats': '', 'customer-help': '',
  'customer-contracts': 'JOB-1042', 'customer-estimates': '', 'customer-progress': 'JOB-1042',
  'customer-documents': 'JOB-1042', 'customer-disputes': '', 'customer-auctions': '',
  'customer-contractor': 'C-01', 'customer-sales': '', 'contractor-customer': 'JOB-1042',
  'job-chat': 'JOB-1042', crew: '', checkin: 'JOB-1042', 'on-site': '', market: '',
  'market-ledger': '', tradesbook: '', advertising: '', 'tiger-store': '',
  signin: '', security: '', status: '', 'tiger-store-track': '',
  insights: '', schedule: '', dispatch: '', roof3d: '', 'roof-finishes': '',
  'email-settings': '', pricing: '', booking: '', calculator: '',
  'xp-leaderboard': '', erasure: '', errors: '', monitor: '', jobber: '', incident: '',
  'driver-apply': '', books: '', 'material-buyback': '', usage: '', roles: '',
  simulation: '', 'access-review': '', payroll: '', 'customer-3d': '',
  'tigers-pawn': '', 'office-store': '', premium: '', 'premium-product': '',
  product: '', 'gift-card': '', 'tool-delivery': '',
};
const ROLE_ROUTES = {
  admin: Object.keys(ROUTES),
  sales: ['today', 'inbox', 'sales-den', 'sales-customers', 'sales-customer', 'sales-leaderboard', 'estimator', 'work-orders', 'job', 'quotes', 'quote-view', 'tiger-store', 'advertising', 'make-the-sale', 'customer-timeline', 'messenger', 'roofing-documents', 'auctions', 'partners', 'main-partner', 'health-safety', 'support', 'pricing', 'booking', 'calculator', 'premium', 'premium-product', 'product', 'tigers-pawn', 'gift-card', 'tool-delivery', 'material-buyback', 'driver-apply'],
  contractor: ['contractor', 'today', 'inbox', 'auction-portal', 'auctions', 'jobs-in-progress', 'work-orders', 'job', 'partner-money', 'partner-receipts', 'advertising', 'tiger-store', 'crew', 'health-safety', 'map', 'bid-rules', 'contract', 'contractor-agreement', 'contractor-customer', 'job-chat', 'support', 'welcome', 'schedule', 'roof3d', 'roof-finishes', 'material-buyback', 'books', 'pricing', 'booking', 'calculator', 'premium', 'premium-product', 'product', 'tigers-pawn', 'gift-card', 'tool-delivery', 'xp-leaderboard', 'driver-apply'],
  worker: ['crew', 'today', 'work-orders', 'jobs-in-progress', 'job', 'checkin', 'on-site', 'job-chat', 'health-safety', 'tradesbook', 'auctions', 'auction-portal', 'map', 'inbox', 'welcome', 'market', 'scan', 'support', 'customer-progress', 'customer-documents', 'customer-contracts', 'customer-estimates', 'customer-disputes', 'customer-sales', 'customer-stats', 'customer-help', 'customer-inside', 'customer-auctions', 'customer-contractor', 'schedule', 'roof3d', 'roof-finishes', 'pricing', 'booking', 'calculator', 'premium', 'premium-product', 'product', 'tigers-pawn', 'gift-card', 'tool-delivery', 'xp-leaderboard', 'driver-apply'],
  customer: ['today', 'inbox', 'welcome', 'job-chat', 'customer', 'customer-contracts', 'customer-estimates', 'customer-inside', 'customer-stats', 'customer-help', 'customer-progress', 'customer-documents', 'customer-disputes', 'customer-auctions', 'customer-contractor', 'customer-sales', 'market', 'quote', 'quote-view', 'contractor-apply', 'health-safety', 'main-partner', 'outside-partner', 'privacy', 'tiger-store', 'customer-3d', 'pricing', 'booking', 'calculator', 'premium', 'premium-product', 'product', 'tigers-pawn', 'gift-card', 'tool-delivery', 'driver-apply'],
  public: ['welcome', 'signin', 'customer', 'quote', 'contractor-apply', 'main-partner', 'outside-partner', 'advertising', 'ballpark', 'roofing', 'rhino', 'honeybadger', 'solar', 'hvac', 'electrical', 'plumbing', 'steam', 'carpentry', 'drywall', 'welding', 'windows', 'eavestrough', 'painting', 'insulation', 'concrete', 'quote-view', 'tiger-store-track', 'security', 'status', 'pricing', 'calculator', 'tigers-pawn', 'premium', 'premium-product', 'product', 'driver-apply', 'booking'],
};

const source = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : baseOffice('admin', 'demo-owner@tigermail.ca');
if (!source.market || !Array.isArray(source.market.listings) || !source.market.listings.length) {
  const seller = (source.roofing?.contractors || []).find((c) => c && c.email) || {};
  source.market = {
    listings: [{
      id: 'MK-AUDIT', title: 'Cordless Drill Kit', price: 1000, floorPrice: 1000,
      category: 'Tools', condition: 'Used', city: 'Calgary', note: 'Good working order.', photo: '',
      sellerEmail: seller.email || 'office@northridge.ca', sellerName: seller.name || 'Seller', sellerRole: 'contractor',
      at: new Date(Date.now() - 300000).toISOString(),
      auctionEndsAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      bids: [], status: 'live',
    }],
  };
}
const seller = (source.roofing?.contractors || []).find((c) => c && c.email) || {};
const crew = (source.staffAccounts || []).find((c) => c && c.role === 'worker') || {};
const sales = (source.roofing?.salesStaff || [])[0] || {};
const customerEmail = String((source.customers || [])[0]?.email || 'dana@example.com');
const roleState = (role) => {
  const s = JSON.parse(JSON.stringify(source));
  s.adminView = null;
  s.role = role === 'public' ? 'customer' : role;
  s.auth = { ...(s.auth || {}), onboarded: true, signedOut: role === 'public', loginDue: false, lastLogin: new Date().toISOString(), email: '' };
  s.profile = { ...(s.profile || {}), email: '', name: '' };
  s.customerSession = '';
  s.staffSession = '';
  s.staffContractorId = null;
  s.version = 15;
  s.cleanSlate = true;
  s.alerts = [];
  if (role === 'admin') {
    s.auth.email = s.ownerEmail || 'demo-owner@tigermail.ca'; s.profile.email = s.auth.email; s.profile.name = s.ownerName || 'Owner';
  } else if (role === 'sales') {
    s.auth.email = sales.email || 'test.sales1@tigerstriped.ca'; s.profile.email = s.auth.email; s.profile.name = sales.name || 'Sales';
    s.staffSession = s.auth.email; s.staffContractorId = sales.id || 'S-01';
  } else if (role === 'contractor') {
    s.auth.email = seller.email || 'office@northridge.ca'; s.profile.email = s.auth.email; s.profile.name = seller.name || 'Contractor';
    s.staffSession = s.auth.email; s.staffContractorId = seller.id || 'C-01';
  } else if (role === 'worker') {
    s.auth.email = crew.email || 'jordan.reeve@northridge.ca'; s.profile.email = s.auth.email; s.profile.name = crew.name || 'Crew';
    s.staffSession = s.auth.email; s.staffContractorId = crew.refId || seller.id || 'C-01';
  } else if (role === 'customer') {
    s.auth.email = customerEmail; s.profile.email = s.auth.email; s.profile.name = (s.customers || [])[0]?.name || 'Customer';
    s.customerSession = s.auth.email;
  } else if (role === 'public') {
    s.auth.email = ''; s.profile.email = ''; s.profile.name = '';
  }
  return s;
};

/* Every visible bolt compared with every visible word and control in the scope. */
const collisionsIn = (page, scope) => page.evaluate((scopeSel) => {
  const roots = [...document.querySelectorAll(scopeSel)];
  if (!roots.length) return [];
  const targets = [];
  const hidden = (el) => {
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      if (n.closest && n.closest('.tb-bolts')) return true;
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return true;
    }
    return false;
  };
  const rectOf = (rc) => ({ left: rc.left, top: rc.top, right: rc.right, bottom: rc.bottom });
  for (const root of roots) {
    if (hidden(root)) continue;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || !/\S/.test(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p || p.closest('.tb-bolts')) return NodeFilter.FILTER_REJECT;
        const tag = p.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'OPTION') return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const range = document.createRange();
    let tn;
    while ((tn = walker.nextNode())) {
      if (hidden(tn.parentElement)) continue;
      range.selectNodeContents(tn);
      for (const rc of range.getClientRects()) {
        if (rc.width > 0.5 && rc.height > 0.5) targets.push({ kind: 'text', rect: rectOf(rc), label: tn.nodeValue.trim().replace(/\s+/g, ' ').slice(0, 52) });
      }
    }
    for (const el of root.querySelectorAll("button,a,input:not([type=hidden]),select,textarea,label,summary,video,[role='button'],[role='link'],[role='tab'],[data-action]")) {
      if (hidden(el)) continue;
      const rc = el.getBoundingClientRect();
      if (rc.width < 1 || rc.height < 1) continue;
      targets.push({ kind: el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : ''), rect: rectOf(rc), label: (el.innerText || el.value || el.id || '').trim().replace(/\s+/g, ' ').slice(0, 52) });
    }
  }
  const seen = new Set();
  const out = [];
  for (const bolt of document.querySelectorAll(`${scopeSel} .tb-bolt`)) {
    if (hidden(bolt)) continue;
    const br = bolt.getBoundingClientRect();
    if (br.width < 1 || br.height < 1) continue;
    const layer = bolt.parentElement;
    const host = layer && layer.parentElement;
    for (const t of targets) {
      const r = t.rect;
      const ox = Math.min(br.right, r.right) - Math.max(br.left, r.left);
      const oy = Math.min(br.bottom, r.bottom) - Math.max(br.top, r.top);
      if (ox > 1 && oy > 1) {
        const key = `${Math.round(br.left)},${Math.round(br.top)}|${t.label}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({
            bolt: [Math.round(br.left), Math.round(br.top)],
            panel: host ? `${host.tagName.toLowerCase()}.${String(host.className || '').split(' ')[0]}` : '',
            on: `${t.kind}: ${t.label}`,
            overlap: [Math.round(ox), Math.round(oy)],
          });
        }
        break;
      }
    }
  }
  return out.slice(0, 10);
}, scope);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
const issues = [];
const pageErrors = [];
let routesChecked = 0;
const runPages = !POPUPS_ONLY && ONLY !== 'popups';
const runPopups = POPUPS_ONLY || !ONLY;
try {
  if (runPages) {
    const roles = ONLY && ONLY !== 'popups' ? [ONLY] : ['public', 'admin', 'sales', 'contractor', 'worker', 'customer'];
    const viewports = VIEW === 'desktop' ? [{ name: 'desktop', width: 1440, height: 900, mobile: false }]
      : VIEW === 'phone' ? [{ name: 'phone', width: 390, height: 844, mobile: true }]
      : [{ name: 'desktop', width: 1440, height: 900, mobile: false }, { name: 'phone', width: 390, height: 844, mobile: true }];
    for (const vp of viewports) {
      const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, isMobile: vp.mobile, hasTouch: vp.mobile });
      page.setDefaultTimeout(10000);
      page.on('pageerror', (e) => { if (pageErrors.length < 20) pageErrors.push(e.message.slice(0, 160)); });
      await page.route('**/api/**', (route) => route.abort());
      await page.addInitScript(() => {
        document.addEventListener('DOMContentLoaded', () => {
          const st = document.createElement('style');
          st.textContent = '#tour-invite,#install-banner,.install-banner,#voice-drive-button,.toasts{display:none!important} *{animation:none!important;transition:none!important}';
          document.head.appendChild(st);
        });
      });
      await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });
      for (const role of roles) {
        const state = roleState(role);
        await page.evaluate(({ key, json, role }) => {
          localStorage.setItem(key, json);
          for (const r of ['admin', 'sales', 'contractor', 'customer', 'worker', 'public']) localStorage.setItem(`ts-tour-seen-${r}`, '1');
        }, { key: KEY, json: JSON.stringify(state), role });
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(280);
        for (const route of ROLE_ROUTES[role] || []) {
          if (!(route in ROUTES)) continue;
          const param = ROUTES[route];
          const hash = param ? `#/${route}/${encodeURIComponent(param)}` : `#/${route}`;
          await page.evaluate((h) => { location.hash = h; window.scrollTo(0, 0); }, hash);
          await page.waitForTimeout(330);
          routesChecked += 1;
          const bad = await collisionsIn(page, '#app');
          if (bad.length) issues.push({ where: `${vp.name} ${role} #/${route}`, bad });
        }
      }
      await page.close();
    }
  }

  if (runPopups) {
    /* Raise floor pop-up: open at four sizes, during the scale-in, settled, and scrolled. */
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.setDefaultTimeout(10000);
    page.on('pageerror', (e) => { if (pageErrors.length < 20) pageErrors.push(e.message.slice(0, 160)); });
    await page.route('**/api/**', (route) => route.abort());
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const st = document.createElement('style');
        st.textContent = '#tour-invite,#install-banner,.install-banner,#voice-drive-button{display:none!important}';
        document.head.appendChild(st);
      });
    });
    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });
    await page.evaluate(async ({ key }) => {
      const st = JSON.parse(localStorage.getItem(key) || '{}');
      const d = new Date();
      const seatMonth = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const now = Date.now();
      const at = new Date(now - 7200000).toISOString();
      const partner = (id, name, company, email, extra = {}) => ({
        id, name, company, email, phone: '403-555-0100', city: 'Calgary',
        crew: 1, crews: ['Crew One'], rating: 4.8, reviews: 0, jobsDone: 0, subscription: 'active', seatPaidMonth: seatMonth,
        last4: '1234', joined: '2026-01-15', safety: 'A', onTime: 98, walletBalance: 50, walletTxns: [], bidFeesPaid: 0, bids: 0,
        superXp: 0, superTokensUsed: 0, superUpgradesUsed: 0, superXpHistory: [], ...extra,
      });
      const row = (id, kind, partnerId, area, action, refId, name, amount, xp) => ({ id, kind, partnerId, crew: '', crewKey: '', area, action, refId, name, amount, xp, at });
      st.customers = [{ id: 'CUST-FL', name: 'Customer Casey', email: 'customer@example.com', phone: '403-555-0101', address: '1 Floor Way', city: 'Calgary', since: '2026-01-15' }];
      st.role = 'contractor';
      st.customerSession = '';
      st.staffSession = 'seller@example.com';
      st.staffContractorId = 'C-SELL';
      st.ownerEmail = 'floor-owner@example.com';
      st.ownerName = 'Floor Owner';
      st.auth = { ...(st.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'seller@example.com' };
      st.profile = { ...(st.profile || {}), email: 'seller@example.com', name: 'Seller Sam' };
      st.staffAccounts = [];
      st.alerts = [];
      st.audit = [];
      st.roofing = {
        ...(st.roofing || {}),
        contractors: [
          partner('C-SELL', 'Seller Sam', 'Seller Roofing', 'seller@example.com', {
            superXp: 2550, superXpHistory: [{ id: 'SXP-SEED-S', at, type: 'buy', tokens: 3, superXp: 2550, amount: 0, paidWith: 'xp', xpSpent: 3000, marginXp: 450, label: 'Bought 3 super tokens with XP', by: 'Seller Sam' }],
          }),
          partner('C-BUY', 'Buyer Bea', 'Buyer Roofing', 'buyer@example.com'),
          partner('C-RIVAL', 'Rival Ray', 'Rival Roofing', 'rival@example.com'),
        ],
        salesStaff: [], workOrders: [], crewLog: [], savedWorkOrders: [], xpSpend: [],
        xpEarn: [row('XPE-SEED-S', 'partner', 'C-SELL', 'market', 'sell', 'MK-SEED', 'Seed sale', 100000, 30000)],
        superWallets: [],
      };
      st.market = {
        listings: [{
          id: 'MK-DRILL', title: 'Cordless Drill Kit', price: 1000, floorPrice: 1000,
          category: 'Tools', condition: 'Used', city: 'Calgary', note: 'Good working order.', photo: '',
          sellerEmail: 'seller@example.com', sellerName: 'Seller Sam', sellerRole: 'contractor',
          at: new Date(now - 300000).toISOString(),
          auctionEndsAt: new Date(now - 300000 + 24 * 3600 * 1000).toISOString(),
          bids: [], status: 'live',
        }],
      };
      localStorage.setItem(key, JSON.stringify(st));
      for (const r of ['admin', 'sales', 'contractor', 'customer', 'worker', 'public']) localStorage.setItem(`ts-tour-seen-${r}`, '1');
      await new Promise((resolve) => {
        const req = indexedDB.deleteDatabase('tsf-demo-store');
        req.onsuccess = req.onerror = req.onblocked = () => resolve(true);
      });
    }, { key: KEY });
    await page.goto(`${TARGET}#/market`, { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .shell', { timeout: 20000 });
    await page.waitForSelector('.mk-card[data-listing-id="MK-DRILL"]', { timeout: 15000 });
    for (const [width, height] of [[1440, 900], [1024, 900], [390, 844], [360, 800]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(350);
      if (await page.locator('#modal-root .modal').count()) {
        await page.locator('#modal-root [data-modal-close]').first().click();
        await page.waitForFunction(() => !document.querySelector('#modal-root .modal'));
      }
      await page.locator('[data-action="market-floor-open"][data-id="MK-DRILL"]').first().click();
      await page.waitForSelector('#modal-root input[name="mk-floor-boost"]', { state: 'attached', timeout: 10000 });
      await page.waitForTimeout(45);
      const early = await collisionsIn(page, '#modal-root');
      if (early.length) issues.push({ where: `raise floor popup ${width}x${height} while opening`, bad: early });
      await page.waitForTimeout(600);
      const settled = await collisionsIn(page, '#modal-root');
      if (settled.length) issues.push({ where: `raise floor popup ${width}x${height} settled`, bad: settled });
      await page.locator('#modal-root .modal').evaluate((el) => { el.scrollTop = el.scrollHeight; });
      await page.waitForTimeout(200);
      const scrolled = await collisionsIn(page, '#modal-root');
      if (scrolled.length) issues.push({ where: `raise floor popup ${width}x${height} scrolled`, bad: scrolled });
      if (await page.locator('#modal-root .modal').count()) await page.locator('#modal-root [data-modal-close]').first().click();
    }
    await page.close();
  }
} finally {
  await browser.close();
}
stop();

if (issues.length) {
  console.log('BOLT OVERLAPS FOUND:');
  for (const issue of issues) console.log(`  ${issue.where}: ${JSON.stringify(issue.bad)}`);
}
if (pageErrors.length) console.log('PAGE ERRORS:', JSON.stringify(pageErrors.slice(0, 6)));
const parts = [];
if (runPages) parts.push(`${routesChecked} page views`);
if (runPopups) parts.push('the Raise floor popup at 4 sizes');
console.log(`bolt audit: checked ${parts.join(' and ')} · overlaps ${issues.length}`);
assert.equal(issues.length, 0, `${issues.length} bolt overlaps found`);
console.log('bolt audit passed: no bolt sits on writing or a control');
process.exit(0);
