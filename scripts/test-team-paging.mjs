// The staff list draws a page at a time, so a company with hundreds of staff
// opens People & access quickly, and "Show the next" brings the next page in.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const TOTAL = 120;

async function seed(page) {
  await page.addInitScript(({ key, total }) => {
    if (localStorage.getItem('tsf-team-paging-seeded')) return;
    const state = JSON.parse(localStorage.getItem(key)) || {};
    state.version = 15;
    state.cleanSlate = true;
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'admin';
    state.isOwner = true;
    state.alerts = [];
    state.ownerEmail = 'owner@example.com';
    state.ownerName = 'Owner Account';
    state.adminEpoch = '2026-11-16-owner-1';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'owner@example.com', role: 'admin', isOwner: true };
    state.profile = { ...(state.profile || {}), email: 'owner@example.com', name: 'Owner Account', role: 'admin' };
    state.teamPage = 1;
    state.trialSeedEpoch = '2026-12-04-test-team-5';
    state.roofing = { ...(state.roofing || {}), workOrders: [], contractors: [], salesStaff: [], subscriptions: { perSeat: 400, mrr: 0, seatPayments: [] } };
    state.staffAccounts = [];
    const trialEmails = [
      'test.contractor1@tigerstriped.ca', 'test.contractor2@tigerstriped.ca', 'test.contractor3@tigerstriped.ca',
      'test.contractor4@tigerstriped.ca', 'test.contractor5@tigerstriped.ca', 'test.sales1@tigerstriped.ca',
      'test.sales2@tigerstriped.ca', 'test.sales3@tigerstriped.ca', 'test.sales4@tigerstriped.ca', 'test.sales5@tigerstriped.ca'
    ];
    for (let i = 1; i <= total; i += 1) {
      const email = i <= trialEmails.length ? trialEmails[i - 1] : `staff${i}@example.com`;
      state.staffAccounts.push({ email, name: i <= trialEmails.length ? `Test Account ${i}` : `Staff ${i}`, role: i <= 5 ? 'contractor' : 'sales', status: 'hired', created: '2026-12-01T00:00:00.000Z' });
    }
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem('tsf-team-paging-seeded', '1');
  }, { key: KEY, total: TOTAL });
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  await seed(page);
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.evaluate(() => { location.hash = '#/team'; });
  await page.waitForTimeout(700);
  const at = await page.evaluate(() => location.hash);
  assert.equal(at, '#/team', `The page did not move to the staff list (${at}).`);
  const dbgText = (await page.locator('#app').innerText()).slice(0, 260).replace(/\s+/g, ' ');
  const dbgRole = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('tsf-viking-demo-v1')).role; } catch (e) { return 'none'; } });
  console.log('DEBUG', dbgRole, '|', dbgText);
  assert.ok(await page.locator('#app [data-action="staff-remove-open"]').count(), 'The staff list did not open.');

  const rows = () => page.locator('#app [data-action="staff-remove-open"]').count();
  assert.equal(await rows(), 25, `Expected one page of 25 staff, found ${await rows()}.`);
  const foot = await page.locator('#app').innerText();
  assert.ok(foot.includes('Showing 25 of 120 staff accounts'), 'The page does not say how much of the list is shown.');
  console.log('the staff list opens with one page of 25');

  await page.locator('#app [data-action="team-more"]').first().click();
  await page.waitForTimeout(500);
  assert.equal(await rows(), 50, `The next page did not arrive, found ${await rows()}.`);
  console.log('Show the next brings the next page in');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app [data-action="staff-remove-open"]', { timeout: 15_000 });
  assert.equal(await rows(), 50, 'The page of the list did not survive a reload.');
  console.log('the page you were on is kept');

  console.log(`Staff paging check passed on ${TARGET}`);
} finally {
  await browser.close();
}
