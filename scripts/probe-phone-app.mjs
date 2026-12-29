// Look at the customer file, work orders, invoices and the owner's morning on a
// phone-sized screen, and report anything that overflows a card or the screen.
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
  { id: 'CUS-4', name: 'Tobias Fenrich', email: 'tobias@example.com', phone: '780-555-0110', address: '17 Aspen Way', city: 'Sherwood Park', stage: 'install', createdAt: '2026-06-21' },
  { id: 'CUS-5', name: 'Amara Okafor', email: 'amara@example.com', phone: '587-555-0133', address: '2204 118 Ave', city: 'Edmonton', stage: 'paid', createdAt: '2026-04-09' },
];
const workOrders = [
  { id: 'JOB-1042', address: '11821 44 Ave NW', city: 'Edmonton', trade: 'roofing', status: 'in progress', estimate: 18400, createdAt: '2026-10-02', customerId: 'CUS-1', customer: 'Dana Whitfield', auction: { bids: [] } },
  { id: 'JOB-1043', address: '42 Birch Cres', city: 'St. Albert', trade: 'siding', status: 'draft', estimate: 9200, createdAt: '2026-11-04', customerId: 'CUS-2', customer: 'Marco Silveira', auction: { bids: [] } },
  { id: 'JOB-1044', address: '903 156 St SW', city: 'Edmonton', trade: 'windows', status: 'quoted', estimate: 12750, createdAt: '2026-11-19', customerId: 'CUS-3', customer: 'Priya Raman', auction: { bids: [] } },
  { id: 'JOB-1045', address: '17 Aspen Way', city: 'Sherwood Park', trade: 'roofing', status: 'complete', estimate: 21600, createdAt: '2026-07-11', customerId: 'CUS-4', customer: 'Tobias Fenrich', auction: { bids: [] } },
];
const invoices = [
  { id: 'INV-1042', woId: 'JOB-1042', amount: 18400, gst: 920, total: 19320, status: 'unpaid', issued: '2026-11-20', due: '2026-12-05', customerId: 'CUS-1' },
  { id: 'INV-1043', woId: 'JOB-1043', amount: 9200, gst: 460, total: 9660, status: 'unpaid', issued: '2026-11-05', due: '2026-11-20', customerId: 'CUS-2' },
  { id: 'INV-1045', woId: 'JOB-1045', amount: 21600, gst: 1080, total: 22680, status: 'paid', issued: '2026-08-01', paidAt: '2026-08-19', customerId: 'CUS-4' },
  { id: 'INV-1041', woId: 'JOB-1041', amount: 7400, gst: 370, total: 7770, status: 'paid', issued: '2026-05-12', paidAt: '2026-05-28', customerId: 'CUS-5' },
];
const office = {
  version: 15, cleanSlate: true, resetEpoch: '2026-11-21-zero-4', role: 'admin',
  auth: { onboarded: true, signedOut: false, loginDue: false, email: OWNER },
  profile: { email: OWNER, name: 'Sunny Okafor' }, ownerEmail: OWNER, ownerName: 'Sunny Okafor',
  customers, invoices,
  roofing: {
    workOrders,
    weatherCity: 'Edmonton',
    weather: {
      Edmonton: {
        city: 'Edmonton', temp: 4, feels: 1, condition: 'Partly cloudy', icon: '⛅', wind: 14, gust: 24, rain: 20,
        workable: true, at: '2026-12-06T08:00:00.000Z',
        forecast: [
          { day: 'Today', icon: '⛅', hi: 5, lo: -3, rain: 20 },
          { day: 'Mon', icon: '☀️', hi: 2, lo: -7, rain: 5 },
          { day: 'Tue', icon: '🌨', hi: -2, lo: -9, rain: 60 },
        ],
      },
    },
  },
  alerts: [], messages: [],
  payroll: { employees: [], runs: [], employer: { name: 'Tiger Striped Roofing', programAccount: '123456789RP0001', albertaAccount: '1234567', businessNumber: '123456789' } },
};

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
  await page.evaluate(async ({ origin, data }) => {
    const lean = await (await fetch(`${origin}/api/state?lean=1`, { credentials: 'same-origin' })).json();
    await fetch(`${origin}/api/state`, {
      method: 'PUT', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ baseRev: lean.rev, data }),
    });
  }, { origin: ORIGIN, data: office });
  await page.addInitScript(({ data }) => {
    localStorage.setItem('tsf-viking-demo-v1', JSON.stringify(data));
    localStorage.setItem('ts-tour-seen-admin', '1');
  }, { data: office });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.addStyleTag({ content: "@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap'); body, #app, #app * { font-family: 'Inter', Arial, sans-serif !important; }" });

  const inspect = async (name) => {
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/app-${name}.png` });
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

  await page.evaluate(() => { location.hash = '#/sales-customers'; });
  await page.waitForTimeout(1200);
  await inspect('customers');
  await page.evaluate(() => { location.hash = '#/sales-customer/CUS-1'; });
  await inspect('customer-file');
  await page.evaluate(() => window.scrollTo(0, 900));
  await inspect('customer-file-2');

  await page.evaluate(() => { location.hash = '#/work-orders'; });
  await inspect('work-orders');
  await page.evaluate(() => window.scrollTo(0, 900));
  await inspect('work-orders-2');
  await page.evaluate(() => {
    const h = [...document.querySelectorAll('#app .view .card h3')].find((n) => n.textContent.toLowerCase().includes('all work orders'));
    if (h) h.closest('.card').scrollIntoView();
  });
  await page.waitForTimeout(500);
  await inspect('work-orders-3');

  await page.evaluate(() => { location.hash = '#/roofing-documents'; });
  await inspect('invoices');
  await page.evaluate(() => window.scrollTo(0, 1200));
  await inspect('invoices-2');
  await page.evaluate(() => {
    const h = [...document.querySelectorAll('#app .view .card h3')].find((n) => n.textContent.toLowerCase().includes('every document'));
    if (h) h.closest('.card').scrollIntoView();
  });
  await page.waitForTimeout(500);
  await inspect('invoices-3');

  await page.evaluate(() => { location.hash = '#/morning'; });
  await inspect('morning');
  await page.evaluate(() => window.scrollTo(0, 1100));
  await inspect('morning-2');
} finally {
  await browser.close();
}
