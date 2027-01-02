// Both sign-in pages carry both kinds of account: the office page and the
// customer page each sign in the owner and a staff seat. The email on the
// account decides what opens, so nobody is sent to the other door. Runs a
// throwaway local server with a temporary data file, so no real account is
// touched; against a deployed site it checks the staff doors (the owner
// password is never read from a setting).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3121;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const TARGET = String(process.env.PREVIEW_URL || '').trim() || LOCAL;
const DATA = `/tmp/tsf-doors-${process.pid}.json`;
const KEY = 'tsf-viking-demo-v1';
const OWNER = (readFileSync('src/js/state.js', 'utf8').match(/OWNER_EMAIL = "([^"]+)"/) || [])[1] || '';
const OWNER_PASSWORD = 'DoorTest2026!';
const STAFF = 'test.sales1@tigerstriped.ca';
const STAFF_PASSWORD = 'TrialAccess2026';
const STAFF_REF = 'S-TEST-01';
assert.ok(OWNER.includes('@'), 'The owner address could not be read from src/js/state.js.');

const server = TARGET === LOCAL
  ? spawn(process.execPath, ['server/index.mjs'], {
      env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_PASSWORD: OWNER_PASSWORD, OWNER_SETUP_TOKEN: 'OwnerSetupTest2026', RESEND_API_KEY: '', TEXTBELT_KEY: 'textbelt_test' },
      stdio: 'ignore',
    })
  : null;
const stop = () => {
  if (!server) return;
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};

