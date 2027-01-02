// Replacing a forgotten password on all four portals: the owner, a sales
// associate, a partner and a customer each set a new password with a one-time
// code sent to them by email, and the server signs them in with the role it
// holds for that account. The old shared office code no longer works; the site
// still carries it in its settings here, to prove the code is refused.
// Runs against a fresh local server with its own store.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { firefox } from 'playwright';
import { setTimeout as sleep } from 'node:timers/promises';

const PORT = Number(process.env.RESET_TEST_PORT || 3111);
const CODE = 'TIGER-TEST-RESET-2026';
const OWNER = 'owner.reset.test@example.com';
const TARGET = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-reset-${process.pid}.json`;
const RUN = Date.now();
const PASSWORD = `HarbourGate${RUN % 100000}7`;
const NEXT = `NorthRidge${RUN % 100000}8`;
const SALES = `sales.reset.${RUN}@example.com`;
const CREW = `crew.reset.${RUN}@example.com`;
const CUSTOMER = `home.reset.${RUN}@example.com`;
const KEY = 'tsf-viking-demo-v1';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: {
    ...process.env,
    PORT: String(PORT),
    TSF_DATA_FILE: DATA,
    OWNER_RESET_CODE: CODE,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_NAME: 'Reset Owner',
    RESEND_API_KEY: '',
    EMAIL_FROM: '',
    GMAIL_USER: '',
    GMAIL_APP_PASSWORD: '',
    SMTP_HOST: '',
    TWILIO_ACCOUNT_SID: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const serverLog = [];
server.stdout.on('data', (chunk) => serverLog.push(String(chunk)));
server.stderr.on('data', (chunk) => serverLog.push(String(chunk)));

async function waitForServer() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(`${TARGET}api/health`);
      if (res.ok) return;
    } catch (err) {
      /* not up yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The test server did not start: ${serverLog.join('').slice(-400)}`);
}

async function openSignin(context) {
  const page = await context.newPage();
  await page.route('**/api/email**', (route) => route.abort());
  await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
  await page.goto(`${TARGET}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app form[data-action="signin-submit"]', { timeout: 20_000 });
  return page;
}

/* A fresh code is asked for by email and read from the site's own postbox, the
   way a person would take it from their inbox. No shared code is used. */
async function emailCode(page, { link = 'reset-open', prefix = 'sr', email }) {
  if (!(await page.locator(`#${prefix}-email`).count())) {
    await page.locator(`#app [data-action="${link}"]`).first().click();
    await page.waitForSelector(`#${prefix}-email`, { timeout: 10_000 });
  }
  let before = 0;
  try { before = (JSON.parse(readFileSync(DATA, 'utf8')).outbox || []).length; } catch { before = 0; }
  await page.locator(`#${prefix}-email`).fill(email);
  await page.locator(`[data-action="${prefix}-code-send"]`).click();
  for (let i = 0; i < 80; i += 1) {
    try {
      const store = JSON.parse(readFileSync(DATA, 'utf8'));
      if ((store.outbox || []).length > before) {
        const code = String(store.outbox[0]?.text || '').match(/\b(\d{6})\b/)?.[1];
        if (code) return code;
      }
    } catch { /* the store is being written; try again */ }
    await sleep(250);
  }
  throw new Error(`No emailed code reached the postbox for ${email}.`);
}

async function resetWith(page, { link = 'reset-open', prefix = 'sr', action = 'reset-submit', email, password, code }) {
  assert.ok(code, 'A reset needs the code that was sent.');
  if (!(await page.locator(`#${prefix}-email`).count())) {
    await page.locator(`#app [data-action="${link}"]`).first().click();
    await page.waitForSelector(`#${prefix}-email`, { timeout: 10_000 });
  }
  await page.locator(`#${prefix}-email`).fill(email);
  await page.locator(`#${prefix}-code`).fill(code);
  await page.locator(`#${prefix}-password`).fill(password);
  await page.locator(`#${prefix}-confirm`).fill(password);
  await page.locator(`form[data-action="${action}"] button[type="submit"]`).click();
  /* The server checks the code and hashes the new password before the app
     saves the signed-in seat. Wait for that answer, not a fixed pause. */
  await page.waitForFunction(() => /Password replaced|Reset failed/i.test(document.getElementById('toasts')?.innerText || ''), null, { timeout: 20000 });
  await page.waitForTimeout(250);
}

