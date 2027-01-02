// Reno's own check reads the customer files for missing contact info: two
// customers with gaps are flagged, one is cleared when their phone is added,
// and the check passes once every customer can be reached. Runs a real browser
// against the local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const RUN = Date.now();
const LABEL = 'Every customer has an email and a phone';

const LOOSE = [
  { id: 'CUS-CI-1', name: 'Fully Reached', email: `full.${RUN}@example.com`, phone: '403-555-0101', address: '1 Reach Way', city: 'Calgary', since: '2026' },
  { id: 'CUS-CI-2', name: 'Email Missing', email: '', phone: '403-555-0102', address: '2 Reach Way', city: 'Calgary', since: '2026' },
  { id: 'CUS-CI-3', name: 'Phone Missing', email: `phone.missing.${RUN}@example.com`, phone: '', address: '3 Reach Way', city: 'Calgary', since: '2026' },
  { id: 'CUS-CI-4', name: 'No Contact', email: 'not-an-email', phone: '555', address: '4 Reach Way', city: 'Calgary', since: '2026' },
];
const FIXED = LOOSE.map((c, i) => ({
  ...c,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email) ? c.email : `fixed.${i}.${RUN}@example.com`,
  phone: String(c.phone || '').replace(/\D/g, '').length >= 10 ? c.phone : '403-555-0199',
}));

async function checkRow(page, customers) {
  /* Leave the app first, then write the seeded state on a same-origin file that
     runs no app code. This stops the old page's unload save from writing its
     in-memory copy back over the new customers. */
  await page.goto('about:blank');
  await page.goto(`${TARGET}share-card.html`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.evaluate(({ key, customers }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    state.customerSession = '';
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com' };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account' };
    state.customers = customers;
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, customers });
  /* A fresh load reads the seeded workspace the way the administrator would find it. */
  await page.goto(`${TARGET}#/reno`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .reno-check', { timeout: 20_000 });
  await page.waitForTimeout(700);
  const row = page.locator('#app .reno-check').filter({ hasText: LABEL }).first();
  return {
    exists: (await row.count()) > 0,
    status: await row.getAttribute('data-status').catch(() => ''),
    text: ((await row.innerText().catch(() => '')) || '').replace(/\s+/g, ' '),
  };
}

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });

  /* Two of the four customers cannot be reached the way the office works. */
  const loose = await checkRow(page, LOOSE);
  if (!loose.exists) throw new Error(`Reno does not list ${LABEL}: ${loose.text}`);
  assert.equal(loose.status, 'warn', `Reno says ${loose.status} on missing contact info: ${loose.text}`);
  assert.ok(/2 customers have no usable email/.test(loose.text), `The email gap is missing: ${loose.text}`);
  assert.ok(/Email Missing, No Contact/.test(loose.text), `The customers with no email are not named: ${loose.text}`);
  assert.ok(/2 have no phone number/.test(loose.text), `The phone gap is missing: ${loose.text}`);
  console.log('Reno flags customers with no email and no phone');

  /* One phone is filled in; the email gaps still stand. */
  const partly = await checkRow(page, LOOSE.map((c) => (c.name === 'No Contact' ? { ...c, phone: '403-555-0155' } : c)));
  assert.equal(partly.status, 'warn', `A filled phone changed the check to ${partly.status}.`);
  assert.ok(/2 customers have no usable email/.test(partly.text), `The email gap vanished: ${partly.text}`);
  assert.ok(/1 has no phone number/.test(partly.text), `The remaining phone gap is wrong: ${partly.text}`);

  /* Every customer can be reached. */
  const clean = await checkRow(page, FIXED);
  assert.equal(clean.status, 'ok', `Reno still warns with full contact info: ${clean.text}`);
  assert.ok(/4 customers on file/.test(clean.text), `The healthy detail is wrong: ${clean.text}`);
  console.log('Reno clears the check when every customer can be reached');

  console.log(`Missing contact info check passed on ${TARGET}`);
} finally {
  await browser.close();
}
