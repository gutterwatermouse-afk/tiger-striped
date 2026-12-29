// Scan every route at desktop and phone sizes for overflow, clipped/hidden
// text or numbers, and overlapping text. Offline with a seeded office.
//   source scripts/browser-env.sh; node scripts/scan-layout.mjs [--state=files/pilot-results-state.json] [--only=admin] [--view=both]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? 'true']; }));
const PORT = Number(args.port || 3582);
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const STATE_FILE = path.resolve(args.state || 'files/pilot-results-state.json');
const ONLY = args.only || '';
const VIEW = args.view || 'both';
const OUT = path.resolve(args.out || 'files/layout-scan.json');
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-scan-'));
const DATA = path.join(DIR, 'state.json');
const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA }, stdio: 'ignore' });
for (let i = 0; i < 100; i += 1) { try { const r = await fetch(TARGET); if (r.ok) break; } catch {} await sleep(120); }

const source = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
const jobId = String((source.roofing?.workOrders || [])[0]?.id || 'JOB-1042');
const custId = String((source.customers || [])[0]?.id || 'CUS-1');
const partner = (source.roofing?.contractors || []).find((c) => c && c.email) || (source.roofing?.contractors || [])[0] || {};
const crew = (source.staffAccounts || []).find((c) => c && c.role === 'worker') || {};
const sales = (source.roofing?.salesStaff || [])[0] || {};
const customerEmail = String((source.customers || [])[0]?.email || 'dana@example.com');
const quoteId = String((source.roofing?.estimates || [])[0]?.quoteId || 'Q-1042');
const storeItem = String((source.tigerStore?.items || []).find((i) => i && i.active !== false)?.id || 'ts-shirt');

