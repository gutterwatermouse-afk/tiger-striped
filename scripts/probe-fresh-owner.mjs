// What does a fresh office show after the owner signs in, before and after a
// company copy is put on the phone? Prints the hash, the page and the console.
import { firefox } from 'playwright';

const TARGET = 'http://127.0.0.1:3000/';
const ORIGIN = 'http://127.0.0.1:3000';
const TOKEN = String(process.env.OWNER_SETUP_TOKEN || '').trim();
const OWNER = String(process.env.TSF_OWNER_EMAIL || 'gutterwatermouse@gmail.com').trim();
const KEY = 'tsf-viking-demo-v1';

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 950 } });
  page.on('pageerror', (e) => console.log('page error:', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console', m.type(), m.text().slice(0, 200)); });
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(800);
  const setup = await page.evaluate(async ({ origin, owner, code }) => {
    const res = await fetch(`${origin}/api/owner/setup`, {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Sunny Okafor', email: owner, password: 'OwnerAccess2026!', code })
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }, { origin: ORIGIN, owner: OWNER, code: TOKEN });
  console.log('setup', JSON.stringify(setup).slice(0, 200));

  const look = async (label) => {
    await page.waitForTimeout(2500);
    const state = await page.evaluate(() => ({
      hash: location.hash,
      appLength: document.querySelector('#app')?.innerHTML.length || 0,
      text: (document.querySelector('#app')?.innerText || '').slice(0, 300),
      shell: Boolean(document.querySelector('#app .shell')),
      mirror: Boolean(localStorage.getItem('tsf-viking-demo-v1'))
    }));
    console.log(label, JSON.stringify(state));
  };
  const me = await page.evaluate(async () => {
    const res = await fetch('/api/me', { credentials: 'same-origin' });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  });
  console.log('me', JSON.stringify(me).slice(0, 240));

  await page.reload({ waitUntil: 'domcontentloaded' });
  await look('after setup and reload');

  await page.evaluate(({ key, owner }) => {
    localStorage.setItem(key, JSON.stringify({
      version: 15, cleanSlate: true, resetEpoch: '2026-11-21-zero-4', role: 'admin',
      auth: { onboarded: true, signedOut: false, loginDue: false, email: owner },
      profile: { email: owner, name: 'Owner' },
      ownerEmail: owner, ownerName: 'Owner',
      customers: [], invoices: [], roofing: { workOrders: [] }, alerts: [],
      payroll: { employees: [], runs: [], employer: { name: 'Tiger Striped Roofing' } }
    }));
  }, { key: KEY, owner: OWNER });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await look('after seeding a copy and reload');

  await page.evaluate(() => { location.hash = '#/payroll'; });
  await look('on the payroll address');
  const tail = await page.evaluate(() => (document.querySelector('#app')?.innerText || '').slice(-700));
  console.log('PAYROLL TAIL>>', JSON.stringify(tail));
} finally {
  await browser.close();
}