async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try {
      if ((await fetch(`${LOCAL}api/health`)).ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error('The local server did not start.');
}

/* One fresh browser context per door: no session cookie and no saved company
   carried from the door before it. */
async function openDoor(browser, hash, { offline }) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  page.on('pageerror', (err) => console.log('page error:', err.message));
  if (offline) await page.route('**/api/**', (route) => route.abort());
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.goto(`${TARGET}${hash}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.waitForTimeout(400);
  return { context, page };
}

async function signIn(page, door, { email, password, role }) {
  if (door === 'office') {
    await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 15_000 });
    if (role) await page.locator(`[data-action="signin-role"][data-id="${role}"]`).click();
    await page.fill('#si-email', email);
    await page.fill('#si-password', password);
    await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  } else {
    await page.waitForSelector('form[data-action="cust-signin"]', { timeout: 15_000 });
    await page.fill('#ci-email', email);
    await page.fill('#ci-password', password);
    await page.locator('form[data-action="cust-signin"] button[type="submit"]').click();
  }
  await page.waitForFunction(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return String(state.auth?.email || '').toLowerCase() === email && state.auth?.signedOut === false;
  }, { key: KEY, email: email.toLowerCase() }, { timeout: 15_000 });
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 15_000 });
  await page.waitForTimeout(400);
}

async function signedIn(page) {
  return page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      email: String(state.auth?.email || '').toLowerCase(),
      role: state.role,
      signedOut: state.auth?.signedOut,
      refId: state.staffContractorId || '',
      staffSession: String(state.staffSession || '').toLowerCase(),
      hash: location.hash,
      text: (document.getElementById('app')?.innerText || '').replace(/\s+/g, ' '),
    };
  }, KEY);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  if (TARGET === LOCAL) await waitForServer();

  /* A person who is signed out has to be able to open the reset: the public
     preview guard used to turn "Forgot your password?" away before the panel
     appeared, so no code could be sent. The owner password is only known on the
     throwaway local server, so this walk runs there. */
  if (TARGET === LOCAL) {
    const out = await openDoor(browser, '#/signin', { offline: false });
    try {
      const page = out.page;
      await signIn(page, 'office', { email: OWNER, password: OWNER_PASSWORD, role: 'admin' });
      await page.locator('#app [data-action="signout"]').first().click();
      await page.waitForTimeout(600);
      await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await page.waitForSelector('#app form[data-action="signin-submit"]', { timeout: 20_000 });
      await page.locator('#app [data-action="reset-open"]').first().click();
      await page.waitForSelector('#sr-email', { timeout: 10_000 });
      console.log('a signed-out visitor can open the password reset');
    } finally {
      await out.context.close();
    }
  }
  const ownerDoors = TARGET === LOCAL;

  /* ================= five doors, one card ================= */
  {
    const { context, page } = await openDoor(browser, '#/signin', { offline: true });
    try {
      const ids = await page.locator('[data-action="signin-role"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-id')));
      assert.deepEqual(ids, ['customer', 'sales', 'contractor', 'worker', 'admin'], `The office page shows the doors ${ids.join(', ')}.`);
      const labels = (await page.locator('[data-action="signin-role"]').allInnerTexts()).join(' | ').toLowerCase();
      for (const label of ['Customer', 'Sales associate', 'Partner', 'Worker', 'Administrator']) {
        assert.ok(labels.includes(label.toLowerCase()), `The ${label} door is missing from the sign-in card.`);
      }
      await page.locator('[data-action="signin-role"][data-id="admin"]').click();
      await page.waitForSelector('form[data-action="owner-setup"]', { state: 'attached', timeout: 10_000 });
      await page.locator('#app [data-action="reset-open"]').first().click();
      await page.waitForSelector('#sr-email', { timeout: 10_000 });
      assert.equal(await page.locator('#sr-phone').count(), 0, 'The reset form still asks for a phone number.');
      assert.equal(await page.locator('#sr-channel').count(), 0, 'The reset form still offers a text message.');
      assert.match(await page.locator('#app').innerText(), /Send my code by email/i, 'The reset form has no email code button.');
      console.log('the office card shows five doors and an email-only reset');
    } finally {
      await context.close();
    }
    const customer = await openDoor(browser, '#/customer', { offline: true });
    try {
      const ids = await customer.page.locator('[data-action="signin-role"]').evaluateAll((els) => els.map((el) => el.getAttribute('data-id')));
      assert.deepEqual(ids, ['customer', 'sales', 'contractor', 'worker', 'admin'], `The customer page shows the doors ${ids.join(', ')}.`);
      await customer.page.locator('#app [data-action="customer-reset-open"]').first().click();
      await customer.page.waitForSelector('#fr-email', { timeout: 10_000 });
      assert.equal(await customer.page.locator('#fr-phone').count(), 0, 'The customer reset form still asks for a phone number.');
      assert.equal(await customer.page.locator('#fr-channel').count(), 0, 'The customer reset form still offers a text message.');
      assert.match(await customer.page.locator('#app').innerText(), /Send my code by email/i, 'The customer reset form has no email code button.');
      console.log('the customer card shows five doors and an email-only reset');
    } finally {
      await customer.context.close();
    }
  }
  if (ownerDoors) {
    const wrong = await fetch(`${LOCAL}api/owner/setup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Nobody', email: OWNER, password: 'OwnerSetupPass2026', code: 'wrong-token' }) });
    assert.equal(wrong.status, 403, 'A wrong owner setup code was accepted.');
    const other = await fetch(`${LOCAL}api/owner/setup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Someone Else', email: 'someone.else@example.com', password: 'OwnerSetupPass2026', code: 'OwnerSetupTest2026' }) });
    assert.equal(other.status, 400, 'Another address was accepted as the site owner.');
    console.log('the owner setup refuses a wrong code and another address');
  }

  /* ================= the owner, from both doors ================= */
  if (ownerDoors) {
    for (const door of ['office', 'customer']) {
      const { context, page } = await openDoor(browser, door === 'office' ? '#/signin' : '#/customer', { offline: false });
      try {
        await signIn(page, door, { email: OWNER, password: OWNER_PASSWORD, role: door === 'office' ? 'admin' : undefined });
        const who = await signedIn(page);
        assert.equal(who.email, OWNER.toLowerCase(), `The owner did not sign in from the ${door} page.`);
        assert.equal(who.role, 'admin', `The owner has the ${who.role} role from the ${door} page, not administrator.`);
        assert.equal(who.signedOut, false, `The owner is still signed out after the ${door} page.`);
        assert.equal(who.hash, '#/welcome', `The owner landed on ${who.hash} from the ${door} page.`);
        assert.match(who.text, /administrator|welcome/i, `The ${door} page did not open the office: ${who.text.slice(0, 120)}`);
        console.log(`the owner signs in from the ${door} page`);
      } finally {
        await context.close();
      }
    }
  } else {
    console.log('the owner doors are checked on the local server, not against a deployed site');
  }

  /* ================= a staff seat, from both doors ================= */
  for (const door of ['office', 'customer']) {
    const { context, page } = await openDoor(browser, door === 'office' ? '#/signin' : '#/customer', { offline: true });
    try {
      await signIn(page, door, { email: STAFF, password: STAFF_PASSWORD, role: 'sales' });
      const who = await signedIn(page);
      assert.equal(who.email, STAFF.toLowerCase(), `The staff seat did not sign in from the ${door} page.`);
      assert.equal(who.role, 'sales', `The staff seat has the ${who.role} role from the ${door} page, not sales.`);
      assert.equal(who.refId, STAFF_REF, `The staff seat opened ${who.refId} from the ${door} page, not ${STAFF_REF}.`);
      assert.equal(who.signedOut, false, `The staff seat is still signed out after the ${door} page.`);
      assert.equal(who.hash, '#/welcome', `The staff seat landed on ${who.hash} from the ${door} page.`);
      assert.ok(!/Restricted/i.test(who.text), `The ${door} page locked the staff seat out.`);
      console.log(`a sales seat signs in from the ${door} page`);
    } finally {
      await context.close();
    }
  }

  /* ================= a new owner account ================= */
  if (ownerDoors) {
    const setup = await openDoor(browser, '#/signin', { offline: false });
    try {
      await setup.page.locator('[data-action="signin-role"][data-id="admin"]').click();
      await setup.page.waitForSelector('form[data-action="owner-setup"]', { state: 'attached', timeout: 10_000 });
      await setup.page.evaluate(() => {
        const box = document.querySelector('form[data-action="owner-setup"]')?.closest('details');
        if (box) box.open = true;
      });
      await setup.page.fill('#os-name', 'Owner Test');
      await setup.page.fill('#os-email', OWNER);
      await setup.page.fill('#os-password', 'OwnerSetupPass2026');
      await setup.page.fill('#os-code', 'OwnerSetupTest2026');
      await setup.page.locator('form[data-action="owner-setup"] button[type="submit"]').click();
      await setup.page.waitForFunction(({ key, email }) => {
        const state = JSON.parse(localStorage.getItem(key) || '{}');
        return String(state.auth?.email || '').toLowerCase() === email && state.auth?.signedOut === false;
      }, { key: KEY, email: OWNER.toLowerCase() }, { timeout: 15_000 });
      await setup.page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 15_000 });
      const who = await signedIn(setup.page);
      assert.equal(who.role, 'admin', `The new owner has the ${who.role} role, not administrator.`);
      assert.equal(who.hash, '#/welcome', `The new owner landed on ${who.hash}.`);
      assert.match(who.text, /Owner Test/i, `The owner setup did not open the new owner: ${who.text.slice(0, 140)}`);
      console.log('a new owner account is created with the private setup code');
    } finally {
      await setup.context.close();
    }
    const again = await openDoor(browser, '#/signin', { offline: false });
    try {
      await signIn(again.page, 'office', { email: OWNER, password: 'OwnerSetupPass2026', role: 'admin' });
      const who = await signedIn(again.page);
      assert.equal(who.role, 'admin', 'The new owner password did not open the office.');
      assert.equal(who.hash, '#/welcome', `The new owner password landed on ${who.hash}.`);
      console.log('the new owner password signs in from the office page');
    } finally {
      await again.context.close();
    }
  }

  console.log(`both sign-in doors passed on ${TARGET}`);
} finally {
  await browser.close();
  stop();
}
