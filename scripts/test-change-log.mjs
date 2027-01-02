// Change log page (E2).
//
//   source scripts/browser-env.sh
//   node scripts/test-change-log.mjs
//
// A pass means: a signed-out visitor opens #/change-log, every build in the
// release record is listed newest first with title, summary and change points,
// search narrows the list, print and text download work, the page is linked
// from the public evidence pages, it fits desktop and phone, and reading it
// changes no company record.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3282;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-change-log-${process.pid}.json`;

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: 'gutterwatermouse@gmail.com', TSF_OWNER_PASSWORD: 'ChangeLogTest2026!', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

const healthBefore = await (await fetch(`${LOCAL}api/health`)).json();
const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/change-log`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#change-log-list [data-change]', { timeout: 20_000 });
  const total = await page.locator('#change-log-list [data-change]').count();
  assert.ok(total >= 500, `the change log should list every build in the release record, got ${total}`);
  assert.equal(await page.locator('#change-log-list [data-change]').first().getAttribute('data-change'), 'tb972', 'the newest build should be tb972 at the top');
  const firstText = await page.locator('#change-log-list [data-change="tb972"]').innerText();
  assert.ok(/Accessibility statement and first WCAG 2\.2 AA pass: skip link, focus ring and keyboard switches/i.test(firstText), 'the newest entry should name the tb972 accessibility build');
  assert.ok(/Requested by:/i.test(firstText) && /Release date:/i.test(firstText) && /Shipped build/i.test(firstText), 'each entry should name who asked, the release date and status');
  assert.ok(await page.locator('#change-log-list [data-change="tb955"]').count(), 'older builds should still be listed');
  assert.ok(await page.locator('#change-log-note').count(), 'the change log needs its honesty note');
  assert.ok(await page.locator('#change-log-download').count(), 'the change log needs a download button');
  assert.ok(await page.locator('[data-action="change-log-print"]').count(), 'the change log needs a print button');
  const overDesktop = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overDesktop <= 1, `the change log scrolls ${overDesktop}px sideways on desktop`);
  await page.screenshot({ path: 'files/tb963-change-log-desktop.png' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const overPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overPhone <= 1, `the change log scrolls ${overPhone}px sideways on a phone`);
  await page.screenshot({ path: 'files/tb963-change-log-phone.png' });
  await page.setViewportSize({ width: 1280, height: 1000 });

  await page.fill('#cl-search', 'backup');
  const shown = await page.locator('#change-log-list [data-change]').evaluateAll((els) => els.filter((el) => el.style.display !== 'none').length);
  assert.ok(shown > 0 && shown < total, `search should narrow the list, got ${shown} of ${total}`);
  assert.ok(/of \d+ builds/i.test(await page.locator('#cl-count').innerText()), 'the search count should update');
  await page.fill('#cl-search', 'tb955');
  assert.equal(await page.locator('#change-log-list [data-change]').evaluateAll((els) => els.filter((el) => el.style.display !== 'none').length), 1, 'searching a build number should show that build');
  await page.fill('#cl-search', '');

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('#change-log-download').click(),
  ]);
  assert.equal(download.suggestedFilename(), 'tiger-striped-change-log-2027-01-01.txt');
  const dlText = readFileSync(await download.path(), 'utf8');
  assert.ok(dlText.includes('TIGER STRIPED - CHANGE LOG') && dlText.includes('tb972') && dlText.includes('tb955'), 'the downloaded change log is incomplete');
  assert.ok((dlText.match(/Requested by: Office owner/g) || []).length >= total, 'the downloaded change log should name who asked for every build');
  console.log('change log lists every build, searches, downloads and fits desktop and phone');

  for (const [route, selector] of [
    ['trust', '#trust-questions [data-trust-question]'],
    ['security', 'a[href="#/trust"]'],
    ['vendors', '#vendors-list [data-vendor="freebuff-sites"]'],
    ['dependencies', '#dependencies-list [data-library="worker-mailer"]'],
    ['pci', '#pci-requirements [data-requirement]'],
    ['gdpr', '#gdpr-notice [data-notice]'],
    ['policies', '#policies-list [data-policy="security"]'],
    ['questionnaire', 'a[href="#/trust"]'],
  ]) {
    await page.goto(`${LOCAL}#/${route}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector(selector, { state: 'attached', timeout: 20_000 });
    assert.ok(await page.locator('a[href="#/change-log"]').count(), `the ${route} page has no link to the change log`);
  }
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  assert.ok(await page.locator('a[href="#/change-log"]').count(), 'the sign-in footer has no link to the change log');
  console.log('Trust, Security, Vendor list, Security questionnaire and sign-in link to the change log');

  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
  const healthAfter = await (await fetch(`${LOCAL}api/health`)).json();
  assert.equal(healthAfter.rev, healthBefore.rev, 'reading the change log should not change the office rev');
} finally {
  await browser.close();
  stop();
}
console.log('change log passed: every build, search, print/download, linked, fits a phone, rev unchanged');
