// The Roles & screens page: the owner picks a starter list, the office keeps the
// role, and a reload shows it still on file. Phone layout fits.
//
//   source scripts/browser-env.sh; node scripts/test-custom-roles-browser.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3242;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-custom-roles-browser-${process.pid}.json`;
const OWNER = process.env.TSF_OWNER_EMAIL || 'gutterwatermouse@gmail.com';
const PASSWORD = 'RolesBrowser2026!';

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

  await page.goto(`${LOCAL}#/roles`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#role-presets', { timeout: 20_000 });
  const presets = await page.evaluate(() => [...document.querySelectorAll('#role-presets [data-action="role-preset"]')].map((b) => b.textContent.trim()));
  assert.deepEqual(presets, ['Office manager', 'Estimator', 'Foreman'], `starter lists are ${JSON.stringify(presets)}`);
  console.log('the three starter lists are on the page');

  await page.locator('#role-presets [data-id="estimator"]').click();
  await page.waitForSelector('#role-name', { timeout: 15_000 });
  const draft = await page.evaluate(() => ({
    name: document.getElementById('role-name')?.value,
    base: document.getElementById('role-base')?.value,
    checked: [...document.querySelectorAll('[data-role-screen]')].filter((b) => b.checked).length,
    total: document.querySelectorAll('[data-role-screen]').length,
  }));
  assert.equal(draft.name, 'Estimator', `role name is ${draft.name}`);
  assert.equal(draft.base, 'sales', `base role is ${draft.base}`);
  assert.equal(draft.checked, 13, `Estimator ticks ${draft.checked} of ${draft.total} screens`);
  assert.ok(draft.total > 50, `screen list holds only ${draft.total} screens`);
  console.log(`the Estimator starter list fills the form: base sales, ${draft.checked} screens`);

  await page.locator('[data-action="role-save"]').click();
  await page.waitForFunction(async () => {
    const res = await fetch('/api/roles');
    const data = await res.json();
    return Boolean(data?.roles?.Estimator);
  }, null, { timeout: 15_000 });
  const saved = await page.evaluate(async () => (await fetch('/api/roles')).json());
  assert.equal(saved.roles.Estimator.base, 'sales');
  assert.equal(saved.roles.Estimator.screens.length, 13);
  assert.ok(saved.roles.Estimator.screens.includes('work-orders'));
  await page.waitForTimeout(800);

  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app', { timeout: 20_000 });
  await page.waitForFunction(() => location.hash === '#/roles', null, { timeout: 15_000 });
  await page.waitForFunction(() => /Estimator/.test(document.getElementById('app')?.innerText || ''), null, { timeout: 20_000 });
  const text = (await page.locator('#app').innerText()).replace(/\s+/g, ' ');
  assert.ok(/Roles on file/i.test(text) && /Estimator/i.test(text) && /13 of \d+/.test(text), 'the saved role is not shown in the table after reload');
  console.log('the office keeps the role and the table shows it after a reload');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  const phone = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    presets: Boolean(document.getElementById('role-presets')),
  }));
  assert.ok(phone.overflow <= 1, `phone page overflows sideways by ${phone.overflow}px`);
  assert.ok(phone.presets, 'the phone view lost the starter lists');
  assert.equal(errors.length, 0, `the screen reported errors: ${errors.join(' | ')}`);
  console.log('custom roles screen passed: starter lists, save kept by the office, reload, phone fits');
} finally {
  await browser.close();
  stop();
}