async function state(page) {
  return page.evaluate((key) => {
    const s = JSON.parse(localStorage.getItem(key) || '{}');
    return {
      role: s.role || '',
      signedOut: s.auth?.signedOut !== false,
      email: s.auth?.email || '',
      customerSession: s.customerSession || '',
      staffSession: s.staffSession || '',
      remoteRole: s.remote?.role || '',
      toast: (document.getElementById('toasts')?.innerText || '').replace(/\s+/g, ' '),
    };
  }, KEY);
}

await waitForServer();
const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  /* The owner: the reset code creates the administrator account. */
  {
    const context = await browser.newContext();
    const page = await openSignin(context);
    /* The old shared office code no longer opens anything, even though the site
       still carries it in its settings for this run. */
    const stale = await page.evaluate(({ email, code }) => fetch('/api/password/reset', {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, newPassword: 'NotUsedPassword123', code }),
    }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) })), { email: OWNER, code: CODE });
    assert.equal(stale.status, 401, `The old shared office code still works: ${JSON.stringify(stale)}`);
    console.log('the old shared office code is refused');
    const ownerCode = await emailCode(page, { email: OWNER });
    await resetWith(page, { email: OWNER, password: PASSWORD, code: ownerCode });
    const owner = await state(page);
    assert.equal(owner.role, 'admin', `The owner reset signed in as ${owner.role}.`);
    assert.equal(owner.signedOut, false, 'The owner reset did not sign in.');
    assert.ok(/Password replaced/i.test(owner.toast), `The owner reset did not confirm: ${owner.toast}`);
    const me = await page.evaluate(() => fetch('/api/me', { credentials: 'same-origin' }).then((r) => r.json()));
    assert.equal(me.person?.role, 'admin', 'The server did not sign the owner in as administrator.');
    /* Two working staff seats for the next two portals. */
    const staff = (email, role) => page.evaluate(({ email, role, password }) => fetch('/api/staff/login', {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, name: `${role} reset`, password, role }),
    }).then((r) => r.json()), { email, role, password: PASSWORD });
    assert.ok((await staff(SALES, 'sales')).ok, 'The test could not create the sales account.');
    const back = await page.evaluate(({ email, password }) => fetch('/api/login', {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    }).then((r) => r.json()), { email: OWNER, password: PASSWORD });
    assert.ok(back.ok, 'The test could not sign back in as the owner.');
    assert.ok((await staff(CREW, 'contractor')).ok, 'The test could not create the partner account.');
    console.log('the owner replaces the administrator password with the reset code');
    await context.close();
  }

  /* A sales associate. */
  {
    const context = await browser.newContext();
    const page = await openSignin(context);
    const salesCode = await emailCode(page, { email: SALES });
    await resetWith(page, { email: SALES, password: PASSWORD, code: salesCode });
    const sales = await state(page);
    assert.equal(sales.role, 'sales', `The sales reset signed in as ${sales.role}.`);
    assert.equal(sales.remoteRole, 'sales', 'The server did not report the sales role.');
    assert.equal(sales.staffSession.toLowerCase(), SALES, `The sales seat is ${sales.staffSession}.`);
    await context.close();
    console.log('the sales associate replaces a forgotten portal password');
  }

  /* A partner. */
  {
    const context = await browser.newContext();
    const page = await openSignin(context);
    const crewCode = await emailCode(page, { email: CREW });
    await resetWith(page, { email: CREW, password: PASSWORD, code: crewCode });
    const crew = await state(page);
    assert.equal(crew.role, 'contractor', `The partner reset signed in as ${crew.role}: ${JSON.stringify(crew)}`);
    assert.equal(crew.remoteRole, 'contractor', `The server did not report the partner role: ${JSON.stringify(crew)}`);
    await context.close();
    console.log('the partner replaces a forgotten portal password');
  }

  /* A customer, on the customer sign-in page. */
  {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.route('**/api/email**', (route) => route.abort());
    await page.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector('#app .shell, #app .auth-shell', { timeout: 20_000 });
    const signup = await page.evaluate(({ email, password }) => fetch('/api/signup', {
      method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Reset Homeowner', email, password, city: 'Calgary' }),
    }).then((r) => r.json()), { email: CUSTOMER, password: PASSWORD });
    assert.ok(signup.ok, `The test could not create the customer account: ${signup.error || ''}`);
    /* Signup leaves a session cookie; a fresh visitor is what the sign-in page
       needs, so the reset form is the only way in. */
    await page.evaluate(() => fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }).then((r) => r.json()));
    await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForTimeout(1500);
    assert.equal(await page.locator('#app form[data-action="cust-signin"]').count(), 1, `The customer sign-in page did not open: ${(await page.locator('#app').innerText()).slice(0, 300)}`);
    const homeCode = await emailCode(page, { link: 'customer-reset-open', prefix: 'fr', email: CUSTOMER });
    await resetWith(page, { link: 'customer-reset-open', prefix: 'fr', action: 'customer-reset-submit', email: CUSTOMER, password: NEXT, code: homeCode });
    const home = await state(page);
    assert.equal(home.role, 'customer', `The customer reset signed in as ${home.role}.`);
    assert.equal(home.customerSession.toLowerCase(), CUSTOMER, `The customer seat is ${home.customerSession}.`);
    assert.ok(!home.staffSession, 'A customer reset left a staff seat open.');
    console.log('the customer replaces a forgotten portal password');
    /* The replaced password works at the ordinary sign-in box. */
    const signOut = await page.evaluate(() => fetch('/api/logout', { method: 'POST', credentials: 'same-origin' }).then((r) => r.json()));
    assert.ok(signOut.ok, 'The test could not sign the customer out.');
    await page.evaluate((key) => {
      const s = JSON.parse(localStorage.getItem(key) || '{}');
      s.customerSession = '';
      s.auth = { ...(s.auth || {}), signedOut: true };
      s.role = 'customer';
      localStorage.setItem(key, JSON.stringify(s));
    }, KEY);
    await page.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    /* A hash change alone keeps the signed-in state in memory; a reload starts
       the app the way the homeowner would find it. */
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector('#app form[data-action="cust-signin"]', { timeout: 20_000 });
    await page.waitForTimeout(900);
    let signedIn = false;
    for (let attempt = 0; attempt < 3 && !signedIn; attempt += 1) {
      await page.locator('#ci-email').fill(CUSTOMER);
      await page.locator('#ci-password').fill(NEXT);
      await page.locator('form[data-action="cust-signin"] button[type="submit"]').click();
      signedIn = await page.waitForFunction(({ key, email }) => {
        const s = JSON.parse(localStorage.getItem(key) || '{}');
        return String(s.customerSession || '').toLowerCase() === email.toLowerCase();
      }, { key: KEY, email: CUSTOMER }, { timeout: 8_000 }).then(() => true).catch(() => false);
    }
    assert.ok(signedIn, `the customer password did not open the portal: ${(await page.locator('#toasts').innerText().catch(() => ''))}`);
    console.log('the new customer password opens the portal at the ordinary sign-in');
    await context.close();
  }

  /* A wrong code changes nothing. */
  {
    const context = await browser.newContext();
    const page = await openSignin(context);
    const before = await state(page);
    await resetWith(page, { email: SALES, password: NEXT, code: '000000' });
    const refused = await state(page);
    assert.ok(/Reset failed/i.test(refused.toast), `A wrong code was not refused: ${refused.toast}`);
    assert.equal(refused.role, before.role, 'A wrong code changed the open portal.');
    assert.equal(refused.staffSession, before.staffSession, 'A wrong code opened a staff seat.');
    assert.equal(refused.customerSession, before.customerSession, 'A wrong code opened a customer seat.');
    assert.equal(refused.remoteRole, before.remoteRole, 'A wrong code changed the signed-in account.');
    console.log('a wrong reset code changes nothing');
    await context.close();
  }

  console.log(`Password reset check passed on ${TARGET}`);
} finally {
  await browser.close();
  server.kill('SIGTERM');
}
