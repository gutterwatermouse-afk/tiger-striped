// The phone gap: no long-lived copy of a staff password on a device.
//
//   node scripts/test-phone-gap.mjs
//
// A pass means: a password the office sets is never written to the device, a
// person's own sign-in writes a pass that lasts seven days, a pass older than
// seven days is refused and thrown away, clearing the device copy clears the
// passes, and a real staff sign-in with the office writes the pass.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3160;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-phone-gap-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'PhoneGap2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  /* ---------- 1. The rules of the pass, run against the real module ---------- */

  const lab = await browser.newContext();
  const page = await lab.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}health.txt`, { waitUntil: 'domcontentloaded' }).catch(() => null);
  /* The module is a plain script, so loading it gives the page its real functions. */
  await page.addScriptTag({ content: readFileSync('src/js/credentials.js', 'utf8') });
  await page.evaluate(() => {
    localStorage.removeItem('tsf-local-credentials-v1');
    window.__given = [];
    window.setStaffPassword = async (email, password, extra) => {
      window.__given.push({ email, password, extra });
      return { ok: true };
    };
    window.get = () => ({ role: 'admin' });
  });

  const officeSet = await page.evaluate(async () => {
    await rememberPassword('staff.gap@tigerstriped.ca', 'StaffPass2026!', { keep: false, name: 'Staff Gap', role: 'sales' });
    const held = JSON.parse(localStorage.getItem('tsf-local-credentials-v1') || '{}');
    return { onDevice: Boolean(held['staff.gap@tigerstriped.ca']), given: window.__given };
  });
  assert.equal(officeSet.onDevice, false, 'a password the office sets was written to the device');
  assert.equal(officeSet.given.length, 1, 'the password was not sent to the office');
  assert.equal(officeSet.given[0].email, 'staff.gap@tigerstriped.ca', 'the office was given another address');
  assert.equal(officeSet.given[0].extra.role, 'sales', 'the office was not told the role');
  console.log('a password the office sets goes to the office, never to the device');

  const ownSignIn = await page.evaluate(async () => {
    await rememberPassword('staff.gap@tigerstriped.ca', 'StaffPass2026!');
    return {
      left: offlinePassLeft('staff.gap@tigerstriped.ca'),
      opens: await verifyPassword('staff.gap@tigerstriped.ca', 'StaffPass2026!'),
      wrong: await verifyPassword('staff.gap@tigerstriped.ca', 'WrongPass2026!'),
    };
  });
  assert.equal(ownSignIn.left, 7, `a fresh pass lasts ${ownSignIn.left} days, not seven`);
  assert.equal(ownSignIn.opens, true, 'a fresh pass does not open the door');
  assert.equal(ownSignIn.wrong, false, 'a wrong password opened the door');
  console.log('a person\'s own sign-in writes a seven-day pass, and a wrong password stays out');

  const stale = await page.evaluate(async () => {
    const held = JSON.parse(localStorage.getItem('tsf-local-credentials-v1') || '{}');
    held['staff.gap@tigerstriped.ca'].updatedAt = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    localStorage.setItem('tsf-local-credentials-v1', JSON.stringify(held));
    const left = offlinePassLeft('staff.gap@tigerstriped.ca');
    const opens = await verifyPassword('staff.gap@tigerstriped.ca', 'StaffPass2026!');
    const now = JSON.parse(localStorage.getItem('tsf-local-credentials-v1') || '{}');
    return { left, opens, stillThere: Boolean(now['staff.gap@tigerstriped.ca']) };
  });
  assert.equal(stale.left, 0, `a thirty-day-old pass still shows ${stale.left} days`);
  assert.equal(stale.opens, false, 'a thirty-day-old pass opened the door');
  assert.equal(stale.stillThere, false, 'the run-out pass was left on the device');
  console.log('a pass older than seven days is refused, and thrown away');

  const cleared = await page.evaluate(async () => {
    await rememberPassword('staff.gap@tigerstriped.ca', 'StaffPass2026!');
    forgetAllPasswords();
    return Object.keys(JSON.parse(localStorage.getItem('tsf-local-credentials-v1') || '{}')).length;
  });
  assert.equal(cleared, 0, `clearing the device copy left ${cleared} pass(es) behind`);
  console.log('clearing the device copy clears the passes');

  /* ---------- 2. A real sign-in with the office writes the pass ---------- */

  const login = await fetch(`${LOCAL}api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: OWNER, password: OWNER_PW }),
  });
  assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
  const ownerCookie = (login.headers.get('set-cookie') || '').split(';')[0];
  const state = await (await fetch(`${LOCAL}api/state`, { headers: { cookie: ownerCookie } })).json();
  const data = state.data;
  data.staffAccounts = [...(Array.isArray(data.staffAccounts) ? data.staffAccounts : []), { id: 'STAFF-G2', email: 'crew.gap@tigerstriped.ca', role: 'worker', name: 'Crew Gap', company: 'Tiger Striped', crew: 'Crew A', created: '2026-12-01', status: 'active' }];
  const saved = await fetch(`${LOCAL}api/state`, { method: 'PUT', headers: { cookie: ownerCookie, 'content-type': 'application/json' }, body: JSON.stringify({ baseRev: state.rev, data }) });
  assert.equal(saved.status, 200, `the save answered ${saved.status}`);

  const given = await fetch(`${LOCAL}api/team/password`, { method: 'POST', headers: { cookie: ownerCookie, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'crew.gap@tigerstriped.ca', password: 'CrewGap2026!' }) });
  assert.equal(given.status, 200, `the office did not take the crew password: ${given.status}`);

  const phone = await (await browser.newContext()).newPage();
  phone.on('pageerror', (err) => errors.push(err.message));
  await phone.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await phone.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await phone.fill('#si-email', 'crew.gap@tigerstriped.ca');
  await phone.fill('#si-password', 'CrewGap2026!');
  await phone.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await phone.waitForTimeout(4000);
  const landed = await phone.evaluate(() => location.hash);
  assert.equal(landed, '#/crew', `the crew sign-in landed on ${landed}`);
  const pass = await phone.evaluate(() => {
    const held = JSON.parse(localStorage.getItem('tsf-local-credentials-v1') || '{}');
    const entry = held['crew.gap@tigerstriped.ca'];
    if (!entry || !entry.updatedAt) return null;
    const left = 7 * 24 * 60 * 60 * 1000 - (Date.now() - Date.parse(entry.updatedAt));
    return left > 0 ? Math.ceil(left / (24 * 60 * 60 * 1000)) : 0;
  });
  assert.ok(pass !== null, 'a sign-in with the office wrote no pass on the device');
  assert.ok(pass >= 6 && pass <= 7, `the pass lasts ${pass} days, not seven`);
  console.log(`a sign-in with the office writes a ${pass}-day pass on the device`);

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('phone gap passed: no long-lived password copy, a seven-day pass, an old pass refused, clearing works');
