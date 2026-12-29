// High-resolution portal tour: every portal (public site, customer, sales,
// partner, crew and admin) captured at desktop size with the simulated office
// and the completed roofing job in place.
//   source scripts/browser-env.sh; node scripts/gallery-portals.mjs --roles=sales,contractor,worker
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3576;
const TARGET = `http://127.0.0.1:${PORT}/`;
const KEY = 'tsf-viking-demo-v1';
const OUT = path.resolve('files/gallery');
const SHOTS_DIR = path.join(OUT, 'shots');
fs.mkdirSync(SHOTS_DIR, { recursive: true });
const ROLES_ARG = String(process.argv.find((a) => a.startsWith('--roles=')) || '').split('=')[1] || 'admin,sales,contractor,worker,customer,public';
const RUN_ROLES = ROLES_ARG.split(',').map((s) => s.trim()).filter(Boolean);

const data = JSON.parse(fs.readFileSync(path.join(OUT, 'shots.json'), 'utf8'));
const stateBase = JSON.parse(fs.readFileSync(path.join(OUT, '.state.json'), 'utf8'));
const cast = data.cast;
const jobId = data.jobSummary && data.jobSummary.id;
const quoteId = data.quote && data.quote.id;
const estId = data.est && data.est.id;

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-gallery-portals-'));
const server = spawn(process.execPath, ['server/index.mjs'], { env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: path.join(DIR, 'state.json') }, stdio: 'ignore' });
for (let i = 0; i < 80; i += 1) { try { const r = await fetch(TARGET); if (r.ok) break; } catch {} await sleep(150); }

