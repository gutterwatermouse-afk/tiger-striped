// Single sign-on through a browser: the owner saves the provider on the Access
// review screen, the sign-in screen shows the company button, clicking it signs
// in through the local test provider, and a refused domain shows the reason.
//
//   node scripts/test-sso-browser.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { startMockIdp } from './mock-oidc.mjs';

const PORT = 3210;
const IDP_PORT = 3211;
const LOCAL = `http://127.0.0.1:${PORT}`;
const DATA = `/tmp/tsf-sso-browser-${process.pid}.json`;
const OWNER = 'owner@test.local';
const PASSWORD = 'SsoBrowserPass2026!';
const CLIENT_ID = 'tiger-browser-client';
const CLIENT_SECRET = 'tiger-browser-secret';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TSF_DATA_FILE: DATA,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    TSF_SECRET_KEY: 'browser-test-sealing-key-2026',
    RESEND_API_KEY: '',
  },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);
let up = false;
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}/api/health`)).ok) { up = true; break; } } catch {}
  await sleep(250);
}
assert.ok(up, 'the local test server did not start');
const idp = await startMockIdp({
  port: IDP_PORT,
  clientId: CLIENT_ID,
  clientSecret: CLIENT_SECRET,
  redirectUri: `${LOCAL}/api/sso/callback`,
});

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const errors = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}/#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });

  // Create a sales account the provider is allowed to sign in.
  const made = await page.evaluate(async () => {
    const res = await fetch('/api/team/password', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'sales@test.local', name: 'Test Sales', password: 'SalesPass123!', role: 'sales' }),
    });
    return { status: res.status, data: await res.json() };
  });
  assert.equal(made.status, 200, `sales account setup answered ${made.status}: ${JSON.stringify(made.data)}`);

  await page.goto(`${LOCAL}/#/access-review`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#sso-config', { timeout: 20_000 });
  await page.waitForFunction(() => /accounts on file/i.test(document.getElementById('app')?.innerText || ''), null, { timeout: 20_000 });
  await page.waitForTimeout(1500);
  const before = await page.evaluate(() => ({
    enabled: document.getElementById('sso-enabled')?.checked,
    redirect: document.getElementById('sso-redirect-uri')?.value,
  }));
  assert.equal(before.enabled, false, 'single sign-on started on');
  assert.equal(before.redirect, `${LOCAL}/api/sso/callback`, `callback address shows ${before.redirect}`);

  const savedResponse = page.waitForResponse((res) => res.url().includes('/api/sso/config') && res.request().method() === 'POST', { timeout: 15_000 });
  await page.evaluate(({ issuer, clientId, clientSecret }) => {
    const put = (id, value) => { const el = document.getElementById(id); if (el) el.value = value; };
    put('sso-label', 'Test Company');
    put('sso-issuer', issuer);
    put('sso-client-id', clientId);
    put('sso-client-secret', clientSecret);
    put('sso-domains', 'test.local');
    const on = document.getElementById('sso-enabled');
    if (on) on.checked = true;
    document.querySelector('[data-action="sso-config-save"]').click();
  }, { issuer: idp.issuer, clientId: CLIENT_ID, clientSecret: CLIENT_SECRET });
  const saveAnswer = await savedResponse;
  const saveBody = await saveAnswer.text();
  assert.equal(saveAnswer.status(), 200, `saving single sign-on answered ${saveAnswer.status()}: ${saveBody}`);
  await page.waitForFunction(() => /Single sign-on saved/i.test(document.getElementById('toasts')?.innerText || ''), null, { timeout: 10_000 });
  const saved = await page.evaluate(async () => (await fetch('/api/sso/config')).json());
  assert.equal(saved.enabled, true, 'single sign-on did not stay on');
  assert.equal(saved.hasSecret, true, 'client secret was not saved');
  assert.equal(saved.sealed, true, 'client secret was not sealed');
  assert.ok(!JSON.stringify(saved).includes(CLIENT_SECRET), 'client secret came back to the page');

  // Phone layout keeps the new card inside the screen.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const phone = await page.evaluate(() => {
    const card = document.getElementById('sso-config');
    const rect = card?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      inside: Boolean(rect) && rect.left >= -1 && rect.right <= window.innerWidth + 1,
    };
  });
  assert.ok(phone.overflow <= 1, `phone page overflows sideways by ${phone.overflow}px`);
  assert.ok(phone.inside, 'the single sign-on card sits outside the phone screen');

  // A fresh browser with no office cookie sees the company sign-in button.
  idp.control.user = { email: 'sales@test.local', name: 'Test Sales', email_verified: true };
  const guest = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const signin = await guest.newPage();
  signin.on('pageerror', (err) => errors.push(err.message));
  await signin.goto(`${LOCAL}/#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await signin.waitForSelector('a[href="/api/sso/start"]', { timeout: 20_000 });
  const label = await signin.locator('a[href="/api/sso/start"]').innerText();
  assert.match(label, /Sign in with Test Company/i, `the button says ${label}`);
  await signin.locator('a[href="/api/sso/start"]').click();
  await signin.waitForFunction(() => location.hash.startsWith('#/welcome') || location.hash.startsWith('#/crew'), null, { timeout: 30_000 });
  await signin.waitForSelector('#app .shell, #app .auth-card', { timeout: 20_000 });
  const me = await signin.evaluate(async () => (await fetch('/api/me')).json());
  assert.equal(me.signedIn, true, `company sign-in left signedIn ${me.signedIn}`);
  assert.equal(me.person?.email, 'sales@test.local', `company sign-in opened ${me.person?.email}`);
  assert.equal(me.person?.role, 'sales', `company sign-in opened role ${me.person?.role}`);
  assert.equal(me.person?.via, 'sso', `company sign-in was marked ${me.person?.via}`);

  // A refused domain comes back to the sign-in page with the reason.
  idp.control.user = { email: 'outsider@other.test', name: 'Outsider', email_verified: true };
  const refused = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const bad = await refused.newPage();
  bad.on('pageerror', (err) => errors.push(err.message));
  await bad.goto(`${LOCAL}/#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await bad.waitForSelector('a[href="/api/sso/start"]', { timeout: 20_000 });
  await bad.locator('a[href="/api/sso/start"]').click();
  await bad.waitForFunction(() => location.hash.includes('sso=error'), null, { timeout: 30_000 });
  await bad.waitForSelector('.note', { timeout: 20_000 });
  const refusedText = await bad.locator('#app').innerText();
  assert.match(refusedText, /Single sign-on did not finish/i, 'the sign-in page has no single sign-on error note');
  assert.match(refusedText, /not on the email domains/i, `the error note says: ${refusedText.slice(0, 220)}`);
  const refusedMe = await bad.evaluate(async () => (await fetch('/api/me')).json());
  assert.notEqual(refusedMe.signedIn, true, 'a refused domain was signed in');

  assert.equal(errors.length, 0, `the browser reported errors: ${errors.join(' | ')}`);
  console.log('single sign-on browser passed: owner saves provider, phone fits, company button signs in sales, refused domain shows the reason');
} finally {
  await browser.close();
  await idp.close();
  stop();
}
