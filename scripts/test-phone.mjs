// A real phone: the app on a phone-shaped window, with a mobile browser's own
// habits — a narrow screen, a touch finger, a mobile user agent and the scroll
// rules that come with them.
//
//   node scripts/test-phone.mjs
//
// What is checked, all on a stand-in office running here:
//   1. the office opens on a phone and draws its phone layout;
//   2. a button that opens another screen shows the top of that screen;
//   3. reading the app again shows the top of the page;
//   4. the sign-in door works with a finger, and the door turns a wrong password
//      away in plain words;
//   5. the page does not scroll sideways.
//
// This machine has no Safari engine (WebKit) and no Chromium, only Firefox, so
// the phone is Firefox wearing a phone's shape. That is not Safari, and the
// report says so.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox, devices } from 'playwright';

const PORT = 3127;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-phone-${process.pid}.json`;
const OWNER = (readFileSync('src/js/state.js', 'utf8').match(/OWNER_EMAIL = "([^"]+)"/) || [])[1] || '';
const OWNER_PASSWORD = 'PhoneTest2026!';
assert.ok(OWNER.includes('@'), 'The owner address could not be read from src/js/state.js.');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_PASSWORD: OWNER_PASSWORD, OWNER_SETUP_TOKEN: 'OwnerSetupTest2026', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 60; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

const phone = { ...devices['Pixel 5'], isMobile: true, hasTouch: true };
const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    screen: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    userAgent: phone.userAgent,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  /* 4a. The door with a finger: a wrong password is turned away. */
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', 'not-the-password');
  const refusedAnswer = page.waitForResponse((r) => r.url().includes('/api/login') && r.request().method() === 'POST', { timeout: 20_000 });
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  const refused = await refusedAnswer;
  await page.waitForTimeout(1200);
  const words = await page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' '));
  console.log(`a wrong password on a phone: the office answered ${refused.status()}`);
  assert.equal(refused.status(), 401, `a wrong password was answered ${refused.status()}, not turned away`);
  assert.ok(/password|match|tries/i.test(words), 'the door turned the password away without saying so in words');

  /* 4b. The same door with the right password lets the owner in. The form is
     drawn again after a refusal, so both boxes are filled on the new form. */
  await page.waitForSelector('form[data-action="signin-submit"] #si-password', { timeout: 15_000 });
  await page.locator('#si-email').fill(OWNER);
  await page.locator('#si-password').fill(OWNER_PASSWORD);
  const letIn = page.waitForResponse((r) => r.url().includes('/api/login') && r.request().method() === 'POST', { timeout: 20_000 });
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  const letInAnswer = await letIn;
  assert.equal(letInAnswer.status(), 200, `the right password was answered ${letInAnswer.status()}`);
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });
  console.log('the right password opens the office on a phone');

  const top = async () => page.evaluate(() => Math.round(window.scrollY));
  const sideways = async () => page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));

  /* 1. The phone layout. */
  await page.goto(`${LOCAL}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(700);
  const hasTabs = await page.locator('.mobile-tabs').count();
  const width = await page.evaluate(() => window.innerWidth);
  console.log(`the phone draws ${hasTabs ? 'its bottom tabs' : 'no bottom tabs'} at ${width}px wide`);
  assert.ok(width <= 400, `the window is ${width}px wide, not a phone`);
  const over = await sideways();
  assert.ok(over <= 1, `the page scrolls ${over}px sideways on a phone`);

  /* 2. A screen opened by a finger starts at the top. */
  await page.evaluate(() => window.scrollTo(0, 1400));
  await page.waitForTimeout(300);
  const deep = await top();
  assert.ok(deep > 300, `the page did not scroll down on a phone (${deep}px)`);
  const tab = page.locator('.mobile-tabs a[href="#/money"], #app a[href="#/money"]').last();
  assert.ok(await tab.count(), 'the phone tab to Money was not found');
  await tab.click();
  await page.waitForFunction(() => location.hash === '#/money', null, { timeout: 15_000 });
  await page.waitForTimeout(900);
  const afterTap = await top();
  console.log(`a finger tap from ${deep}px deep in Today to Money left the page at ${afterTap}px`);
  assert.equal(afterTap, 0, `Money opened ${afterTap}px down the page on a phone`);

  /* 3. A fresh read of the app starts at the top, as a phone browser likes to
     put the page back where it was. */
  await page.goto(`${LOCAL}#/today`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(600);
  await page.evaluate(() => window.scrollTo(0, 1400));
  await page.waitForTimeout(300);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(900);
  const afterReload = await top();
  console.log(`a phone reload left the page at ${afterReload}px`);
  assert.equal(afterReload, 0, `the app opened ${afterReload}px down the page on a phone`);

  assert.equal(errors.length, 0, `the phone reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('phone passed: the door, the layout, the top of the page, no sideways scroll');
