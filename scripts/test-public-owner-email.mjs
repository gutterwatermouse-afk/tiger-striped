// The public sign-in page shows a demo owner email. The company's real owner
// address, the one the server signs the owner in with, never appears in the
// page a visitor can read. Runs a real browser against the local or deployed
// app; the real address is read from the source so it is never repeated here.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';
const DEMO = 'owner@example.com';
const real = (readFileSync('src/js/state.js', 'utf8').match(/OWNER_EMAIL = "([^"]+)"/) || [])[1] || '';
assert.ok(real.includes('@'), 'The owner address could not be read from src/js/state.js.');

async function pageHtml(page) {
  return page.evaluate(() => document.querySelector('#app')?.innerHTML || '');
}

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app form[data-action="signin-submit"]', { timeout: 20_000 });

  const note = page.locator('#app .sim-note').filter({ hasText: 'Owner sign-in' }).first();
  const words = ((await note.innerText().catch(() => '')) || '').replace(/\s+/g, ' ');
  assert.ok(/type the full owner email/i.test(words), `The owner note does not tell the owner to type their email: ${words}`);
  assert.ok(!/gmail/i.test(words), `The owner note still names a Gmail address: ${words}`);
  assert.ok(!words.includes('@'), `The owner note names an email address: ${words}`);
  const html = await pageHtml(page);
  assert.ok(!html.includes(real), 'The sign-in page carries the real owner address.');
  assert.ok(!html.includes(DEMO), 'The sign-in page fills an example owner address.');
  console.log('the owner note names no address, and the page carries no real owner address');

  /* Choosing Admins on the same page leaves the email box empty and safe. */
  await page.locator('#app [data-action="signin-role"][data-id="admin"]').first().click();
  await page.waitForTimeout(500);
  await page.waitForSelector('#app form[data-action="signin-submit"]', { timeout: 20_000 });
  const adminHtml = await pageHtml(page);
  assert.ok(!adminHtml.includes(real), 'The admin sign-in page still carries the real owner address.');
  const emailValue = await page.locator('#si-email').inputValue().catch(() => '');
  assert.equal(emailValue, '', `The admin email box is prefilled with ${emailValue || 'nothing'}.`);
  console.log('the admin sign-in page leaves the email box empty');

  console.log(`Public owner email check passed on ${TARGET}`);
} finally {
  await browser.close();
}
