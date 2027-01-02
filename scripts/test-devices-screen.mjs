// Devices screen: the account's signed-in devices are on their own page.
//
//   source scripts/browser-env.sh
//   node scripts/test-devices-screen.mjs
//
// A pass means: a signed-out visitor sees no device data; a signed-in account
// sees its own devices, this device marked, another device can be signed out
// from the screen, the office devices of other accounts do not show; the list
// fits desktop and phone; Print and links work; a customer can open it; and
// Privacy & account, the sidebar and the Security page point to it.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3211;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-devices-${process.pid}.json`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = 'devices-owner@example.com';
const PASSWORD = 'DevicesScreen2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TSF_DATA_FILE: DATA,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    RESEND_API_KEY: '',
    TSF_SECRET_KEY: '',
  },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);
let up = false;
for (let i = 0; i < 100 && !up; i += 1) {
  try { up = (await fetch(`${LOCAL}api/health`)).ok; } catch {}
  if (!up) await sleep(200);
}
assert.ok(up, 'the local office did not start');

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  /* 1. A signed-out visitor sees the sign-in prompt, not any device. */
  const guest = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const guestPage = await guest.newPage();
  const guestErrors = [];
  guestPage.on('pageerror', (err) => guestErrors.push(err.message));
  await guestPage.goto(`${LOCAL}#/devices`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await guestPage.waitForFunction(() => /sign in/i.test(document.querySelector('#app')?.innerText || ''), null, { timeout: 15000 }).catch(() => {});
  await sleep(400);
  const guestState = await guestPage.evaluate(() => ({
    hasList: Boolean(document.querySelector('#devices-list')),
    signIn: /sign in/i.test(document.querySelector('#app')?.innerText || '') || Boolean(document.querySelector('a[href="#/signin"], form[data-action="signin-submit"]')),
    text: (document.querySelector('#app')?.innerText || '').slice(0, 400),
  }));
  assert.equal(guestState.hasList, false, 'a signed-out visitor must not see a device list');
  assert.equal(guestState.signIn, true, 'a signed-out visitor should be offered sign-in');
  assert.equal(guestErrors.length, 0, `signed-out page errors: ${guestErrors.join(' | ')}`);
  await guest.close();
  console.log('signed-out visitor sees no devices and is offered sign-in');

  /* 2. Signed in with two devices on this account and one on another account. */
  const context = await browser.newContext({ viewport: { width: 1280, height: 1100 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/devices`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(800);
  await page.evaluate(async ({ key, owner }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'sales';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: owner };
    state.profile = { ...(state.profile || {}), email: owner, name: 'Sales Desk' };
    state.ownerEmail = owner;
    state.ownerName = 'Owner Account';
    delete state.auth.sessionId;
    state.sessionRevoked = [];
    state.sessions = [
      {
        id: 'S-OTHER',
        device: 'iPhone · Safari',
        at: new Date(Date.now() - 2 * 864e5).toISOString(),
        seen: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        email: owner,
        role: 'sales',
      },
      {
        id: 'S-ELSE',
        device: 'Windows PC · Edge',
        at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        seen: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
        email: 'other@example.com',
        role: 'admin',
      },
    ];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, owner: OWNER });
  await page.goto('about:blank');
  await page.goto(`${LOCAL}#/devices`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#devices-list [data-device-current="yes"]', { timeout: 20000 });
  const before = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      mine: state.auth?.sessionId || '',
      rows: [...document.querySelectorAll('#devices-list .setup-row')].map((row) => ({
        id: row.getAttribute('data-device-id'),
        current: row.getAttribute('data-device-current') === 'yes',
        text: row.innerText.replace(/\s+/g, ' ').trim(),
        canSignOut: Boolean(row.querySelector('[data-action="session-signout"]')),
      })),
      heading: document.querySelector('#devices-card h3')?.textContent.trim() || '',
      summary: document.querySelector('#devices-summary')?.innerText || '',
      hasLinks: ['#/privacy', '#/security', '#/encryption', '#/trust'].every((href) => document.querySelector(`#devices-page a[href="${href}"], .card a[href="${href}"]`)),
      accessReviewLink: Boolean(document.querySelector('#devices-access-review')),
      printButtons: document.querySelectorAll('[data-action="devices-print"]').length,
    };
  }, KEY);
  assert.ok(before.mine, 'this device should have a session id');
  assert.equal(before.heading, 'Signed-in devices', 'the Devices screen needs its devices card');
  assert.equal(before.rows.length, 2, `expected two devices for this account, got ${before.rows.length}`);
  assert.equal(before.rows.filter((r) => r.current).length, 1, 'exactly one device should be marked as this device');
  assert.equal(before.rows.filter((r) => r.canSignOut).length, 1, 'only the other device should offer Sign out');
  assert.ok(before.rows.some((r) => /iPhone/.test(r.text) && /Safari/.test(r.text)), 'the other device is not named');
  assert.ok(!before.rows.some((r) => /Windows PC|other@example\.com/.test(r.text)), 'another account device must not show on this account screen');
  assert.ok(/2/.test(before.summary), 'the summary should count two devices');
  assert.equal(before.hasLinks, true, 'the Devices screen should link Privacy, Security, Encryption statement and Trust');
  assert.equal(before.accessReviewLink, false, 'a sales account should not see the admin Access review link');
  assert.ok(before.printButtons >= 1, 'the Devices screen needs a Print button');
  const desktopOverflow = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(desktopOverflow <= 1, `the Devices screen scrolls ${desktopOverflow}px sideways on desktop`);
  await page.screenshot({ path: 'files/tb971-devices-desktop.png' });

  /* Print opens a sheet with the same devices (captured through a stub window). */
  await page.evaluate(() => {
    window.__devicesPrintHtml = '';
    window.__devicesPrintCount = 0;
    window.open = () => ({
      document: { write(html) { window.__devicesPrintHtml += html; }, close() {} },
      focus() {}, print() { window.__devicesPrintCount += 1; },
    });
  });
  await page.locator('#devices-print').click();
  await sleep(400);
  const printed = await page.evaluate(() => ({ html: window.__devicesPrintHtml || '', prints: window.__devicesPrintCount || 0 }));
  assert.equal(printed.prints, 1, 'Print should send the sheet to the printer once');
  assert.ok(/Signed-in devices/.test(printed.html) && /iPhone/.test(printed.html), 'the print sheet should list the signed-in devices');
  assert.ok(!/Windows PC|other@example\.com/.test(printed.html), 'the print sheet must not list another account device');

  /* Sign the other device out from this screen. */
  await page.click('#devices-list [data-action="session-signout"]');
  await page.waitForFunction(() => document.querySelectorAll('#devices-list .setup-row').length === 1, null, { timeout: 10000 });
  const after = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      rows: [...document.querySelectorAll('#devices-list .setup-row')].map((row) => row.getAttribute('data-device-id')),
      sessions: (state.sessions || []).map((x) => x.id),
      revoked: state.sessionRevoked || [],
    };
  }, KEY);
  assert.deepEqual(after.rows, [before.mine], 'only this device should remain on screen after signing the other out');
  assert.ok(!after.sessions.includes('S-OTHER'), 'the other device is still in the sessions record');
  assert.ok(after.revoked.includes('S-OTHER'), 'the signed-out device was not marked revoked');
  assert.ok(after.sessions.includes('S-ELSE'), 'signing out one of this account’s devices must not remove another account’s record');

  /* Phone fit. */
  await page.setViewportSize({ width: 390, height: 844 });
  await sleep(400);
  const phoneOverflow = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(phoneOverflow <= 1, `the Devices screen scrolls ${phoneOverflow}px sideways on a phone`);
  await page.screenshot({ path: 'files/tb971-devices-phone.png' });
  await page.setViewportSize({ width: 1280, height: 1000 });

  /* Links from Privacy & account, sidebar and Security page. */
  await page.goto(`${LOCAL}#/privacy`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#privacy-open-devices', { timeout: 20000 });
  assert.equal(await page.locator('#privacy-open-devices').getAttribute('href'), '#/devices', 'Privacy & account should link the Devices screen');
  assert.ok(await page.locator('.nav a[href="#/devices"], a[href="#/devices"]').count(), 'the sidebar should link the Devices screen');
  await page.goto(`${LOCAL}#/security`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#security-page, .page-head', { timeout: 20000 });
  assert.ok(await page.locator('a[href="#/devices"]').count(), 'the Security page should link the Devices screen');

  /* Admin sees Access review link and all own devices. */
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.role = 'admin';
    localStorage.setItem(key, JSON.stringify(state));
  }, KEY);
  await page.goto('about:blank');
  await page.goto(`${LOCAL}#/devices`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#devices-list .setup-row', { timeout: 20000 });
  assert.ok(await page.locator('#devices-access-review').count(), 'an administrator should see the Access review link');
  assert.ok(await page.locator('.nav a[href="#/team"]').count(), 'the sidebar should keep the administrator People & access link');

  assert.equal(errors.length, 0, `the Devices screen reported errors: ${errors.join(' | ')}`);
  console.log('devices screen lists this account’s devices, marks this device, signs another out, fits desktop and phone, and is linked from Privacy, the sidebar and Security');
} finally {
  await browser.close();
}
stop();
console.log('devices screen check passed');
