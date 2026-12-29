// A quote request can be withdrawn from the confirmation card: the office is
// told, the request stays on file as withdrawn, and it survives a reload.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

async function state(page) {
  return page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key)) || {};
    const rows = s.roofing?.quoteRequests || [];
    return {
      requests: rows,
      audits: (s.audit || []).filter((a) => a.action === 'Quote request withdrawn'),
      alerts: (s.alerts || []).filter((a) => a.title === 'Quote request withdrawn'),
      count: rows.length,
    };
  }, KEY);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 950 } });
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}`);
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });

  await page.evaluate(() => { location.hash = '#/quote'; });
  await page.waitForSelector('form[data-action="quote-submit"]', { timeout: 15_000 });

  await page.locator('#q-name').fill('Renee Callaghan');
  await page.locator('#q-phone').fill('(403) 555-0147');
  await page.locator('#q-email').fill('renee.callaghan@example.com');
  await page.locator('#q-address').fill('148 Maple Avenue, Calgary');
  await page.locator('#q-desc').fill('Hail took the north slope last summer. The shingles are curling and the garage fascia is soft.');
  await page.locator('form[data-action="quote-submit"] button[type="submit"]').click();
  await page.waitForSelector('[data-action="quote-withdraw"]', { timeout: 15_000 });

  const before = await state(page);
  assert.ok(before.count >= 1, 'No quote request was saved.');
  const group = before.requests.filter((q) => q.name === 'Renee Callaghan');
  assert.ok(group.length >= 1, 'The request is not on file.');
  assert.ok(group.every((q) => (q.status || 'New') === 'New'), `The request did not start as new: ${group.map((q) => q.status).join(', ')}`);

  const card = await page.evaluate(() => document.querySelector('.tint-viking')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.match(card, /Withdraw request/, `The confirmation card has no withdraw button: ${card}`);
  console.log('The confirmation card offers a withdraw button');

  await page.locator('[data-action="quote-withdraw"]').click();
  await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
  const dialog = await page.evaluate(() => document.querySelector('#modal-root .modal')?.textContent.replace(/\s+/g, ' ').trim() || '');
  assert.match(dialog, /Withdraw this request\?/, 'The withdraw dialog did not open.');
  assert.match(dialog, /Nothing is deleted/, `The dialog does not say the request is kept: ${dialog}`);

  await page.locator('#modal-root form[data-action="quote-withdraw-yes"] button[type="submit"]').click();
  await page.waitForTimeout(700);
  assert.equal(await page.locator('[data-action="quote-withdraw"]').count(), 0, 'The withdraw button stayed after withdrawing.');

  const after = await state(page);
  assert.equal(after.count, before.count, 'Withdrawing a request deleted it from the records.');
  const mine = after.requests.filter((q) => q.name === 'Renee Callaghan');
  assert.ok(mine.length && mine.every((q) => q.status === 'Withdrawn'), `The request was not marked withdrawn: ${mine.map((q) => q.status).join(', ')}`);
  assert.ok(mine.every((q) => q.withdrawnAt && q.withdrawnBy), 'The withdrawal was not dated or signed.');
  assert.equal(after.audits.length, 1, 'The withdrawal was not written to the audit trail.');
  assert.equal(after.alerts.length, 1, 'The office was not told the request was withdrawn.');
  assert.match(after.alerts[0].body, /Renee Callaghan/, `The office alert does not name the customer: ${after.alerts[0].body}`);
  const toast = await page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent).join(' | '));
  assert.match(toast, /Request withdrawn/, `No confirmation was shown: ${toast}`);
  console.log('The withdrawal is recorded and the office is told');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(700);
  const reloaded = await state(page);
  assert.equal(reloaded.count, before.count, 'The request was lost on reload.');
  assert.equal(reloaded.requests.filter((q) => q.name === 'Renee Callaghan').every((q) => q.status === 'Withdrawn'), true, 'The withdrawn status was lost on reload.');
  console.log('The withdrawn request stays on file after a reload');

  console.log(`Quote withdrawal check passed on ${TARGET}`);
} finally {
  await browser.close();
}
