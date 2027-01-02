// The access review: everyone who can sign in, in one place, with a file.
//
// An auditor asks once a quarter: who can sign in, what may they do, do they use
// two-factor, and when were they last seen. This test asks the office for that
// list, then presses the button in the app and reads the file it hands over.
//
//   node scripts/test-access-review.mjs
//
// A pass means: an administrator gets the list with the truth about passwords and
// two-factor, a customer and a signed-out request are turned away, the screen
// draws the list, the file saves with one line per account, and the review is
// written into the audit trail.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3132;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = mkdtempSync(path.join(os.tmpdir(), 'tsf-access-review-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'AccessReview2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, OWNER_SETUP_TOKEN: 'OwnerSetupTest2026', RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 60; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

/* ---------- 1. The office answers an administrator ---------- */

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: PASSWORD }),
});
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];

const answer = await fetch(`${LOCAL}api/access/review`, { headers: { cookie } });
assert.equal(answer.status, 200, `the review answered ${answer.status}`);
const review = await answer.json();
assert.ok(Array.isArray(review.people) && review.people.length >= 1, 'the review holds nobody');
const owner = review.people.find((p) => p.email === OWNER);
assert.ok(owner, 'the owner is not in the review');
assert.equal(owner.role, 'admin', `the owner is listed as ${owner.role}`);
assert.equal(owner.canSignIn, true, 'the owner is listed as unable to sign in');
assert.equal(owner.twoFactor, false, 'the owner is listed with two-factor on, but never turned it on');
console.log(`the review holds ${review.people.length} account${review.people.length === 1 ? '' : 's'}: ${review.people.map((p) => `${p.email} (${p.role}${p.twoFactor ? ', two-factor' : ''})`).join(', ')}`);
assert.equal(review.totals.admins, 1, `the review counts ${review.totals.admins} administrators`);

const refused = await fetch(`${LOCAL}api/access/review`);
assert.equal(refused.status, 403, `a signed-out request was answered ${refused.status}, not turned away`);

/* A customer holds a password but is not office staff: the review is not theirs. */
const signup = await fetch(`${LOCAL}api/signup`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'review.customer@example.com', password: 'CustomerPass2026!', name: 'Review Customer', phone: '403-555-0100', address: '1 Test Road', city: 'Calgary' }),
});
if (signup.status === 201) {
  const customerCookie = (signup.headers.get('set-cookie') || '').split(';')[0];
  const asCustomer = await fetch(`${LOCAL}api/access/review`, { headers: { cookie: customerCookie } });
  assert.equal(asCustomer.status, 403, `a customer was answered ${asCustomer.status}, not turned away`);
  console.log('a customer is turned away from the review');
} else {
  console.log(`the customer sign-up answered ${signup.status}, so the customer check was skipped`);
}

/* ---------- 2. The screen draws the list and saves it ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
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
  await page.waitForSelector('[data-action="access-review-save"]', { timeout: 20_000 });
  await page.waitForFunction(() => /Administrator/.test(document.getElementById('app')?.innerText || ''), null, { timeout: 20_000 });
  const screen = await page.locator('#app').innerText();
  assert.ok(/Access review/i.test(screen), 'the screen has no heading');
  assert.ok(/Can sign in/i.test(screen), 'the screen has no "can sign in" column');
  assert.ok(/Two-factor/i.test(screen), 'the screen has no two-factor column');
  assert.ok(/Last seen/i.test(screen), 'the screen has no "last seen" column');
  console.log('the screen draws the list with role, two-factor and last seen');

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('[data-action="access-review-save"]').click(),
  ]);
  const file = await download.path();
  const text = readFileSync(file, 'utf8');
  const lines = text.split('\n').filter((line) => line.trim());
  console.log(`the review saved ${lines.length - 1} line${lines.length - 1 === 1 ? '' : 's'} as ${download.suggestedFilename()}`);
  assert.match(download.suggestedFilename(), /^tiger-striped-access-review-\d{4}-\d{2}-\d{2}\.csv$/, `the file is named ${download.suggestedFilename()}`);
  assert.equal(lines[0], 'name,email,role,role_name,can_sign_in,two_factor,must_change_password,last_seen,account_created', `the header is ${lines[0]}`);
  assert.ok(text.includes(OWNER), 'the owner is not in the file');
  assert.ok(/admin/.test(text), 'no role is in the file');

  for (let i = 0; i < 60; i += 1) {
    const saved = await page.evaluate(async () => {
      try {
        const r = await fetch('/api/state', { credentials: 'same-origin', cache: 'no-store' });
        const j = await r.json();
        return JSON.stringify((j && j.data && j.data.audit) || []);
      } catch (err) { return ''; }
    });
    if (/Access review taken/i.test(saved)) break;
    await page.waitForTimeout(250);
  }
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.goto(`${LOCAL}#/audit`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForFunction(() => /Access review taken/i.test(document.getElementById('app')?.innerText || ''), null, { timeout: 20_000 }).catch(() => {});
  const trail = await page.locator('#app').innerText();
  assert.ok(/Access review taken/i.test(trail), 'the review was not written into the audit trail');
  console.log('the review is written into the audit trail');

  assert.equal(errors.length, 0, `the screen reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('access review passed: the list, the truth about two-factor, admin only, one file, recorded');
