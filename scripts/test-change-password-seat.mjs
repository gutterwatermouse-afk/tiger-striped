// The password page as a sales seat on a phone: the menu reaches it, the label
// says Your account rather than Owner account, and every field fits the screen.
// Signs in as one of the seeded test sales seats on a throwaway local server.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3125;
const TARGET = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-seat-${process.pid}.json`;
const KEY = 'tsf-viking-demo-v1';
const SEAT = 'test.sales1@tigerstriped.ca';
const TRIAL = (readFileSync('src/js/state.js', 'utf8').match(/TRIAL_PASSWORD = "([^"]+)"/) || [])[1] || '';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, RESEND_API_KEY: '', TEXTBELT_KEY: 'textbelt_test' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 60; i += 1) {
  try {
    if ((await fetch(`${TARGET}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  });
  const page = await context.newPage();
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .auth-shell, #app .shell', { timeout: 20_000 });
  await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.locator('[data-action="signin-role"][data-id="sales"]').click();
  await page.fill('#si-email', SEAT);
  await page.fill('#si-password', TRIAL);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return state.auth && state.auth.signedOut === false;
  }, KEY, { timeout: 20_000 });
  const signedIn = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return { role: state.role, email: state.auth?.email };
  }, KEY);
  assert.equal(signedIn.role, 'sales', `The seat did not sign in as sales: ${JSON.stringify(signedIn)}`);
  console.log('a sales seat signs in on a phone');

  /* On a phone the sidebar sits behind the menu button. */
  const menu = page.locator('#app [data-action="nav-toggle"]').first();
  if (await menu.isVisible()) {
    await menu.click();
    await page.waitForTimeout(400);
  }
  await page.locator('#app [data-action="password-open"]').first().click();
  await page.waitForSelector('#pw-current', { timeout: 10_000 });
  assert.equal(await page.evaluate(() => location.hash), '#/change-password', 'The page did not open.');
  const label = (await page.locator('#app .brand-sub').first().textContent() || '').trim();
  assert.equal(label, 'Your account', `The page is labelled "${label}".`);
  const text = await page.locator('#app').innerText();
  assert.ok(!/Owner account/.test(text), 'The page still calls a sales seat the owner account.');
  assert.ok(!/only administrator/.test(text), 'The owner-only note is on a sales seat.');
  const onScreen = await page.evaluate(() => ['pw-current', 'pw-code', 'pw-new', 'pw-confirm'].filter((id) => {
    const el = document.getElementById(id);
    if (!el) return false;
    const box = el.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  }));
  assert.equal(onScreen.length, 4, `Only ${onScreen.length} of the four fields fit the phone.`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'The page scrolls sideways on a phone.');
  console.log('the page opens from the menu, says Your account and fits the phone');
} finally {
  await browser.close();
  stop();
}
console.log(`Sales seat password page check passed on ${TARGET}`);
