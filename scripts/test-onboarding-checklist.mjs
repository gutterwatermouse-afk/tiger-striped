// First-week onboarding checklist (F4).
//
//   source scripts/browser-env.sh
//   node scripts/test-onboarding-checklist.mjs
//
// A pass means: the office owner opens #/onboarding, sees 3 phases and 18 steps,
// ticks a manual step and the progress and saved state update, reload keeps it,
// the CSV downloads with the right columns, Company setup links to the checklist,
// the page fits a phone without sideways scroll, and a signed-out visitor cannot
// read the checklist.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3274;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-onboarding-${process.pid}.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'OnboardingTest2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);
let ready = false;
for (let i = 0; i < 80 && !ready; i += 1) {
  try { ready = (await fetch(`${LOCAL}api/health`)).ok; } catch {}
  if (!ready) await sleep(250);
}
assert.ok(ready, 'local server did not start');

const errors = [];
const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash && location.hash !== '#/signin', null, { timeout: 60000 });
  await sleep(800);

  await page.goto(`${LOCAL}#/onboarding`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('[data-onboarding-phase]', { timeout: 60000 });
  const phaseCount = await page.locator('[data-onboarding-phase]').count();
  const stepCount = await page.locator('[data-onboarding-step]').count();
  assert.equal(phaseCount, 3, `expected 3 phases, got ${phaseCount}`);
  assert.equal(stepCount, 18, `expected 18 steps, got ${stepCount}`);
  const text = await page.locator('#app').innerText();
  assert.ok(/FIRST-WEEK ONBOARDING/i.test(text), 'missing page heading');
  assert.ok(/DAY 1 — PREPARE THE OFFICE/i.test(text), 'missing day 1 phase');
  assert.ok(/DAY 2–3 — SET THE WORK UP/i.test(text), 'missing day 2-3 phase');
  assert.ok(/DAY 4–7 — RUN AND CHECK THE FIRST JOB/i.test(text), 'missing day 4-7 phase');
  assert.ok(/Print/i.test(text) && /Download CSV/i.test(text), 'print or CSV control missing');
  assert.equal(await page.locator('[data-action="onboarding-print"]').count(), 1, 'print button missing');
  assert.equal(await page.locator('[data-action="onboarding-csv"]').count(), 1, 'CSV button missing');
  await page.screenshot({ path: `/tmp/tsf-onboarding-${process.pid}-desktop.png` });

  const progressBefore = await page.locator('#app').innerText();
  const beforeMatch = progressBefore.match(/(\d+) of 18 done/i);
  assert.ok(beforeMatch, 'progress badge missing');
  const beforeDone = Number(beforeMatch[1]);
  const securityRow = page.locator('[data-onboarding-step="security"]');
  assert.ok(await securityRow.locator('button[data-action="onboarding-done"]').count(), 'security step should start to do');
  await securityRow.locator('button[data-action="onboarding-done"]').click();
  await page.waitForFunction((n) => {
    const t = document.querySelector('#app')?.innerText || '';
    const m = t.match(/(\d+) of 18 done/i);
    return m && Number(m[1]) === n;
  }, beforeDone + 1, { timeout: 60000 });
  assert.ok(await page.locator('[data-onboarding-step="security"]').evaluate((el) => el.classList.contains('done')), 'security step did not become done');
  console.log(`marked a manual step done; progress moved from ${beforeDone} to ${beforeDone + 1} of 18`);

  let savedTick = false;
  for (let waited = 0; waited < 30 && !savedTick; waited += 1) {
    const polled = await (await context.request.get(`${LOCAL}api/state`)).json().catch(() => ({}));
    savedTick = polled.data?.onboarding?.done?.security === true;
    if (!savedTick) await sleep(1000);
  }
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-onboarding-phase]', { timeout: 60000 });
  assert.ok(await page.locator('[data-onboarding-step="security"]').evaluate((el) => el.classList.contains('done')), 'tick did not survive reload');
  const persisted = await context.request.get(`${LOCAL}api/state`);
  const stateBody = await persisted.json();
  assert.equal(stateBody.data?.onboarding?.done?.security, true, 'tick was not saved on the office record');
  console.log('the tick is saved on the office record and survives reload');

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60000 }),
    page.locator('[data-action="onboarding-csv"]').click(),
  ]);
  assert.ok(download.suggestedFilename().endsWith('.csv'), `CSV file name was ${download.suggestedFilename()}`);
  const csvPath = await download.path();
  const csv = readFileSync(csvPath, 'utf8');
  assert.ok(csv.startsWith('"Phase","Step","Status","Done by","Open"'), 'CSV header is wrong');
  assert.ok(csv.includes('"Review sign-in and access","Done","Marked done"'), 'CSV should show the ticked step');
  assert.equal(csv.trim().split('\r\n').length, 19, 'CSV should have a header and 18 steps');
  console.log('CSV download holds the header and all 18 steps');

  await page.goto(`${LOCAL}#/setup`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.setup-card', { timeout: 60000 });
  assert.ok(await page.locator('a[href="#/onboarding"]').count(), 'Company setup does not link to the checklist');

  await page.goto(`${LOCAL}#/onboarding`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-onboarding-phase]', { timeout: 60000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const overflow = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overflow <= 1, `phone onboarding scrolls ${overflow}px sideways`);
  await page.screenshot({ path: `/tmp/tsf-onboarding-${process.pid}-phone.png` });

  const guest = await browser.newContext();
  const guestPage = await guest.newPage();
  await guestPage.setViewportSize({ width: 390, height: 844 });
  await guestPage.goto(`${LOCAL}#/onboarding`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await guestPage.waitForTimeout(1200);
  assert.equal(await guestPage.locator('[data-onboarding-phase]').count(), 0, 'signed-out visitor saw the checklist');
  await guest.close();

  assert.deepEqual(errors, [], `page errors: ${errors.join('; ')}`);
  console.log('Onboarding checklist check passed.');
} finally {
  await browser.close();
  stop();
  await sleep(200);
}