const ROUTES = {
  today: '', 'whats-new': '', money: '', 'owner-dashboard': '', 'data-tools': '', setup: '',
  inbox: '', 'customer-timeline': '', welcome: '', rhino: '', honeybadger: '', solar: '', hvac: '',
  electrical: '', plumbing: '', steam: '', carpentry: '', drywall: '', welding: '', windows: '',
  eavestrough: '', painting: '', insulation: '', concrete: '', 'auction-portal': '', contractors: '',
  partners: '', 'main-partner': '', 'outside-partner': '', reviews: '', olympics: '',
  contractor: partner.id || 'C-01', roofing: '', map: '', auctions: '', 'bid-rules': '', job: jobId,
  'measure-roof': jobId, codes: '', cloud: '', privacy: '', scan: '', disputes: '',
  contract: jobId, 'contractor-agreement': jobId, 'jobs-in-progress': '',
  estimator: '', 'work-orders': '', 'supplier-prices': '', 'saved-work-orders': '',
  'manual-estimate': '', 'customer-tickets': '', 'sales-leaderboard': '',
  'contractor-apply': '', 'contractor-applications': '', interview: '',
  'roofing-documents': '', 'insurance-portal': '', insurance: '', receipts: '',
  'escrow-register': '', escrow: '', 'partner-receipts': '', subscriptions: '',
  quote: '', ballpark: '', support: '', audit: '', team: '', 'admin-edit': '',
  catalogue: '', assets: '', quotes: '', 'quote-view': quoteId, 'partner-money': '',
  'quote-portal': '', accounting: '', reno: '', 'accounting-portal': '', morning: '',
  'health-safety': '', 'purchase-orders': '', 'sales-den': '', 'sales-customers': '',
  'sales-customer': custId, messenger: '', 'make-the-sale': '', customer: '',
  'customer-inside': '', 'customer-stats': '', 'customer-help': '',
  'customer-contracts': jobId, 'customer-estimates': '', 'customer-progress': jobId,
  'customer-documents': jobId, 'customer-disputes': '', 'customer-auctions': '',
  'customer-contractor': partner.id || 'C-01', 'customer-sales': '', 'contractor-customer': jobId,
  'job-chat': jobId, crew: '', checkin: jobId, 'on-site': '', market: '',
  'market-ledger': '', tradesbook: '', advertising: '', 'tiger-store': '',
  signin: '', security: '', status: '', 'tiger-store-track': '',
  insights: '', schedule: '', dispatch: '', roof3d: '', 'roof-finishes': '',
  'email-settings': '', pricing: '', booking: '', calculator: '',
  'xp-leaderboard': '', erasure: '', errors: '', monitor: '', jobber: '', incident: '',
  'driver-apply': '', books: '', 'material-buyback': '', usage: '', roles: '',
  simulation: '', 'access-review': '', payroll: '', 'customer-3d': '',
  'tigers-pawn': '', 'office-store': '', premium: '', 'premium-product': storeItem,
  product: storeItem, 'gift-card': '', 'tool-delivery': '',
};
const ROLE_ROUTES = {
  admin: Object.keys(ROUTES),
  sales: ['today', 'inbox', 'sales-den', 'sales-customers', 'sales-customer', 'sales-leaderboard', 'estimator', 'work-orders', 'job', 'quotes', 'quote-view', 'tiger-store', 'advertising', 'make-the-sale', 'customer-timeline', 'messenger', 'roofing-documents', 'auctions', 'partners', 'main-partner', 'health-safety', 'support', 'pricing', 'booking', 'calculator', 'premium', 'premium-product', 'product', 'tigers-pawn', 'gift-card', 'tool-delivery', 'material-buyback', 'driver-apply'],
  contractor: ['contractor', 'today', 'inbox', 'auction-portal', 'auctions', 'jobs-in-progress', 'work-orders', 'job', 'partner-money', 'partner-receipts', 'advertising', 'tiger-store', 'crew', 'health-safety', 'map', 'bid-rules', 'contract', 'contractor-agreement', 'contractor-customer', 'job-chat', 'support', 'welcome', 'schedule', 'roof3d', 'roof-finishes', 'material-buyback', 'books', 'pricing', 'booking', 'calculator', 'premium', 'premium-product', 'product', 'tigers-pawn', 'gift-card', 'tool-delivery', 'xp-leaderboard', 'driver-apply'],
  worker: ['crew', 'today', 'work-orders', 'jobs-in-progress', 'job', 'checkin', 'on-site', 'job-chat', 'health-safety', 'tradesbook', 'auctions', 'auction-portal', 'map', 'inbox', 'welcome', 'market', 'scan', 'support', 'customer-progress', 'customer-documents', 'customer-contracts', 'customer-estimates', 'customer-disputes', 'customer-sales', 'customer-stats', 'customer-help', 'customer-inside', 'customer-auctions', 'customer-contractor', 'schedule', 'roof3d', 'roof-finishes', 'pricing', 'booking', 'calculator', 'premium', 'premium-product', 'product', 'tigers-pawn', 'gift-card', 'tool-delivery', 'xp-leaderboard', 'driver-apply'],
  customer: ['today', 'inbox', 'welcome', 'job-chat', 'customer', 'customer-contracts', 'customer-estimates', 'customer-inside', 'customer-stats', 'customer-help', 'customer-progress', 'customer-documents', 'customer-disputes', 'customer-auctions', 'customer-contractor', 'customer-sales', 'market', 'quote', 'quote-view', 'contractor-apply', 'health-safety', 'main-partner', 'outside-partner', 'privacy', 'tiger-store', 'customer-3d', 'pricing', 'booking', 'calculator', 'premium', 'premium-product', 'product', 'tigers-pawn', 'gift-card', 'tool-delivery', 'driver-apply'],
  public: ['welcome', 'signin', 'customer', 'quote', 'contractor-apply', 'main-partner', 'outside-partner', 'advertising', 'ballpark', 'roofing', 'rhino', 'honeybadger', 'solar', 'hvac', 'electrical', 'plumbing', 'steam', 'carpentry', 'drywall', 'welding', 'windows', 'eavestrough', 'painting', 'insulation', 'concrete', 'quote-view', 'tiger-store-track', 'security', 'status', 'pricing', 'calculator', 'tigers-pawn', 'premium', 'premium-product', 'product', 'driver-apply', 'booking'],
};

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
    s.auth.email = s.ownerEmail || 'demo-owner@tigermail.ca'; s.profile.email = s.auth.email; s.profile.name = s.ownerName || 'Sunny Okafor';
  } else if (role === 'sales') {
    s.auth.email = sales.email || 'test.sales1@tigerstriped.ca'; s.profile.email = s.auth.email; s.profile.name = sales.name || 'Test Sales 1';
    s.staffSession = s.auth.email; s.staffContractorId = sales.id || 'S-01';
  } else if (role === 'contractor') {
    s.auth.email = partner.email || 'office@northridge.ca'; s.profile.email = s.auth.email; s.profile.name = partner.name || 'Grant McAllister';
    s.staffSession = s.auth.email; s.staffContractorId = partner.id || 'C-01';
  } else if (role === 'worker') {
    s.auth.email = crew.email || 'jordan.reeve@northridge.ca'; s.profile.email = s.auth.email; s.profile.name = crew.name || 'Jordan Reeve';
    s.staffSession = s.auth.email; s.staffContractorId = partner.id || 'C-01';
  } else if (role === 'customer') {
    s.auth.email = customerEmail; s.profile.email = s.auth.email; s.profile.name = (s.customers || [])[0]?.name || 'Customer';
    s.customerSession = s.auth.email;
  } else if (role === 'public') {
    s.auth.email = ''; s.profile.email = ''; s.profile.name = '';
  }
  return s;
};