const ROLE_LABEL = { public: 'Public site', admin: 'Admin (office)', sales: 'Sales', contractor: 'Partner', worker: 'Crew', customer: 'Customer' };
const ROUTES = {
  today: '', 'whats-new': '', money: '', 'owner-dashboard': '', 'data-tools': '', setup: '', inbox: '', 'customer-timeline': '', welcome: '',
  codes: '', cloud: '', 'on-site': '', scan: '', escrow: '', 'xp-leaderboard': '', 'access-review': '', 'gift-card': '', erasure: '', errors: '', monitor: '', incident: '', usage: '', roles: '', privacy: '', insights: '',
  rhino: '', honeybadger: '', solar: '', hvac: '', electrical: '', plumbing: '', steam: '', carpentry: '', drywall: '', welding: '',
  windows: '', eavestrough: '', painting: '', insulation: '', concrete: '', 'auction-portal': '', contractors: '', partners: '',
  'main-partner': '', 'outside-partner': '', reviews: '', olympics: '', contractor: cast.partner.id, roofing: '', map: '', auctions: '',
  'bid-rules': '', job: jobId, 'measure-roof': jobId, codes: '', cloud: '', privacy: '', scan: '', disputes: '', contract: jobId,
  'contractor-agreement': jobId, 'jobs-in-progress': '', estimator: '', 'work-orders': '', 'supplier-prices': '', 'saved-work-orders': '',
  'manual-estimate': '', 'customer-tickets': '', 'sales-leaderboard': '', 'contractor-apply': '', 'contractor-applications': '',
  interview: '', 'roofing-documents': '', 'insurance-portal': '', insurance: '', receipts: '', 'escrow-register': '', escrow: '',
  'partner-receipts': '', subscriptions: '', quote: '', ballpark: '', support: '', audit: '', team: '', simulation: '', 'admin-edit': '',
  catalogue: '', assets: '', quotes: '', 'quote-view': quoteId, 'partner-money': '', 'quote-portal': '', accounting: '', reno: '',
  'accounting-portal': '', morning: '', 'health-safety': '', 'purchase-orders': '', 'sales-den': '', 'sales-customers': '',
  'sales-customer': cast.customer.id, messenger: '', 'make-the-sale': '', customer: '', 'customer-inside': '', 'customer-stats': '',
  'customer-help': '', 'customer-contracts': jobId, 'customer-estimates': '', 'customer-progress': jobId, 'customer-documents': jobId,
  'customer-disputes': '', 'customer-auctions': '', 'customer-contractor': cast.partner.id, 'customer-sales': '',
  'contractor-customer': jobId, 'job-chat': jobId, crew: '', checkin: jobId, 'on-site': jobId, market: '', 'market-ledger': '',
  tradesbook: '', advertising: '', 'tiger-store': '', signin: '', security: '', status: '', 'tiger-store-track': ''
};
const ROLE_ROUTES = {
  admin: ['today', 'morning', 'owner-dashboard', 'inbox', 'whats-new', 'codes', 'cloud', 'on-site', 'scan', 'money', 'escrow-register', 'escrow', 'data-tools', 'setup', 'roofing', 'map', 'auctions', 'work-orders', 'estimator', 'quotes', 'quote-portal', 'quote-view', 'saved-work-orders', 'job', 'sales-customers', 'sales-customer', 'sales-den', 'sales-leaderboard', 'xp-leaderboard', 'make-the-sale', 'messenger', 'contractors', 'partners', 'main-partner', 'outside-partner', 'reviews', 'olympics', 'team', 'roles', 'access-review', 'simulation', 'subscriptions', 'payroll', 'reno', 'health-safety', 'disputes', 'receipts', 'purchase-orders', 'supplier-prices', 'partner-money', 'partner-receipts', 'roofing-documents', 'advertising', 'tiger-store', 'market', 'market-ledger', 'catalogue', 'assets', 'insurance-portal', 'insurance', 'customer-timeline', 'customer-tickets', 'accounting-portal', 'admin-edit', 'audit', 'usage', 'support', 'erasure', 'errors', 'monitor', 'incident', 'welcome', 'contractor-apply', 'contractor-applications', 'contractor', 'jobs-in-progress'],
  sales: ['today', 'inbox', 'sales-den', 'sales-customers', 'sales-customer', 'sales-leaderboard', 'estimator', 'work-orders', 'job', 'quotes', 'quote-view', 'tiger-store', 'advertising', 'make-the-sale', 'customer-timeline', 'messenger', 'roofing-documents', 'auctions', 'partners', 'main-partner', 'health-safety', 'support'],
  contractor: ['contractor', 'today', 'inbox', 'auction-portal', 'auctions', 'jobs-in-progress', 'work-orders', 'job', 'partner-money', 'partner-receipts', 'advertising', 'tiger-store', 'crew', 'health-safety', 'map', 'bid-rules', 'contract', 'contractor-agreement', 'contractor-customer', 'job-chat', 'support', 'welcome'],
  worker: ['crew', 'today', 'work-orders', 'jobs-in-progress', 'job', 'checkin', 'on-site', 'job-chat', 'health-safety', 'tradesbook', 'auctions', 'auction-portal', 'map', 'inbox', 'welcome', 'market', 'scan', 'support', 'customer-progress', 'customer-documents', 'customer-contracts', 'customer-estimates', 'customer-disputes', 'customer-sales', 'customer-stats', 'customer-help', 'customer-inside', 'customer-auctions', 'customer-contractor'],
  customer: ['today', 'inbox', 'welcome', 'job-chat', 'customer', 'customer-contracts', 'customer-estimates', 'customer-inside', 'customer-stats', 'customer-help', 'customer-progress', 'customer-documents', 'customer-disputes', 'customer-auctions', 'customer-contractor', 'customer-sales', 'market', 'quote', 'quote-view', 'contractor-apply', 'health-safety', 'main-partner', 'outside-partner', 'privacy', 'tiger-store'],
  public: ['welcome', 'signin', 'customer', 'quote', 'contractor-apply', 'main-partner', 'outside-partner', 'advertising', 'ballpark', 'roofing', 'rhino', 'honeybadger', 'solar', 'hvac', 'electrical', 'plumbing', 'steam', 'carpentry', 'drywall', 'welding', 'windows', 'eavestrough', 'painting', 'insulation', 'concrete', 'quote-view', 'tiger-store-track', 'security', 'status']
};
const ROUTE_DESC = {
  today: 'Administrator home dashboard: what needs you now, waiting items, outstanding money, money received, the sales floor, recent finishes and quick actions.',
  morning: "Owner's morning briefing: the day's priorities, money position, crew and job alerts in one short read.",
  'owner-dashboard': 'Owner dashboard: company health, cash, revenue, job margins, receivables and the numbers an owner checks first.',
  inbox: 'Office inbox: messages, job updates, approvals and alerts that need the office team.',
  'whats-new': 'Release notes: what changed in Tiger Striped and what the new buttons do.',
  codes: 'QR and job codes: create and manage the codes used for job pages, check-ins and customer links.',
  cloud: 'Cloud and edge status: sync, storage and connection controls for the office.',
  'on-site': 'On site now: crews currently checked in, arrival times and live job locations.',
  scan: 'Scan a job or customer code with the camera to jump straight to the right record.',
  money: 'Money centre: invoices, payments, escrow, receivables and payables in one office view.',
  'escrow-register': 'Escrow portal: customer money held for each job, material releases, completion payments, refunds and balances.',
  escrow: 'Escrow portal home: the office view of customer funds held in trust.',
  'data-tools': 'Import and bulk edit: bring in customer, supplier or price lists and make bulk changes safely.',
  setup: 'Company setup: company details, rates, tax, crews and the settings the app runs on.',
  roofing: 'Roofing portal home: the roofing job board, tools and links to every roofing workflow.',
  map: 'Job map: roofing and trade jobs plotted by address and city, with open work and crews on site.',
  auctions: 'Auction feed: jobs open for partner bids, closing times and current bid counts.',
  'work-orders': 'Estimator and work orders: price jobs, save drafts and turn work orders into live jobs.',
  estimator: 'Estimator workbench: price a job from measurements, the rate book and material takeoff.',
  quotes: 'Quote inbox: new customer quote requests waiting for an estimator to price.',
  'quote-portal': 'Quote portal: every sent quote with open work order, view PDF, save PDF and email PDF buttons.',
  'quote-view': 'Customer quote view: the quote exactly as the customer sees it, ready to accept and sign.',
  'saved-work-orders': 'Saved work orders: draft and paused work orders waiting to be finished or sent.',
  job: `The roofing job ${jobId} page: scope, quote, contract, auction, escrow, materials, safety, crew check-in, completion, acceptances, payment and every filed document.`,
  'sales-customers': 'Customer book: every homeowner, lead stage, contact and job history.',
  'sales-customer': 'Single customer file: contact details, addresses, quotes, jobs, invoices and notes.',
  'sales-den': 'Sales associates den: team activity, calls, leads and commissions.',
  'sales-leaderboard': 'Sales leaderboard: associates ranked by sold work, calls and activity.',
  'xp-leaderboard': 'XP leaderboard: crew and partner rewards ranked by points earned.',
  'make-the-sale': 'Make the sale: the step-by-step sales playbook and customer scripts.',
  messenger: 'Messenger: office threads with customers, partners and crew, linked to jobs.',
  contractors: 'Partner cards: partner contractors, ratings, cities, trades and their crews.',
  partners: 'Partners portal: partner applications, agreements, documents and the partner network.',
  'main-partner': 'Main partner advertising and partner placements for Tiger Striped.',
  'outside-partner': 'Outside partner referrals and partner tracking.',
  reviews: 'Customer reviews: ratings and comments from finished jobs.',
  olympics: 'Roofer Olympics: crew contests, points and the rewards leaderboard.',
  team: 'People & access: every login, role, crew account and saved work record.',
  roles: 'Roles & screens: which screens each role can open and what is locked.',
  'access-review': 'Access review: audit of who can open each area and any access changes.',
  simulation: 'Simulation: owner controls to build and delete the temporary test office in one step.',
  subscriptions: 'Subscription revenue: monthly and annual recurring revenue from sales seats, partner seats and extra crew seats.',
  payroll: 'Payroll: employees, pay runs, source deductions and payroll records.',
  reno: 'Reno and maintenance: non-roofing repair jobs and maintenance requests.',
  'health-safety': 'Health and safety: fall protection plans, daily safety papers, crew sign-offs and the safety library.',
  disputes: 'Customer disputes: complaints, notes, evidence and the resolution record.',
  receipts: 'Receipt maker and register: customer, supplier and contractor receipts stored with their ledger entry.',
  'purchase-orders': 'Purchase orders: material orders generated from the job takeoff and matched to supplier invoices and payments.',
  'supplier-prices': 'Supplier prices: material price lists used by the estimator and purchase orders.',
  'partner-money': 'Partner money: partner wallets, bid fees, earnings, payouts and holdback.',
  'partner-receipts': 'Partner receipts: contractor payment and material receipts filed by partners.',
  'roofing-documents': 'Documents & invoices: every signed contract, agreement, invoice, receipt, purchase order and award receipt as a stored PDF.',
  advertising: 'Advertising: partner and office ad campaigns, approvals and billing.',
  'tiger-store': 'Tiger Striped Store: XP and dollar rewards for crew and partners.',
  market: 'Tiger Market: the marketplace for tools, equipment and trade rewards.',
  'market-ledger': 'Market ledger: market orders, payouts and balances.',
  catalogue: 'Vehicle catalogue: company vehicles, equipment and assigned assets.',
  assets: 'Assets: company tools, vehicles, equipment and their values.',
  'insurance-portal': 'Insurance jobs: insurance-backed roofing claims, scopes and approvals.',
  insurance: 'Insurance job intake and carrier information.',
  'customer-timeline': 'Customer timeline: every call, quote, job, payment and document for a customer in date order.',
  'customer-tickets': 'Customer tickets: support requests and follow-ups from homeowners.',
  'accounting-portal': 'Accounting portal dashboard: money in, money out, taxes, job margins, receipts and bookkeeping alerts.',
  'admin-edit': 'Admin edit: owner-only tools for correcting records with an audit trail.',
  audit: 'Audit trail: the dated record of every important action and change.',
  usage: 'Usage: storage, jobs, logins and feature use for the owner.',
  support: 'Support: help screens, questions and the support inbox.',
  erasure: 'Deletion & erasure: privacy deletion requests and the record of data removed.',
  errors: 'Errors: app error reports with the page, role and message for the office to fix.',
  monitor: 'Monitor: service health, uptime and background checks.',
  incident: 'Incident plan: the steps and contacts for outages, data issues and emergencies.',
  welcome: 'Administrator welcome: shortcuts to the main office actions and screens.',
  'contractor-apply': 'Public partner application form for new contractors and crews.',
  'contractor-applications': 'Partner applications: new contractor applications waiting for review and interview.',
  contractor: 'Partner card for the winning contractor, with company details, rating and crews.',
  'jobs-in-progress': 'Jobs in progress: active jobs, crew check-ins and completion progress.',
  'auction-portal': 'Partner auction portal with open jobs ready for bids.',
  'partner-money': 'Partner money: wallets, earnings, payouts and holdback.',
  'partner-receipts': 'Partner receipts: contractor payment receipts.',
  'sales-den': 'Sales associates den with leaderboard and team tools.',
  payroll: 'Payroll page with employees, runs and source deductions.',
  crew: 'Crew home with the crew’s own jobs, hours and check-ins.',
  checkin: 'Crew QR check-in screen for the job.',
  'on-site': 'On-site crew screen.',
  'tiger-store': 'Tiger Striped Store with XP and dollar rewards.',
  advertising: 'Advertising portal for partner campaigns.',
  tradesbook: 'TradeSbook crew community and questions.',
  messenger: 'Messenger threads for the office, partners and customers.',
  market: 'Tiger Market.',
  support: 'Support and help screens.',
  welcome: 'Welcome screen for the portal with shortcuts and actions.',
  quote: 'Public quote request form.',
  signin: 'Sign-in page: one sign-in, four doors — Customer, Sales associate, Partner and Administrator.',
  privacy: 'Privacy and account controls.',
  'roofing-documents': 'Documents and invoices with every stored PDF.'
};

