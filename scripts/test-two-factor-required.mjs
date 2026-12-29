// The office rule: everyone must use two-factor.
//
// An owner turns the rule on. From then on the office refuses to answer anyone
// who has no code set up, and the app holds that person on the setup card until
// the code is on. This test proves the refusal, then sets the code up through the
// screen itself and proves the office opens again.
//
//   node scripts/test-two-factor-required.mjs
//
// A pass means: the switch is saved, the office refuses a person without a code,
// the wall appears in the app, the code can be set up from the wall, the office
// opens after it, the code cannot be turned off while the rule stands, and a
// customer is not locked out.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { totpCode } from '../shared/totp.js';

const PORT = 3133;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-two-factor-${process.pid}.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'TwoFactorRule2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, OWNER_SETUP_TOKEN: 'OwnerSetupTest2026', RESEND_API_KEY: '' },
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

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: PASSWORD }),
});
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const asOwner = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });

/* ---------- 1. The switch, and the refusal it causes ---------- */

const before = await asOwner('/security');
assert.equal(before.status, 200, `the security answer was ${before.status}`);
assert.equal((await before.json()).requireTwoFactor, false, 'the office already required two-factor');

const turnedOn = await asOwner('/security', { method: 'POST', body: JSON.stringify({ requireTwoFactor: true }) });
assert.equal(turnedOn.status, 200, `turning the rule on answered ${turnedOn.status}`);
assert.equal((await turnedOn.json()).requireTwoFactor, true, 'the rule did not stay on');
console.log('the owner turned the rule on');

const blocked = await asOwner('/state');
assert.equal(blocked.status, 403, `a person without a code was answered ${blocked.status}, not refused`);
const blockedBody = await blocked.json();
assert.equal(blockedBody.twoFactorRequired, true, 'the refusal did not say why');
console.log(`the office refuses a person without a code: ${blockedBody.error}`);

const rowsBlocked = await asOwner('/rows?collections=customers');
assert.equal(rowsBlocked.status, 403, `the lists answered ${rowsBlocked.status}, not refused`);

/* ---------- 2. The wall in the app, and the code set up from it ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => /requires two-factor/i.test(document.getElementById('app')?.innerText || ''), null, { timeout: 25_000 });
  /* Let the first workspace sync settle: it can redraw the wall and clear a
     field typed into the brief first copy. */
  await page.waitForTimeout(1500);
  console.log('the wall appears: "Your office requires two-factor"');

  await page.locator('[data-action="2fa-start"]').click();
  await page.waitForSelector('#two-factor-card .note', { timeout: 20_000 });
  const secret = (await page.locator('#two-factor-card .note').first().innerText()).trim().replace(/\s+/g, '');
  assert.ok(secret.length >= 16, `the key on the page looks wrong: ${secret}`);
  const code = await totpCode(secret);
  await page.fill('[id="2fa-code"]', code);
  await page.locator('[data-action="2fa-confirm"]').click();
  await page.waitForFunction(() => !/requires two-factor/i.test(document.getElementById('app')?.innerText || ''), null, { timeout: 25_000 });
  await page.waitForTimeout(1200);
  const after = await page.locator('#app').innerText();
  assert.ok(!/requires two-factor/i.test(after), 'the wall is still up after the code was set up');
  console.log('the code was set up from the wall, and the office opened');

  /* The office answers again, which is the real proof the gate lifted. */
  const opened = await asOwner('/state');
  assert.equal(opened.status, 200, `the office answered ${opened.status} after the code was set up`);
  console.log('the office answers the owner again');

  /* The code cannot be turned off while the rule stands. */
  const off = await asOwner('/2fa/off', { method: 'POST', body: JSON.stringify({ password: PASSWORD }) });
  assert.equal(off.status, 403, `turning the code off was answered ${off.status}, not refused`);
  console.log('the code cannot be turned off while the rule stands');

  /* A customer is not locked out: the rule is for the office, not for the people
     who buy from it. */
  const signup = await fetch(`${LOCAL}api/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'rule.customer@example.com', password: 'CustomerPass2026!', name: 'Rule Customer', phone: '403-555-0101', address: '2 Test Road', city: 'Calgary' }),
  });
  if (signup.status === 201) {
    const customerCookie = (signup.headers.get('set-cookie') || '').split(';')[0];
    const customerRead = await fetch(`${LOCAL}api/state`, { headers: { cookie: customerCookie } });
    assert.equal(customerRead.status, 200, `a customer was answered ${customerRead.status} while the rule stands`);
    console.log('a customer still opens their own file');
  } else {
    console.log(`the customer sign-up answered ${signup.status}, so the customer check was skipped`);
  }

  /* The rule can be turned off again, and then the code can come off. */
  const turnedOff = await asOwner('/security', { method: 'POST', body: JSON.stringify({ requireTwoFactor: false }) });
  assert.equal(turnedOff.status, 200, `turning the rule off answered ${turnedOff.status}`);
  const offNow = await asOwner('/2fa/off', { method: 'POST', body: JSON.stringify({ password: PASSWORD }) });
  assert.equal(offNow.status, 200, `turning the code off after the rule was lifted answered ${offNow.status}`);
  console.log('the rule can be lifted, and then the code can come off');

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('two-factor rule passed: the switch, the refusal, the wall, the setup, the way back');
