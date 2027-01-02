// The Administrator networks card on the access review screen: the owner sees
// the current address, saves a list that includes it, and the office keeps it
// after a reload. Phone layout fits.
//
//   source scripts/browser-env.sh; node scripts/test-ip-allowlist-browser.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3246;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-ip-allowlist-browser-${process.pid}.json`;
const OWNER = 'owner@test.local';
const PASSWORD = 'IpListBrowser2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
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
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });

  await page.goto(`${LOCAL}#/access-review`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#admin-ip-allowlist', { timeout: 20_000 });
  await page.waitForFunction(() => {
    const text = (document.getElementById('admin-ip-your-ip')?.innerText || '').trim();
    return text.length > 0 && text !== 'unknown';
  }, null, { timeout: 20_000 });
  const start = await page.evaluate(() => ({
    text: document.getElementById('admin-ip-allowlist')?.innerText || '',
    list: document.getElementById('admin-ip-list')?.value,
    ip: (document.getElementById('admin-ip-your-ip')?.innerText || '').trim(),
  }));
  assert.ok(/Administrator networks/i.test(start.text), 'the card has no heading');
  assert.equal(start.list, '', `the list starts as ${JSON.stringify(start.list)}`);
  assert.ok(start.ip.length > 0 && start.ip !== 'unknown', `the card does not show this device's address: ${start.ip}`);
  console.log(`the card starts off and shows this device's address: ${start.ip}`);
  /* Let the first page-open redraws finish before typing and clicking. */
  await page.waitForTimeout(900);

  const wanted = `${start.ip}\n203.0.113.10`;
  let saveShown = false;
  for (let attempt = 0; attempt < 3 && !saveShown; attempt += 1) {
    await page.fill('#admin-ip-list', wanted);
    await page.locator('[data-action="admin-ip-save"]').click();
    saveShown = await page.waitForFunction(() => /2 allowed/i.test(document.getElementById('admin-ip-allowlist')?.innerText || ''), null, { timeout: 10_000 }).then(() => true).catch(() => false);
  }
  assert.ok(saveShown, 'the administrator networks card did not show two allowed entries after save');
  const saved = await page.evaluate(async () => (await fetch('/api/security')).json());
  assert.deepEqual(saved.adminAllowlist, [start.ip, '203.0.113.10']);
  await page.waitForTimeout(600);

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#admin-ip-allowlist', { timeout: 20_000 });
  await page.waitForFunction(() => (document.getElementById('admin-ip-list')?.value || '').includes('203.0.113.10'), null, { timeout: 20_000 });
  const after = await page.evaluate(() => ({
    text: document.getElementById('admin-ip-allowlist')?.innerText || '',
    value: document.getElementById('admin-ip-list')?.value || '',
  }));
  assert.ok(after.value.includes(start.ip) && after.value.includes('203.0.113.10'), 'the list is not kept after reload');
  assert.ok(/2 allowed/i.test(after.text), 'the card badge does not show two allowed entries');
  console.log('the office keeps the list and the card shows it after a reload');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  const phone = await page.evaluate(() => {
    const card = document.getElementById('admin-ip-allowlist');
    const rect = card?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      inside: Boolean(rect) && rect.left >= -1 && rect.right <= window.innerWidth + 1,
      field: Boolean(document.getElementById('admin-ip-list')),
    };
  });
  assert.ok(phone.overflow <= 1, `phone page overflows sideways by ${phone.overflow}px`);
  assert.ok(phone.inside, 'the administrator networks card sits outside the phone screen');
  assert.ok(phone.field, 'the phone view lost the list box');
  assert.equal(errors.length, 0, `the screen reported errors: ${errors.join(' | ')}`);
  console.log('administrator networks screen passed: current address, save, reload, phone fits');
} finally {
  await browser.close();
  stop();
}