function pretty(route) {
  return route.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
function roleStateFor(role) {
  const s = JSON.parse(JSON.stringify(stateBase));
  s.alerts = [];
  s.adminView = null;
  s.roleName = '';
  s.alerts = [];
  s.auth = { ...(s.auth || {}), onboarded: true, signedOut: false, loginDue: false, mustChange: false, email: '' };
  s.profile = { ...(s.profile || {}), email: '', name: '' };
  s.customerSession = '';
  s.staffSession = '';
  s.staffContractorId = null;
  if (role === 'admin') {
    s.role = 'admin'; s.auth.email = cast.owner; s.profile.email = cast.owner; s.profile.name = 'Sunny Okafor';
  } else if (role === 'sales') {
    s.role = 'sales'; s.auth.email = cast.sales.email; s.profile = { ...s.profile, email: cast.sales.email, name: cast.sales.name }; s.staffSession = cast.sales.email; s.staffContractorId = cast.sales.id;
  } else if (role === 'contractor') {
    s.role = 'contractor'; s.auth.email = cast.partner.email; s.profile = { ...s.profile, email: cast.partner.email, name: cast.partner.name, company: cast.partner.company }; s.staffSession = cast.partner.email; s.staffContractorId = cast.partner.id;
  } else if (role === 'worker') {
    s.role = 'worker'; s.auth.email = cast.worker.email; s.profile = { ...s.profile, email: cast.worker.email, name: cast.worker.name, company: cast.worker.company }; s.staffSession = cast.worker.email; s.staffContractorId = cast.partner.id;
  } else if (role === 'customer') {
    s.role = 'customer'; s.auth.email = cast.customer.email; s.profile = { ...s.profile, email: cast.customer.email, name: cast.customer.name }; s.customerSession = cast.customer.email;
  } else if (role === 'public') {
    s.role = 'customer'; s.auth.signedOut = true; s.auth.email = ''; s.profile = { ...s.profile, email: '', name: '' }; s.customerSession = '';
  }
  return s;
}

const browser = await firefox.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.route('**/api/**', (r) => {
  const u = new URL(r.request().url());
  if (u.pathname === '/api/email') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"id":"msg_gallery"}' });
  return r.abort();
});
await context.addInitScript(() => {
  document.addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = '#tour-invite,#install-banner,#voice-drive-button,#toasts,.toasts,#celebration-cut,.qa-session{display:none!important} *{animation:none!important;transition:none!important}';
    document.head.appendChild(st);
  });
});
await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });

