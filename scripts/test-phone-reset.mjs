// The reset password forms on a phone: both the staff sign-in and the
// customer sign-in page fit a 390-pixel screen, every field and button stays
// inside it, and the floating install and voice pills wait until the workspace
// is open instead of sitting over the form. Runs a real browser against the
// local or deployed app.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const PHONE = { width: 390, height: 844 };

const layout = (prefix) => (page) => page.evaluate((prefix2) => {
  const width = window.innerWidth;
  const box = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width) };
  };
  /* Only the words and controls a reader has to reach; the painted corners of
     an illustration and the one-time tour invite are not layout. */
  const wide = [...document.querySelectorAll('#app a, #app button, #app input, #app select, #app textarea, #app code, #app p, #app b, #app strong, #app span')]
    .filter((el) => !el.closest('#tour-invite') && !el.closest('#toasts'))
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && String(el.textContent || '').trim().length + (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(el.tagName) ? 1 : 0) > 0 && (r.right > width + 1 || r.left < -1);
    }).map((el) => `${el.tagName}.${String(el.className)}`.slice(0, 80));
  const shown = (sel) => {
    const el = document.querySelector(sel);
    return Boolean(el) && getComputedStyle(el).display !== 'none';
  };
  return {
    docWidth: document.documentElement.scrollWidth,
    wide: wide.slice(0, 5),
    email: box(`#${prefix2}-email`),
    code: box(`#${prefix2}-code`),
    password: box(`#${prefix2}-password`),
    confirm: box(`#${prefix2}-confirm`),
    submit: box('form[data-action="reset-submit"] button[type="submit"], form[data-action="customer-reset-submit"] button[type="submit"]'),
    install: shown('.install-banner'),
    voice: shown('#voice-drive-button'),
  };
}, prefix);

const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: PHONE, isMobile: true, hasTouch: true });
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });

  /* The staff sign-in page. */
  await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.locator('#app [data-action="reset-open"]').first().click();
  await page.waitForSelector('#sr-email', { timeout: 10_000 });
  await page.evaluate(() => document.getElementById('tour-invite')?.querySelector('[data-action="tour-dismiss"]')?.click());
  await page.waitForTimeout(250);
  const staff = await layout('sr')(page);
  assert.ok(staff.docWidth <= PHONE.width + 1, `The sign-in page is ${staff.docWidth}px wide on a phone.`);
  assert.deepEqual(staff.wide, [], `Elements run off a phone screen: ${JSON.stringify(staff.wide)}`);
  for (const key of ['email', 'code', 'password', 'confirm', 'submit']) {
    const box = staff[key];
    assert.ok(box, `The reset form has no ${key} field on a phone.`);
    assert.ok(box.left >= 0 && box.right <= PHONE.width, `The ${key} field runs from ${box.left} to ${box.right}.`);
    assert.ok(box.h >= 44, `The ${key} is only ${box.h}px tall for a thumb.`);
  }
  assert.equal(staff.install, false, 'The install pill sits over the sign-in form on a phone.');
  assert.equal(staff.voice, false, 'The voice pill sits over the sign-in form on a phone.');
  console.log('the staff reset form fits a phone screen with nothing floating over it');

  /* The customer sign-in page. */
  await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app form[data-action="cust-signin"]', { timeout: 20_000 });
  await page.locator('#app [data-action="customer-reset-open"]').first().click();
  await page.waitForSelector('#fr-email', { timeout: 10_000 });
  await page.evaluate(() => document.getElementById('tour-invite')?.querySelector('[data-action="tour-dismiss"]')?.click());
  await page.waitForTimeout(250);
  const home = await layout('fr')(page);
  assert.ok(home.docWidth <= PHONE.width + 1, `The customer page is ${home.docWidth}px wide on a phone.`);
  assert.deepEqual(home.wide, [], `Elements run off a phone screen: ${JSON.stringify(home.wide)}`);
  for (const key of ['email', 'code', 'password', 'confirm', 'submit']) {
    const box = home[key];
    assert.ok(box, `The customer reset form has no ${key} field on a phone.`);
    assert.ok(box.left >= 0 && box.right <= PHONE.width, `The ${key} field runs from ${box.left} to ${box.right}.`);
    assert.ok(box.h >= 44, `The ${key} is only ${box.h}px tall for a thumb.`);
  }
  assert.equal(home.install, false, 'The install pill sits over the customer reset form on a phone.');
  assert.equal(home.voice, false, 'The voice pill sits over the customer reset form on a phone.');
  console.log('the customer reset form fits a phone screen with nothing floating over it');

  console.log(`Phone reset layout check passed on ${TARGET}`);
} finally {
  await browser.close();
}
