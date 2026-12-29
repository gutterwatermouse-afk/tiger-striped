// The sales and crew doors: the office checks the password, not the device.
//
//   node scripts/test-staff-doors.mjs
//
// A pass means: the password the app used to know by itself no longer opens
// anything, a sales associate and a crew member sign in with the password the
// office set, a fresh device with nothing saved signs in the same way, a wrong
// password is refused and the device copy does not rescue it, wrong tries are
// counted, and the two-factor rule meets them at the door.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3137;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-staff-doors-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'StaffDoors2026!';
const SALES = { email: 'sales.door@tigerstriped.ca', name: 'Dana Sales', password: 'SalesDoor2026!' };
const CREW = { email: 'crew.door@tigerstriped.ca', name: 'Casey Crew', password: 'CrewDoor2026!' };

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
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

const post = (path, body, cookie) => fetch(`${LOCAL}api${path}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
  body: JSON.stringify(body),
});

const owner = await post('/login', { email: OWNER, password: OWNER_PW });
assert.equal(owner.status, 200, `the owner sign-in answered ${owner.status}`);
const ownerCookie = (owner.headers.get('set-cookie') || '').split(';')[0];

/* The office hires a sales associate and a crew member, as the app does. */
const read = await fetch(`${LOCAL}api/state`, { headers: { cookie: ownerCookie } });
const state = await read.json();
const data = state.data;
data.staffAccounts = [
  ...(Array.isArray(data.staffAccounts) ? data.staffAccounts : []),
  { id: 'STAFF-S1', email: SALES.email, role: 'sales', name: SALES.name, company: 'Tiger Striped', created: '2026-12-01', status: 'active' },
  { id: 'STAFF-W1', email: CREW.email, role: 'worker', name: CREW.name, crew: 'Crew A', refId: 'P-1', company: 'Tiger Striped', created: '2026-12-01', status: 'active' },
];
const saved = await fetch(`${LOCAL}api/state`, { method: 'PUT', headers: { cookie: ownerCookie, 'content-type': 'application/json' }, body: JSON.stringify({ baseRev: state.rev, data }) });
assert.equal(saved.status, 200, `the save answered ${saved.status}`);

/* ---------- 1. The password the app used to know by itself opens nothing ---------- */

const oldDoor = await post('/login', { email: SALES.email, password: 'TigerStripe!2026' });
assert.ok(oldDoor.status === 401 || oldDoor.status === 404, `the old fixed password was answered ${oldDoor.status}, not refused`);
console.log('the password the app used to know by itself no longer opens a staff door');

/* ---------- 2. The office sets the password, and it works ---------- */

for (const person of [SALES, CREW]) {
  const set = await post('/team/password', { email: person.email, password: person.password }, ownerCookie);
  assert.equal(set.status, 200, `setting ${person.email}'s password answered ${set.status}`);
}
const salesIn = await post('/login', { email: SALES.email, password: SALES.password });
assert.equal(salesIn.status, 200, `the sales sign-in answered ${salesIn.status}`);
const salesBody = await salesIn.json();
assert.equal(salesBody.person.role, 'sales', `the sales account came back as ${salesBody.person.role}`);
const crewIn = await post('/login', { email: CREW.email, password: CREW.password });
assert.equal(crewIn.status, 200, `the crew sign-in answered ${crewIn.status}`);
assert.equal((await crewIn.json()).person.role, 'worker', 'the crew account did not come back as crew');
console.log('the office holds the staff passwords, and both doors open with them');

/* ---------- 3. A fresh device signs in the same way ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const fresh = await browser.newContext();
  const page = await fresh.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));

  const signIn = async (email, password) => {
    await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
    await page.fill('#si-email', email);
    await page.fill('#si-password', password);
    await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
    await page.waitForTimeout(2500);
    return page.evaluate(() => ({ hash: location.hash, text: document.querySelector('#app')?.innerText || '' }));
  };

  const salesView = await signIn(SALES.email, SALES.password);
  assert.equal(salesView.hash, '#/welcome', `a fresh device put sales on ${salesView.hash}`);
  console.log('a fresh device with nothing saved signs a sales associate in');

  /* A wrong password is refused, and the device copy does not rescue it. */
  const wrong = await signIn(SALES.email, 'NotThePassword2026!');
  assert.notEqual(wrong.hash, '#/welcome', 'a wrong password still reached the office');
  assert.ok(/password|sign-in failed|does not match/i.test(wrong.text), 'a wrong password said nothing');
  console.log('a wrong password is refused by the office, and the device copy does not rescue it');

  /* The crew member lands on the crew screen. */
  const crewView = await signIn(CREW.email, CREW.password);
  assert.equal(crewView.hash, '#/crew', `a crew sign-in put the crew member on ${crewView.hash}`);
  console.log('a crew member signs in at the same door and lands on the crew screen');

  /* ---------- 4. Wrong tries are counted ---------- */

  for (let i = 0; i < 5; i += 1) await post('/login', { email: SALES.email, password: `Wrong${i}Password2026!` });
  const rested = await post('/login', { email: SALES.email, password: SALES.password });
  assert.equal(rested.status, 429, `after five wrong tries the office answered ${rested.status}, not a rest`);
  console.log('five wrong tries put the door to rest for a quarter of an hour');

  /* ---------- 5. The two-factor rule meets them at the door ---------- */

  const rule = await post('/security', { requireTwoFactor: true }, ownerCookie);
  assert.equal(rule.status, 200, `the office switch answered ${rule.status}`);
  const gated = await post('/login', { email: CREW.email, password: CREW.password });
  const gatedBody = await gated.json();
  assert.equal(gatedBody.twoFactorRequired, true, 'the two-factor rule did not meet the crew member at the door');
  console.log('the two-factor rule meets a staff sign-in at the door');

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('staff doors passed: office-checked passwords, any device, wrong tries counted, two-factor at the door');
