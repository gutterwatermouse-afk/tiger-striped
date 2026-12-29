// The one-button zip export from the Import & bulk edit screen: the card says
// what is inside, one click downloads a zip with the records and lists, the
// export is written into the audit trail, and the card fits a phone screen.
//
//   source scripts/browser-env.sh; node scripts/test-office-zip-browser.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { readZip, zipText } from './read-zip.mjs';

const PORT = 3248;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-office-zip-browser-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'owner@test.local';
const PASSWORD = 'OfficeZipBrowser2026!';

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
  const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 950 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });

  await page.goto(`${LOCAL}#/data-tools`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#office-export-card', { timeout: 20_000 });
  const card = await page.evaluate(() => ({
    text: document.getElementById('office-export-card')?.innerText || '',
    primary: document.querySelector('[data-action="office-export"]')?.innerText || '',
    json: Boolean(document.querySelector('[data-action="office-export-json"]')),
  }));
  assert.match(card.text, /every photo file/i, 'the card does not say photos are inside');
  assert.match(card.text, /photos folder/i, 'the card does not say where the photos sit in the zip');
  assert.match(card.primary, /Export everything \(ZIP\)/i, `the main button says ${JSON.stringify(card.primary)}`);
  assert.ok(card.json, 'the records-only button is missing');

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('[data-action="office-export"]').click(),
  ]);
  const file = await download.path();
  const bytes = readFileSync(file);
  assert.match(download.suggestedFilename(), /^tiger-striped-office-\d{4}-\d{2}-\d{2}\.zip$/, `the button named the file ${download.suggestedFilename()}`);
  assert.deepEqual([...bytes.subarray(0, 4)], [0x50, 0x4b, 0x03, 0x04], 'the downloaded file is not a zip');
  const zip = readZip(new Uint8Array(bytes));
  const names = [...zip.files.keys()];
  const folder = names[0].split('/')[0];
  for (const one of ['README.txt', 'office.json', 'customers.csv', 'jobs.csv', 'invoices.csv', 'audit.csv', 'photos.csv']) {
    assert.ok(zip.files.has(`${folder}/${one}`), `the button zip is missing ${one}`);
  }
  const office = JSON.parse(zipText(zip, `${folder}/office.json`));
  assert.equal(office.format, 'tiger-striped-office-export');
  assert.equal(office.packaged, 'zip');
  assert.equal(office.by, OWNER);
  console.log(`the button handed over ${download.suggestedFilename()}, ${Math.round(bytes.length / 1024)} KB, ${names.length} files`);

  await page.waitForTimeout(1500);
  await page.goto(`${LOCAL}#/audit`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1200);
  const trail = await page.locator('#app').innerText();
  assert.match(trail, /Office exported/i, 'the zip export was not written into the audit trail');
  console.log('the zip export is written into the audit trail');

  await page.goto(`${LOCAL}#/data-tools`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#office-export-card', { timeout: 20_000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  const phone = await page.evaluate(() => {
    const rect = document.getElementById('office-export-card')?.getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - window.innerWidth, inside: Boolean(rect) && rect.left >= -1 && rect.right <= window.innerWidth + 1 };
  });
  assert.ok(phone.overflow <= 1, `phone page overflows sideways by ${phone.overflow}px`);
  assert.ok(phone.inside, 'the export card sits outside the phone screen');
  assert.equal(errors.length, 0, `the screen reported errors: ${errors.join(' | ')}`);
  console.log('one-button zip export screen passed: copy, download, audit trail, phone fits');
} finally {
  await browser.close();
  stop();
}