let maxIndex = Math.max(0, ...(data.shots || []).map((s) => Number(s.index) || 0));
let added = 0;
try {
  for (const role of RUN_ROLES) {
    const section = `Portals — ${ROLE_LABEL[role] || role}`;
    data.shots = (data.shots || []).filter((s) => s.section !== section);
    const state = roleStateFor(role);
    await page.evaluate(async ({ k, state }) => {
      localStorage.setItem(k, JSON.stringify(state));
      for (const r of ['admin', 'sales', 'contractor', 'customer', 'worker']) localStorage.setItem(`ts-tour-seen-${r}`, '1');
      localStorage.removeItem('tsf-install-dismissed-at');
      await new Promise((resolve) => { const req = indexedDB.deleteDatabase('tsf-demo-store'); req.onsuccess = resolve; req.onerror = resolve; req.onblocked = resolve; });
    }, { k: KEY, state });
    await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20000 });
    await page.waitForTimeout(700);
    const routes = ROLE_ROUTES[role] || [];
    for (const route of routes) {
      if (!(route in ROUTES)) continue;
      const param = ROUTES[route];
      if (param === undefined || param === null) continue;
      const hash = param ? `#/${route}/${encodeURIComponent(param)}` : `#/${route}`;
      await page.evaluate((h) => { location.hash = h; }, hash);
      await page.waitForTimeout(700);
      await page.evaluate(() => {
        document.getElementById('celebration-cut')?.remove(); document.body.classList.remove('cut-open');
        document.querySelectorAll('#toasts .toast').forEach((t) => t.remove());
        document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
      }).catch(() => {});
      const info = await page.evaluate(() => ({ text: (document.querySelector('#view') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 400), hash: location.hash })).catch(() => ({ text: '', hash: '' }));
      const restricted = /does not open this screen|This area is for the office team|This screen is the administrator|The books are closed to this role|My crew is the crew's own screen|That screen hit an error|Not your screen/i.test(info.text);
      if (restricted) { console.log('SKIP restricted', role, route); continue; }
      maxIndex += 1;
      const file = `p${String(maxIndex).padStart(3, '0')}-${role}-${route}.jpg`;
      try {
        await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
        await page.screenshot({ path: path.join(SHOTS_DIR, file), type: 'jpeg', quality: 74, fullPage: false, animations: 'disabled' });
      } catch (err) {
        await page.screenshot({ path: path.join(SHOTS_DIR, file), type: 'jpeg', quality: 74, fullPage: false });
      }
      data.shots.push({
        index: maxIndex,
        section,
        title: `${ROLE_LABEL[role] || role} portal — ${pretty(route)}`,
        desc: ROUTE_DESC[route] || `The ${pretty(route)} screen in the ${ROLE_LABEL[role] || role} portal, signed in with the simulated accounts and the completed roofing job on file.`,
        role: ROLE_LABEL[role] || role,
        route: `#/${route}${param ? '/' + param : ''}`,
        file,
        fullPage: false,
        kind: 'portal'
      });
      added += 1;
      console.log('PORTAL', role, route);
    }
    console.log('ROLE_DONE', role, added);
  }
  data.sections = data.sections || [];
  for (const role of RUN_ROLES) {
    const sec = `Portals — ${ROLE_LABEL[role] || role}`;
    if (!data.sections.includes(sec)) data.sections.push(sec);
  }
  fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify(data, null, 1));
  console.log('PORTALS_OK', added, 'shots', 'errors', JSON.stringify(errors.slice(0, 5)));
} catch (err) {
  console.error('PORTALS_FAILED', err.message);
  try { fs.writeFileSync(path.join(OUT, 'shots.json'), JSON.stringify(data, null, 1)); } catch {}
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
