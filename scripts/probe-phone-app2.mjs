// Look at the crew portal, auctions, accounting, health and safety, and people
// and access on a phone-sized screen, and report anything that overflows a card.
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || 'http://127.0.0.1:3000/').trim();
const ORIGIN = new URL(TARGET).origin;
const OWNER = String(process.env.TSF_OWNER_EMAIL || 'gutterwatermouse@gmail.com').trim();
const PASSWORD = 'OwnerAccess2026!';
const CODE = String(process.env.OWNER_SETUP_TOKEN || '').trim();
const OUT = 'files';

const customers = [
  { id: 'CUS-1', name: 'Dana Whitfield', email: 'dana@example.com', phone: '780-555-0142', address: '11821 44 Ave NW', city: 'Edmonton', stage: 'quoted', createdAt: '2026-09-14' },
  { id: 'CUS-2', name: 'Marco Silveira', email: 'marco@example.com', phone: '587-555-0198', address: '42 Birch Cres', city: 'St. Albert', stage: 'won', createdAt: '2026-08-02' },
  { id: 'CUS-3', name: 'Priya Raman', email: 'priya@example.com', phone: '780-555-0177', address: '903 156 St SW', city: 'Edmonton', stage: 'new', createdAt: '2026-11-18' },
];
const partner = {
  id: 'C-01', name: 'Grant McAllister', company: 'North Ridge Roofing', email: 'office@northridge.ca',
  phone: '(780) 555-0111', city: 'Edmonton', crew: 8, rating: 4.9, reviews: 212, jobsDone: 340,
  crews: ['Crew A', 'Crew B'], crewTarget: 120, subscription: 'active', joined: '2024-03-02',
};
const bid = (by, rate, at) => ({ id: `B-${by}-${rate}`, contractorId: by, rate, at, feePaid: 95 });
const workOrders = [
  {
    id: 'JOB-1042', address: '11821 44 Ave NW', city: 'Edmonton', trade: 'roofing', status: 'in progress',
    estimate: 18400, bundles: 95, product: 'IKO Cambridge', pitch: 6, createdAt: '2026-10-02',
    customerId: 'CUS-1', customer: 'Dana Whitfield', crewName: 'Crew A',
    auction: { winnerId: 'C-01', awardedAt: '2026-10-04T12:00:00.000Z', closesAt: '2026-12-20T12:00:00.000Z', bids: [bid('C-01', 31.25, '2026-10-03T10:00:00.000Z'), bid('C-02', 33.4, '2026-10-03T11:00:00.000Z')] },
    crewInstalled: { 'Crew A': { '2026-12-02': 18, '2026-12-03': 22, '2026-12-04': 15 } },
  },
  {
    id: 'JOB-1043', address: '42 Birch Cres', city: 'St. Albert', trade: 'siding', status: 'awarded',
    estimate: 9200, bundles: 44, product: 'Mitten vinyl', createdAt: '2026-11-04',
    customerId: 'CUS-2', customer: 'Marco Silveira', crewName: 'Crew B',
    auction: { winnerId: 'C-01', awardedAt: '2026-11-08T12:00:00.000Z', closesAt: '2026-12-22T12:00:00.000Z', bids: [bid('C-01', 22.1, '2026-11-07T09:00:00.000Z')] },
    crewInstalled: { 'Crew B': { '2026-12-01': 12, '2026-12-02': 14 } },
  },
  {
    id: 'JOB-1044', address: '903 156 St SW', city: 'Edmonton', trade: 'roofing', status: 'open',
    estimate: 12750, bundles: 68, product: 'CertainTeed Landmark', pitch: 8, createdAt: '2026-11-19',
    customerId: 'CUS-3', customer: 'Priya Raman',
    auction: { winnerId: '', closesAt: '2026-12-09T12:00:00.000Z', bids: [bid('C-02', 34.5, '2026-11-21T10:00:00.000Z'), bid('C-03', 35.2, '2026-11-22T10:00:00.000Z')] },
  },
];
const invoices = [
  { id: 'INV-1042', woId: 'JOB-1042', amount: 18400, gst: 920, total: 19320, status: 'unpaid', issued: '2026-11-20', due: '2026-12-05', customerId: 'CUS-1' },
  { id: 'INV-1043', woId: 'JOB-1043', amount: 9200, gst: 460, total: 9660, status: 'unpaid', issued: '2026-11-05', due: '2026-11-20', customerId: 'CUS-2' },
  { id: 'INV-1044', woId: 'JOB-1044', amount: 12750, gst: 637.5, total: 13387.5, status: 'paid', issued: '2026-06-12', paidAt: '2026-06-28', customerId: 'CUS-3' },
];
const staffAccounts = [
  { email: 'jordan.reeve@northridge.ca', name: 'Jordan Reeve', role: 'worker', refId: 'C-01', crew: 'Crew A', appointed: '2025-05-02', active: true },
  { email: 'sam.duval@northridge.ca', name: 'Sam Duval', role: 'worker', refId: 'C-01', crew: 'Crew B', appointed: '2025-07-19', active: true },
  { email: 'test.sales1@tigerstriped.ca', name: 'Test Sales 1', role: 'sales', refId: 'S-01', appointed: '2025-02-11', active: true },
  { email: 'test.contractor2@tigerstriped.ca', name: 'Test Contractor 2', role: 'contractor', refId: 'C-02', appointed: '2025-03-08', active: true },
  { email: 'dana.admin@tigerstriped.ca', name: 'Dana Okafor', role: 'admin', appointed: '2024-11-01', active: true },
];
const safetySignoffs = [
  { id: 'SF-1', woId: 'JOB-1042', date: '2026-12-06', name: 'Jordan Reeve', at: '2026-12-06T08:10:00.000Z' },
  { id: 'SF-2', woId: 'JOB-1042', date: '2026-12-05', name: 'Jordan Reeve', at: '2026-12-05T08:05:00.000Z' },
  { id: 'SF-3', woId: 'JOB-1043', date: '2026-12-04', name: 'Sam Duval', at: '2026-12-04T07:50:00.000Z' },
];
const baseOffice = (role, email) => ({
  version: 15, cleanSlate: true, resetEpoch: '2026-11-21-zero-4', role,
  auth: { onboarded: true, signedOut: false, loginDue: false, email },
  profile: { email, name: role === 'worker' ? 'Jordan Reeve' : 'Sunny Okafor' },
  ownerEmail: OWNER, ownerName: 'Sunny Okafor',
  staffSession: role === 'worker' ? email : '',
  staffContractorId: role === 'worker' ? 'C-01' : '',
  customers, invoices, staffAccounts, safetySignoffs: [],
  roofing: {
    workOrders, contractors: [partner], safetySignoffs, watchlist: ['JOB-1044'],
    weatherCity: 'Edmonton',
    weather: { Edmonton: { city: 'Edmonton', temp: 4, feels: 1, condition: 'Partly cloudy', icon: '⛅', wind: 14, gust: 24, rain: 20, workable: true, at: '2026-12-06T08:00:00.000Z', forecast: [{ day: 'Today', icon: '⛅', hi: 5, lo: -3, rain: 20 }] } },
  },
  alerts: [], messages: [],
  payroll: { employees: [], runs: [], employer: { name: 'Tiger Striped Roofing', programAccount: '123456789RP0001', albertaAccount: '1234567', businessNumber: '123456789' } },
});

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.evaluate(async () => {
    localStorage.clear();
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = req.onerror = req.onblocked = () => resolve(true);
    });
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });

  await page.evaluate(async ({ origin, owner, password, code }) => {
    await fetch(`${origin}/api/owner/setup`, {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Sunny Okafor', email: owner, password, code }),
    });
  }, { origin: ORIGIN, owner: OWNER, password: PASSWORD, code: CODE });

  const inspect = async (name) => {
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/p2-${name}.png` });
    const report = await page.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const tables = [...document.querySelectorAll('#app .view .tbl-wrap')].map((w) => {
        const t = w.querySelector('table');
        return `${Math.round(w.clientWidth)}/${t ? Math.round(t.scrollWidth) : 0}`;
      });
      const wide = [];
      document.querySelectorAll('#app .view *').forEach((el) => {
        if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX === 'visible') {
          const t = (el.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 50);
          if (t) wide.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} ${el.clientWidth}/${el.scrollWidth} :: ${t}`);
        }
      });
      const off = [];
      document.querySelectorAll('#app .view .card, #app .view .tabs, #app .view .btn-row, #app .view input, #app .view select, #app .view .list-item').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.right > vw + 1 || r.left < -1) {
          off.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ').slice(0, 2).join('.')} ${Math.round(r.left)}..${Math.round(r.right)}`);
        }
      });
      return { page: document.documentElement.scrollWidth, vw, tables, wide: wide.slice(0, 8), off: off.slice(0, 8), text: (document.querySelector('#app .view')?.innerText || '').replace(/\s+/g, ' ').slice(0, 90) };
    });
    console.log('SCREEN', name, JSON.stringify(report));
  };

  const load = async (data, hash, name, scrolls = [0]) => {
    await page.evaluate(async ({ origin, data }) => {
      const lean = await (await fetch(`${origin}/api/state?lean=1`, { credentials: 'same-origin' })).json();
      await fetch(`${origin}/api/state`, {
        method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ baseRev: lean.rev, data }),
      });
      localStorage.setItem('tsf-viking-demo-v1', JSON.stringify(data));
      localStorage.setItem('ts-tour-seen-admin', '1');
    }, { origin: ORIGIN, data });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app .shell', { timeout: 20_000 });
    await page.addStyleTag({ content: "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap'); body, #app, #app * { font-family: 'Inter', Arial, sans-serif !important; }" });
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForTimeout(1200);
    await inspect(name);
    let i = 2;
    for (const y of scrolls.slice(1)) {
      await page.evaluate((v) => window.scrollTo(0, v), y);
      await inspect(`${name}-${i++}`);
    }
  };

  // Crew portal, as a crew member signed in under the partner. The owner session
  // would flip the role back to admin, so the crew pass runs offline with the
  // same localStorage session the crew test uses.
  const crewOffice = baseOffice('worker', 'jordan.reeve@northridge.ca');
  crewOffice.roofing.workOrders = workOrders.map((w) => ({
    ...w, status: 'awarded',
    auction: { ...w.auction, winnerId: 'C-01', status: 'closed', endsAt: '2026-12-09T12:00:00.000Z' },
  }));
  crewOffice.roofing.safetySignoffs = safetySignoffs;
  crewOffice.staffAccounts = staffAccounts.filter((a) => a.role === 'worker');
  crewOffice.staffSession = 'jordan.reeve@northridge.ca';
  crewOffice.staffContractorId = 'C-01';
  await page.route('**/api/**', (route) => route.abort());
  await page.evaluate(({ data }) => {
    localStorage.setItem('tsf-viking-demo-v1', JSON.stringify(data));
    localStorage.setItem('ts-tour-seen-admin', '1');
  }, { data: crewOffice });
  await page.goto('about:blank');
  await page.goto(`${TARGET}#/crew`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.addStyleTag({ content: "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap'); body, #app, #app * { font-family: 'Inter', Arial, sans-serif !important; }" });
  await page.waitForTimeout(1400);
  await inspect('crew');
  await page.evaluate(() => window.scrollTo(0, 900));
  await inspect('crew-2');
  await page.evaluate(() => window.scrollTo(0, 1900));
  await inspect('crew-3');
  await page.unroute('**/api/**');

  // Auctions, accounting, health and safety, people and access as the owner.
  const admin = baseOffice('admin', OWNER);
  await load(admin, '#/auctions', 'auctions', [0, 1000]);
  await load(admin, '#/accounting', 'accounting', [0, 1000, 2200]);
  for (const tab of ['banking', 'cashflow', 'chart', 'journal', 'budgets', 'overhead', 'pl', 'balance', 'jobs', 'financials', 'close', 'tax', 't5018', 'statements', 'exports', 'loans', 'spend', 'sheets', 'meetings']) {
    await page.evaluate((id) => {
      const btn = document.querySelector(`#app .view [data-action="acct-tab"][data-id="${id}"]`);
      if (btn) btn.click();
    }, tab);
    await page.waitForTimeout(500);
    await page.evaluate(() => window.scrollTo(0, 700));
    await inspect(`acct-${tab}`);
    await page.evaluate(() => window.scrollTo(0, 1600));
    await inspect(`acct-${tab}-b`);
  }
  await load(admin, '#/health-safety', 'health-safety', [0, 1200]);
  await load(admin, '#/team', 'team', [0, 1000]);
} finally {
  await browser.close();
}
