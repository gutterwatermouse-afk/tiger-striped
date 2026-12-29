// Fresh phone screenshots of the copper reset-password pages: staff sign-in
// reset and customer sign-in reset.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3566/').trim();
const browser = await firefox.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('**/api/**', (route) => route.abort());
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });

  await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.locator('#app [data-action="reset-open"]').first().click();
  await page.waitForSelector('#sr-email', { timeout: 10_000 });
  await page.evaluate(() => {
    document.getElementById('tour-invite')?.querySelector('[data-action="tour-dismiss"]')?.click();
    document.querySelectorAll('#toasts .toast').forEach((t) => t.remove());
  });
  await page.waitForTimeout(300);
  const staff = await page.evaluate(() => {
    const h = document.querySelector('#app h1, #app h2');
    const form = document.querySelector('#app form[data-action="reset-submit"]');
    const r = form?.getBoundingClientRect();
    return { heading: (h?.textContent || '').trim(), width: document.documentElement.scrollWidth, form: r ? { left: Math.round(r.left), right: Math.round(r.right) } : null };
  });
  assert.ok(staff.heading && staff.width <= 391 && staff.form && staff.form.left >= 0 && staff.form.right <= 390, `Staff reset page layout wrong: ${JSON.stringify(staff)}`);
  await page.screenshot({ path: 'files/copper-reset-staff-phone.png', fullPage: true });
  console.log('shot files/copper-reset-staff-phone.png', JSON.stringify(staff));

  await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app form[data-action="cust-signin"]', { timeout: 20_000 });
  await page.locator('#app [data-action="customer-reset-open"]').first().click();
  await page.waitForSelector('#fr-email', { timeout: 10_000 });
  await page.evaluate(() => {
    document.getElementById('tour-invite')?.querySelector('[data-action="tour-dismiss"]')?.click();
    document.querySelectorAll('#toasts .toast').forEach((t) => t.remove());
  });
  await page.waitForTimeout(300);
  const customer = await page.evaluate(() => {
    const h = document.querySelector('#app h1, #app h2');
    const form = document.querySelector('#app form[data-action="customer-reset-submit"]');
    const r = form?.getBoundingClientRect();
    return { heading: (h?.textContent || '').trim(), width: document.documentElement.scrollWidth, form: r ? { left: Math.round(r.left), right: Math.round(r.right) } : null };
  });
  assert.ok(customer.heading && customer.width <= 391 && customer.form && customer.form.left >= 0 && customer.form.right <= 390, `Customer reset page layout wrong: ${JSON.stringify(customer)}`);
  await page.screenshot({ path: 'files/copper-reset-customer-phone.png', fullPage: true });
  console.log('shot files/copper-reset-customer-phone.png', JSON.stringify(customer));
  assert.deepEqual(errors, [], `Reset pages threw: ${errors.join(' | ')}`);
  console.log('COPPER_RESET_SHOTS_OK');
} finally {
  await browser.close();
}
