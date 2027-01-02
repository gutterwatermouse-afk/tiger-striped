// The retention card on Import & bulk edit: starts off, saves days, keeps them
// after a reload, refuses a value below the floor with the reason, runs the
// check, and fits a phone screen.
//
//   source scripts/browser-env.sh; node scripts/test-retention-browser.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3250;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-retention-browser-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'owner@test.local';
const PASSWORD = 'RetentionBrowser2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
let up = false;
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}api/health`)).ok) { up = true; break; } } catch {}
  await sleep(250);
}
assert.ok(up, 'the local test server did not start');

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 950 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 60_000 });

  await page.goto(`${LOCAL}#/data-tools`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('#retention-card', { timeout: 60_000 });
  await page.waitForSelector('#ret-customers', { timeout: 60_000 });
  /* Let the first page-open redraws finish before typing and clicking. */
  await page.waitForTimeout(900);
  const start = await page.evaluate(() => ({
    text: document.getElementById('retention-card')?.innerText || '',
    badge: document.querySelector('#retention-card .badge')?.innerText || '',
    customers: document.getElementById('ret-customers')?.value,
    jobs: document.getElementById('ret-jobs')?.value,
    invoices: document.getElementById('ret-invoices')?.value,
  }));
  assert.ok(/How long records are kept/i.test(start.text), 'the card has no heading');
  assert.equal(start.customers, '0', `customers starts at ${start.customers}`);
  assert.equal(start.jobs, '0', `jobs starts at ${start.jobs}`);
  assert.equal(start.invoices, '0', `invoices starts at ${start.invoices}`);
  assert.equal((start.badge || '').trim().toLowerCase(), 'off', `the card badge at the start is ${start.badge}`);
  console.log('the retention card starts off with every kind kept forever');

  let savedOk = false;
  for (let attempt = 0; attempt < 4 && !savedOk; attempt += 1) {
    await page.fill('#ret-customers', '365');
    await page.fill('#ret-jobs', '0');
    await page.fill('#ret-invoices', '2200');
    await page.fill('#ret-documents', '365');
    await page.fill('#ret-photos', '365');
    await page.locator('[data-action="retention-save"]').click();
    savedOk = await page.waitForFunction(() => /Retention rules saved|Retention rules did not save/i.test(document.body.innerText), null, { timeout: 6_000 }).then(() => true).catch(() => false);
    if (!savedOk) await page.waitForTimeout(500);
  }
  assert.ok(savedOk, `the retention card did not save: ${(await page.evaluate(() => document.body.innerText)).slice(-500)}`);
  assert.ok(/Retention rules saved/i.test(await page.evaluate(() => document.body.innerText)), 'the retention card refused the save');
  await page.waitForFunction(() => (document.querySelector('#retention-card .badge')?.innerText || '').trim().toLowerCase() === 'on', null, { timeout: 60_000 });
  await page.waitForFunction(() => document.getElementById('ret-customers')?.value === '365', null, { timeout: 60_000 });
  const saved = await page.evaluate(async () => (await fetch('/api/retention')).json());
  assert.deepEqual(saved.days, { customers: 365, jobs: 0, invoices: 2200, documents: 365, photos: 365 });
  console.log('the owner saved days and the office kept them');

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('#ret-customers', { timeout: 60_000 });
  await page.waitForFunction(() => document.getElementById('ret-customers')?.value === '365', null, { timeout: 60_000 });
  const after = await page.evaluate(() => ({
    text: document.getElementById('retention-card')?.innerText || '',
    badge: (document.querySelector('#retention-card .badge')?.innerText || '').trim(),
    invoices: document.getElementById('ret-invoices')?.value,
    photos: document.getElementById('ret-photos')?.value,
  }));
  assert.equal(after.invoices, '2200', 'the invoice rule is not kept after reload');
  assert.equal(after.photos, '365', 'the photo rule is not kept after reload');
  assert.equal(after.badge.toLowerCase(), 'on', `the card badge after reload is ${after.badge}`);
  console.log('the card keeps the rules after a reload and shows On');

  await page.locator('[data-action="retention-run"]').click();
  await page.waitForFunction(() => /Retention check finished/i.test(document.body.innerText), null, { timeout: 60_000 });
  await page.waitForTimeout(500);
  const ran = await page.evaluate(async () => (await fetch('/api/retention')).json());
  assert.ok(Boolean(ran.lastRunAt), 'the office did not record when the check ran');
  console.log('the Run the check now button ran the rules and the card records the run');

  await page.fill('#ret-customers', '5');
  await page.locator('[data-action="retention-save"]').click();
  await page.waitForFunction(() => /Retention rules did not save/i.test(document.body.innerText), null, { timeout: 60_000 });
  const still = await page.evaluate(async () => (await fetch('/api/retention')).json());
  assert.equal(still.days.customers, 365, 'a rule below 30 days changed the saved rules');
  console.log('a value below the floor is refused with a note and changes nothing');

  await page.fill('#ret-customers', '365');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  const phone = await page.evaluate(() => {
    const rect = document.getElementById('retention-card')?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      inside: Boolean(rect) && rect.left >= -1 && rect.right <= window.innerWidth + 1,
      field: Boolean(document.getElementById('ret-photos')),
    };
  });
  assert.ok(phone.overflow <= 1, `phone page overflows sideways by ${phone.overflow}px`);
  assert.ok(phone.inside, 'the retention card sits outside the phone screen');
  assert.ok(phone.field, 'the phone view lost the rule fields');
  assert.equal(errors.length, 0, `the screen reported errors: ${errors.join(' | ')}`);
  console.log('retention screen passed: starts off, save, reload, run, floor refused, phone fits');
} finally {
  await browser.close();
  stop();
}
