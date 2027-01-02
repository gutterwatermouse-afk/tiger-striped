// The session policy card on the access review screen: the owner sees the
// current rule, saves a new one, and the office keeps it after a reload.
//
//   node scripts/test-session-policy-browser.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3199;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-session-policy-browser-${process.pid}.json`;
const OWNER = 'owner@test.local';
const PASSWORD = 'SessionPolicy2026!';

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
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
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
  await page.waitForSelector('#session-policy', { timeout: 20_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  const defaults = await page.evaluate(() => ({
    hours: document.getElementById('session-policy-hours')?.value,
    devices: document.getElementById('session-policy-devices')?.value,
    text: document.getElementById('session-policy')?.innerText || '',
  }));
  assert.equal(defaults.hours, '12', `default session length shown as ${defaults.hours}`);
  assert.equal(defaults.devices, '5', `default device limit shown as ${defaults.devices}`);
  assert.ok(/Session policy/i.test(defaults.text), 'the card has no heading');

  await page.selectOption('#session-policy-hours', '4');
  await page.selectOption('#session-policy-devices', '3');
  await page.locator('[data-action="security-policy-save"]').click();
  let saved = {};
  for (let i = 0; i < 50; i += 1) {
    saved = await page.evaluate(async () => (await fetch('/api/security')).json());
    if (saved.sessionHours === 4 && saved.maxDevices === 3) break;
    await page.waitForTimeout(300);
  }
  assert.equal(saved.sessionHours, 4, `saved session length is ${saved.sessionHours}`);
  assert.equal(saved.maxDevices, 3, `saved device limit is ${saved.maxDevices}`);

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#session-policy', { timeout: 20_000 });
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => document.getElementById('session-policy-hours')?.value === '4', null, { timeout: 20_000 });
  const after = await page.evaluate(() => ({
    hours: document.getElementById('session-policy-hours')?.value,
    devices: document.getElementById('session-policy-devices')?.value,
  }));
  assert.equal(after.hours, '4', `session length after reload is ${after.hours}`);
  assert.equal(after.devices, '3', `device limit after reload is ${after.devices}`);

  // The phone layout keeps the card inside the screen.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const phone = await page.evaluate(() => {
    const card = document.getElementById('session-policy');
    const rect = card?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      inside: Boolean(rect) && rect.left >= -1 && rect.right <= window.innerWidth + 1,
      controls: Boolean(document.getElementById('session-policy-hours')) && Boolean(document.getElementById('session-policy-devices')),
    };
  });
  assert.ok(phone.overflow <= 1, `phone page overflows sideways by ${phone.overflow}px`);
  assert.ok(phone.inside, 'the session policy card sits outside the phone screen');
  assert.ok(phone.controls, 'the phone view lost the session policy controls');
  assert.equal(errors.length, 0, `the screen reported errors: ${errors.join(' | ')}`);
  console.log('session policy screen passed: defaults 12 hours / 5 devices, save 4 / 3, reload keeps it, phone fits');
} finally {
  await browser.close();
  stop();
}
