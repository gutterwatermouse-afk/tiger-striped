// Load more: a list with more than one page comes in a page at a time, and the
// button says how much of the list is here.
//
// It failed on tb615, because the first save after the office opened read every
// page of the customer list. tb616 makes a save carry only the rows this device
// edited, so the button stays and the rest of the list waits on the server.
//
//   node scripts/test-load-more.mjs
//
// The test starts the real app (the laptop server), saves an office with 450
// customers — more than one page several times over — then opens the customer
// book in a real browser. A pass means:
//
//   1. the book opens on 100 customers of 450, and the button says so;
//   2. a customer from further down the list is not on the device yet;
//   3. pressing Load more brings the next 200, and the button says 300 of 450;
//   4. the customer that was missing is now on the screen;
//   5. a second press brings the last 150, the button goes away, and the last
//      customer is on the screen.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3438;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-load-more-${process.pid}`;
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'LoadMore2026!';
const KEY = 'tsf-viking-demo-v1';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

/* ---------- The office: 450 customers, one page at a time ---------- */

const login = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PW }) });
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const api = (route, options = {}) => fetch(`${LOCAL}api${route}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });

const before = await (await api('/state')).json();
const workspace = {
  /* An office that is already on this app's epoch is not blanked when the page
     reads it: without these two, the browser drops the company data it reads. */
  cleanSlate: true,
  resetEpoch: '2026-11-21-zero-4',
  customers: Array.from({ length: 450 }, (unused, at) => ({ id: `CUS-${String(at + 1).padStart(3, '0')}`, name: `Customer ${at + 1}`, email: `customer${at + 1}@example.com`, city: 'Edmonton' })),
  invoices: [],
  roofing: { workOrders: [] },
  settings: { brand: 'Tiger' },
};
const saved = await api('/state', { method: 'PUT', body: JSON.stringify({ data: workspace, baseRev: before.rev }) });
assert.equal(saved.status, 200, `the office save answered ${saved.status}: ${await saved.text()}`);

/* ---------- The browser: the customer book, one page, then Load more ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  const [name, value] = cookie.split('=');
  await context.addCookies([{ name, value, domain: '127.0.0.1', path: '/', httpOnly: true, sameSite: 'Lax' }]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));



  await page.goto(LOCAL, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.evaluate(async (key) => {
    const state = JSON.parse(localStorage.getItem(key)) || {};
    state.resetEpoch = '2026-11-21-zero-4';
    state.role = 'admin';
    state.alerts = [];
    state.ownerEmail = 'gutterwatermouse@gmail.com';
    state.auth = { ...(state.auth || {}), onboarded: true, signedOut: false, loginDue: false, email: 'gutterwatermouse@gmail.com' };
    state.profile = { ...(state.profile || {}), email: 'gutterwatermouse@gmail.com', name: 'Owner Account' };
    localStorage.setItem(key, JSON.stringify(state));
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });

  await page.evaluate(() => { location.hash = '#/sales-customers'; });
  const button = page.locator('#app [data-action="rows-more"][data-id="customers"]');
  await button.waitFor({ timeout: 25_000 });
  let text = await page.locator('#app').innerText();
  const firstLabel = (await button.innerText()).replace(/\s+/g, ' ').trim();
  assert.match(firstLabel, /100 of 450/i, `the button says "${firstLabel}", not 100 of 450`);
  assert.ok(text.includes('Customer 100'), 'the first page is missing its hundredth customer');
  assert.ok(!text.includes('Customer 101'), 'the book shows a customer from the page that has not been asked for');
  console.log(`the customer book opens on ${firstLabel.replace(/^Load more\s*/i, '')}`);

  await button.click();
  await page.waitForFunction(
    () => /300 of 450/.test(document.querySelector('#app [data-action="rows-more"][data-id="customers"]')?.textContent || ''),
    null,
    { timeout: 25_000 },
  );
  text = await page.locator('#app').innerText();
  assert.ok(text.includes('Customer 300'), 'the second page is missing its last customer');
  assert.ok(!text.includes('Customer 301'), 'the book jumped past the page that was asked for');
  console.log('the first press brings 200 more, and the button says 300 of 450');

  await page.locator('#app [data-action="rows-more"][data-id="customers"]').click();
  await page.waitForFunction(
    () => !document.querySelector('#app [data-action="rows-more"][data-id="customers"]'),
    null,
    { timeout: 25_000 },
  );
  text = await page.locator('#app').innerText();
  assert.ok(text.includes('Customer 450'), 'the last press did not bring the last customer');
  assert.equal(await page.locator('#app [data-action="rows-more"][data-id="customers"]').count(), 0, 'the button stayed after the whole list arrived');
  console.log('the second press brings the last 150, and the button goes away');

  assert.deepEqual(errors, [], `the page reported ${errors.join(' | ')}`);
  await page.screenshot({ path: 'files/load-more-tb615.png' });
} finally {
  await browser.close();
}

server.kill('SIGKILL');
await sleep(200);
stop();
console.log('load more passed: one page at a time, with the count, until the whole list is here');
