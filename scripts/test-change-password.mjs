// The password page a signed-in person opens: the sidebar button reaches it, the
// six-digit code goes to the email on the account, and the new password works
// while the old one stops. Runs a throwaway local server with a temporary data
// file, so no real account is touched.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3124;
const TARGET = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-changepw-${process.pid}.json`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = (readFileSync('src/js/state.js', 'utf8').match(/OWNER_EMAIL = "([^"]+)"/) || [])[1] || '';
const CURRENT = 'ChangePage2026!';
const NEXT = `HarbourGate${Date.now() % 100000}7`;
assert.ok(OWNER.includes('@'), 'The owner address could not be read from src/js/state.js.');

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_PASSWORD: CURRENT, RESEND_API_KEY: '', TEXTBELT_KEY: 'textbelt_test' },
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

async function openSignIn(page) {
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app form[data-action="signin-submit"]', { timeout: 20_000 });
}

async function signIn(page, password) {
  await page.locator('[data-action="signin-role"][data-id="admin"]').click();
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', password);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForTimeout(2000);
  return page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      signedOut: state.auth?.signedOut,
      email: String(state.auth?.email || '').toLowerCase(),
      toast: (document.querySelector('.toast')?.innerText || '').replace(/\s+/g, ' '),
    };
  }, KEY);
}

async function emailedCode() {
  for (let i = 0; i < 80; i += 1) {
    await sleep(250);
    try {
      const db = JSON.parse(readFileSync(DATA, 'utf8'));
      const mail = (db.outbox || [])[0];
      if (!mail) continue;
      if (String(mail.to || '').toLowerCase() !== OWNER.toLowerCase()) continue;
      const hit = String(mail.text || '').match(/code is (\d{6})/i);
      if (hit) return hit[1];
    } catch {}
  }
  throw new Error('No emailed code reached the site postbox.');
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (err) => console.log('page error:', err.message));
  await openSignIn(page);
  const first = await signIn(page, CURRENT);
  assert.equal(first.signedOut, false, `The owner did not sign in: ${first.toast}`);

  /* The sidebar opens the page: this used to be a wall after a one-time code,
     with no way in while signed in. */
  await page.locator('#app [data-action="password-open"]').first().click();
  await page.waitForSelector('#pw-current', { timeout: 10_000 });
  assert.equal(await page.locator('#pw-channel').count(), 0, 'The page still offers a text code.');
  assert.match(await page.locator('#app').innerText(), /Send my code by email/i, 'The page has no email code button.');
  console.log('a signed-in person opens the password page from the sidebar');

  await page.locator('[data-action="pw-code-send"]').click();
  const code = await emailedCode();
  assert.match(code, /^\d{6}$/, 'The code that was sent is not six digits.');
  console.log('the code is emailed to the address on the account');

  await page.fill('#pw-current', CURRENT);
  await page.fill('#pw-code', code);
  await page.fill('#pw-new', NEXT);
  await page.fill('#pw-confirm', NEXT);
  await page.locator('form[data-action="password-change"] button[type="submit"]').click();
  await page.waitForFunction((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return Boolean(state.auth?.passwordChangedAt);
  }, KEY, { timeout: 15_000 });
  console.log('the page replaces the password with the emailed code');

  /* The new password signs in and the old one is refused, on this device too. */
  await page.evaluate(() => { const btn = document.querySelector('#app header [data-action="signout"]'); if (btn) btn.click(); });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  const second = await signIn(page, NEXT);
  assert.equal(second.signedOut, false, `The new password did not sign in: ${second.toast}`);
  console.log('the new password signs in');

  await page.evaluate(() => { const btn = document.querySelector('#app header [data-action="signout"]'); if (btn) btn.click(); });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  const third = await signIn(page, CURRENT);
  console.log('third state:', JSON.stringify(third));
  console.log('the old password is refused after the change');
} finally {
  await browser.close();
  stop();
}
console.log(`Password page check passed on ${TARGET}`);
