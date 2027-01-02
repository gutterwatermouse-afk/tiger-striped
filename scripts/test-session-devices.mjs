// Signed-in devices: the account page lists every device, this one is marked,
// another one can be signed out, and that device closes its own session when it
// next opens. Runs a real browser against a seeded sales desk.
import assert from 'node:assert/strict';
import { firefox } from 'playwright';

const TARGET = String(process.env.PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:3000/').trim();
const KEY = 'tsf-viking-demo-v1';

async function waitForApp(page) {
  await page.waitForSelector('#app .shell, #app .brand', { timeout: 20_000 });
  await page.waitForTimeout(800);
}

async function open(page, hash) {
  await page.evaluate((next) => {
    location.hash = next;
  }, hash);
  await page.waitForFunction((next) => location.hash === next, hash, { timeout: 10_000 });
  await page.waitForTimeout(600);
}

const browser = await firefox.launch({
  executablePath: firefox.executablePath(),
  headless: true,
});

try {
  const page = await browser.newPage();
  page.on('pageerror', (err) => console.log('page error:', err.message));
  const response = await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  assert.ok(response, `No response from ${TARGET}`);
  assert.equal(response.status(), 200, `Expected 200 from ${TARGET}, got ${response.status()}`);
  await waitForApp(page);

  // One other device signed in to this account an hour ago.
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key));
    state.role = 'sales';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'desk@example.com' };
    delete state.auth.sessionId;
    state.sessions = [
      {
        id: 'S-OTHER',
        device: 'iPhone · Safari',
        at: new Date(Date.now() - 2 * 864e5).toISOString(),
        seen: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        email: 'desk@example.com',
        role: 'sales',
      },
    ];
    state.sessionRevoked = [];
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);

  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await waitForApp(page);

  const tracked = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key));
    return { sessions: (state.sessions || []).map((x) => ({ id: x.id, device: x.device })), mine: state.auth.sessionId || '' };
  }, KEY);
  assert.equal(tracked.sessions.length, 2, `This device did not join the list: ${JSON.stringify(tracked.sessions)}`);
  assert.ok(tracked.mine, 'This device has no session id.');

  await open(page, '#/privacy');
  await page.waitForSelector('[data-action="session-signout"]', { timeout: 15_000 });

  const listed = await page.evaluate(() => {
    const card = [...document.querySelectorAll('.card')].find((c) => (c.querySelector('h3') || {}).textContent?.trim() === 'Signed-in devices');
    if (!card) return { devices: [], heading: false };
    const devices = [...card.querySelectorAll('.setup-row')].map((row) => ({
      text: row.innerText.replace(/\s+/g, ' ').trim(),
      canSignOut: Boolean(row.querySelector('[data-action="session-signout"]')),
      mine: /This device/i.test(row.innerText),
    }));
    return { devices, heading: true };
  });
  assert.equal(listed.heading, true, 'The account page has no signed-in devices section.');
  assert.equal(listed.devices.length, 2, `Expected two devices on the page, got ${listed.devices.length}`);
  assert.equal(listed.devices.filter((d) => d.mine).length, 1, 'Exactly one device should be marked as this device.');
  assert.equal(listed.devices.filter((d) => d.canSignOut).length, 1, 'Only the other device should offer Sign out.');
  assert.ok(listed.devices.some((d) => /iPhone/.test(d.text)), 'The other device is not named.');

  // Sign the other device out from here.
  await page.click('[data-action="session-signout"]');
  await page.waitForFunction(() => !document.querySelector('[data-action="session-signout"]'), null, { timeout: 10_000 });

  const after = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key));
    return { sessions: (state.sessions || []).map((x) => x.id), revoked: state.sessionRevoked || [] };
  }, KEY);
  assert.equal(after.sessions.length, 1, `The other device is still on the list: ${JSON.stringify(after.sessions)}`);
  assert.ok(after.revoked.includes('S-OTHER'), 'The other device was not marked signed out.');

  // That device opens later: it closes its own session.
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key));
    state.role = 'sales';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'desk@example.com', sessionId: 'S-OTHER' };
    state.sessions = [
      ...(state.sessions || []),
      { id: 'S-OTHER', device: 'iPhone · Safari', at: new Date().toISOString(), seen: new Date().toISOString(), email: 'desk@example.com', role: 'sales' },
    ];
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);

  await page.goto('about:blank');
  await page.goto(TARGET, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => /guest mode|sign in tiger striped|explore tiger striped/i.test(document.body.innerText || '') || Boolean(document.querySelector('#app form[data-action="signin-submit"]')), null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(500);
  const reopened = await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key));
    return {
      signedOut: Boolean(state.auth.signedOut),
      sessionId: state.auth.sessionId || '',
      sessions: (state.sessions || []).map((x) => x.id),
      onSignIn: Boolean(document.querySelector('#app form[data-action="signin-submit"]')) || /EXPLORE TIGER STRIPED|SIGN IN TIGER STRIPED|Guest mode/i.test(document.body.innerText),
    };
  }, KEY);
  assert.equal(reopened.signedOut, true, 'The signed-out device did not close its session.');
  assert.equal(reopened.sessionId, '', 'The signed-out device kept its session id.');
  assert.ok(!reopened.sessions.includes('S-OTHER'), 'The closed session is still on the record.');
  assert.equal(reopened.onSignIn, true, 'The signed-out device did not land on the sign-in page: ' + JSON.stringify(reopened) + ' text=' + (await page.locator('body').innerText()).slice(0, 300));

  console.log(`devices: ${listed.devices.length} listed, other signed out, that device closed itself`);
  console.log('signed-in devices check passed');
} finally {
  await browser.close();
}