const browser = await firefox.launch({ headless: true });
const roles = ONLY ? [ONLY] : ['public', 'admin', 'sales', 'contractor', 'worker', 'customer'];
const viewports = VIEW === 'desktop' ? [{ name: 'desktop', width: 1440, height: 900, mobile: false }] : VIEW === 'phone' ? [{ name: 'phone', width: 390, height: 844, mobile: true }] : [{ name: 'desktop', width: 1440, height: 900, mobile: false }, { name: 'phone', width: 390, height: 844, mobile: true }];
const results = { scannedAt: new Date().toISOString(), stateFile: STATE_FILE, routes: 0, issues: [], errors: [] };

try {
  for (const vp of viewports) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, isMobile: vp.mobile, hasTouch: vp.mobile });
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => { if (results.errors.length < 30) results.errors.push({ vp: vp.name, error: e.message.slice(0, 180) }); });
    await page.route('**/api/**', (r) => r.abort());
    await page.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const st = document.createElement('style');
        st.textContent = '#tour-invite,#install-banner,#voice-drive-button,.toasts{display:none!important} *{animation:none!important;transition:none!important}';
        document.head.appendChild(st);
      });
    });
    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });
    for (const role of roles) {
      const state = roleState(role);
      const json = JSON.stringify(state);
      await page.evaluate(({ k, json }) => {
        localStorage.setItem(k, json);
        for (const r of ['admin', 'sales', 'contractor', 'customer', 'worker', 'public']) localStorage.setItem(`ts-tour-seen-${r}`, '1');
      }, { k: KEY, json });
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(350);
      for (const route of ROLE_ROUTES[role] || []) {
        if (!(route in ROUTES)) continue;
        const param = ROUTES[route];
        const hash = param ? `#/${route}/${encodeURIComponent(param)}` : `#/${route}`;
        await page.evaluate((h) => { location.hash = h; window.scrollTo(0, 0); }, hash);
        await page.waitForTimeout(330);
        await page.evaluate(async () => {
          document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
          await Promise.all([...document.images].map((img) => img.complete ? 0 : new Promise((res) => { img.onload = img.onerror = res; setTimeout(res, 500); })));
        }).catch(() => {});
        const measure = async () => page.evaluate(() => {
          const vw = window.innerWidth;
          const name = (el) => `${el.tagName.toLowerCase()}.${String(el.className || '').split(' ').filter(Boolean).slice(0, 2).join('.')}`;
          const txt = (el) => (el.innerText || el.value || '').replace(/\s+/g, ' ').trim();
          const vis = (el, cs, r) => cs && cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05 && r.width >= 4 && r.height >= 4 && r.bottom > 0 && r.top < window.innerHeight - 2;
          const inFixed = (el) => {
            for (let n = el; n && n !== document.body; n = n.parentElement) {
              const ns = getComputedStyle(n);
              if (ns.position === 'fixed' || ns.position === 'sticky') return true;
              const cn = String(n.className || '');
              if (/(^|\s)(side|sidebar|side-nav|side-drawer|nav-drawer|drawer|bottom-nav|tabbar|toasts|voice-drive|qa-session)(\s|$)/.test(cn)) return true;
            }
            return false;
          };
          const inRail = (el) => {
            for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
              const ns = getComputedStyle(n);
              if (/auto|scroll/.test(ns.overflowX) && n.scrollWidth - n.clientWidth > 2) return true;
            }
            return false;
          };
          const docOverflow = document.documentElement.scrollWidth - vw;
          const bodyOverflow = document.body.scrollWidth - vw;
          const offscreen = [];
          const clipped = [];
          const leaves = [];
          for (const el of document.querySelectorAll('#app *')) {
            const cs = getComputedStyle(el);
            if (inFixed(el)) continue;
            const r = el.getBoundingClientRect();
            if (!vis(el, cs, r)) continue;
            const t = txt(el);
            if (t.length > 1 && !inRail(el) && (r.right > vw + 1.5 || r.left < -1.5) && !/^(svg|path|circle|rect|line|polyline|polygon|g|defs|use)$/i.test(el.tagName)) {
              const host = el.closest('.card, .page-head, .hero, .portal-switch, .c-mini, .deck-card, .modal, .stat, .receipt, .list-item, table, .next-step');
              const hb = host ? host.getBoundingClientRect() : null;
              offscreen.push(`${name(el)} ${Math.round(r.left)}..${Math.round(r.right)} vw${vw}${hb ? ` host${Math.round(hb.left)}..${Math.round(hb.right)}` : ''} "${t.slice(0, 40)}"`);
            }
            const textLeaf = ![...el.children].some((c) => (c.innerText || '').trim().length > 0 && getComputedStyle(c).display !== 'none');
            if (textLeaf && t.length > 1 && /hidden|clip/.test(cs.overflowX + ' ' + cs.overflow)) {
              const cutX = el.scrollWidth > el.clientWidth + 2;
              if (cutX) clipped.push(`${name(el)} c${Math.round(r.width)} s${el.scrollWidth} "${t.slice(0, 50)}"`);
            }
            if (textLeaf && t.length > 1 && cs.visibility !== 'hidden' && r.width < vw * 0.92 && el.tagName !== 'OPTION') {
              leaves.push({ el, r, t, tag: cs.position });
            }
          }
          // overlaps between visible text leaves that are not in the same inline run
          const overlaps = [];
          const byBand = leaves.slice().sort((a, b) => a.r.top - b.r.top);
          for (let i = 0; i < byBand.length && overlaps.length < 12; i += 1) {
            const a = byBand[i];
            for (let j = i + 1; j < byBand.length && j < i + 18; j += 1) {
              const b = byBand[j];
              if (b.r.top > a.r.bottom - 1) break;
              if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
              const ix = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
              const iy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
              if (ix <= 2 || iy <= 2) continue;
              const area = ix * iy;
              const minArea = Math.min(a.r.width * a.r.height, b.r.width * b.r.height);
              if (area < minArea * 0.35) continue;
              if (a.t === b.t && area > minArea * 0.9 && a.tag === 'absolute' && b.tag === 'absolute') continue;
              overlaps.push(`${name(a.el)} "${a.t.slice(0, 26)}" x ${name(b.el)} "${b.t.slice(0, 26)}" @${Math.round(a.r.left)},${Math.round(a.r.top)}`);
              if (overlaps.length >= 12) break;
            }
          }
          return { title: document.title, hash: location.hash, gated: /restricted|office only|office team|sign in|switch role/i.test((document.querySelector('#app .view')?.innerText || document.querySelector('#app')?.innerText || '').slice(0, 400)), docOverflow, bodyOverflow, offscreen: [...new Set(offscreen)].slice(0, 6), clipped: [...new Set(clipped)].slice(0, 6), overlaps: [...new Set(overlaps)].slice(0, 6) };
        });
        try {
          const top = await measure();
          await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
          await page.waitForTimeout(140);
          const bottom = await measure();
          await page.evaluate(() => window.scrollTo(0, 0));
          const merged = {
            role, route, vp: vp.name,
            gated: top.gated,
            docOverflow: Math.max(top.docOverflow, bottom.docOverflow),
            bodyOverflow: Math.max(top.bodyOverflow, bottom.bodyOverflow),
            offscreen: [...new Set([...top.offscreen, ...bottom.offscreen])].slice(0, 5),
            clipped: [...new Set([...top.clipped, ...bottom.clipped])].slice(0, 5),
            overlaps: [...new Set([...top.overlaps, ...bottom.overlaps])].slice(0, 5),
          };
          results.routes += 1;
          if (merged.docOverflow > 1 || merged.bodyOverflow > 1 || merged.offscreen.length || merged.clipped.length || merged.overlaps.length) {
            results.issues.push(merged);
          }
          if (results.routes % 50 === 0) console.log('scanned', results.routes, 'issues', results.issues.length);
        } catch (err) {
          results.errors.push({ vp: vp.name, role, route, error: String(err.message || err).slice(0, 160) });
        }
      }
    }
    await page.close();
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
  const counts = {};
  for (const i of results.issues) {
    const key = `${i.vp}`;
    counts[key] = (counts[key] || 0) + 1;
  }
  console.log('LAYOUT_SCAN_DONE routes', results.routes, 'issues', results.issues.length, JSON.stringify(counts), 'errors', results.errors.length);
} finally {
  await browser.close().catch(() => {});
  server.kill();
}
