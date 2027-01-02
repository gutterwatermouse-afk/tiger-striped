// Freezing the trail: once sealed, a save cannot change or remove a line.
//
//   node scripts/test-audit-freeze.mjs
//
// A pass means: the first save seals the office by itself, only an administrator
// can freeze it again, a second owner freeze is refused, a
// changed frozen line is put back, a removed frozen line comes back, the check
// says the trail is frozen, the public status page says the record is whole and
// sealed without naming anyone, the monitor says it too, and the screen shows
// the seal and drops the button.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3169;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-freeze-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Freeze2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: `${DIR}/store.json`, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}api/health`)).ok) break; } catch {}
  await sleep(250);
}

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: OWNER_PW }),
});
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const call = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
const read = async () => (await call('/state')).json();
const save = async (state, data, extra = {}) => call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data, ...extra }) });
const line = (n) => ({
  id: `AUD-FREEZE-${n}`,
  ref: `AUD-FREEZE-${n}`,
  at: new Date(Date.now() - (10 - n) * 1000).toISOString(),
  actor: 'Freeze Test',
  actorEmail: OWNER,
  actorRole: 'admin',
  action: `Freeze line ${n}`,
  subject: 'Seal check',
  outcome: `Line ${n} written by the test`,
});

/* Three lines, written through a save, so they are sealed like a real one. */
const seedState = await read();
const seedData = seedState.data;
seedData.audit = [line(3), line(2), line(1), ...(Array.isArray(seedData.audit) ? seedData.audit : [])];
const seeded = await save(seedState, seedData);
assert.equal(seeded.status, 200, `the seed save answered ${seeded.status}`);

/* The first save seals the office by itself, before anyone presses the button. */
const auto = await call('/audit/freeze');
const autoSeal = (await auto.json()).frozen;
assert.ok(autoSeal && autoSeal.at, 'the first save left the office unsealed');
assert.equal(autoSeal.auto, true, 'the first seal is not marked automatic');
assert.equal(autoSeal.by, 'the office', `the automatic seal names ${autoSeal.by}`);
assert.ok(Number(autoSeal.lines) >= 3, `the automatic seal counts ${autoSeal.lines} lines`);
console.log(`the first save sealed the office by itself: ${autoSeal.lines} lines`);

/* ---------- 1. Only an administrator ---------- */

const closed = await fetch(`${LOCAL}api/audit/freeze`, { method: 'POST' });
assert.equal(closed.status, 403, `a signed-out freeze answered ${closed.status}`);
const closedRead = await fetch(`${LOCAL}api/audit/freeze`);
assert.equal(closedRead.status, 403, `a signed-out seal read answered ${closedRead.status}`);
console.log('a signed-out freeze and seal read are turned away');

/* ---------- 2. The freeze ---------- */

const frozen = await call('/audit/freeze', { method: 'POST' });
assert.equal(frozen.status, 200, `the freeze answered ${frozen.status}`);
const seal = (await frozen.json()).frozen;
assert.ok(seal && seal.at, 'the freeze gave no seal');
assert.ok(Number(seal.lines) >= 3, `the seal counts ${seal.lines} lines`);
assert.ok(/^[0-9a-f]{64}$/.test(String(seal.lastHash)), `the seal holds no fingerprint: ${seal.lastHash}`);
assert.equal(seal.auto, false, 'the owner freeze left the seal marked automatic');
assert.equal(seal.by, OWNER, `the owner freeze names ${seal.by}`);
console.log(`the owner's freeze replaced it: ${seal.lines} lines, sealed at ${seal.at}`);

const again = await call('/audit/freeze', { method: 'POST' });
assert.equal(again.status, 409, `a second freeze answered ${again.status}`);
console.log('a second freeze is refused');

/* ---------- 3. A frozen line cannot be changed ---------- */

const changedState = await read();
const changedData = changedState.data;
changedData.audit = changedData.audit.map((row) => (row.id === 'AUD-FREEZE-2' ? { ...row, outcome: 'Changed after the seal' } : row));
const changedSave = await save(changedState, changedData);
assert.equal(changedSave.status, 200, `the change save answered ${changedSave.status}`);
const afterChange = await read();
const line2 = (afterChange.data.audit || []).find((row) => row.id === 'AUD-FREEZE-2');
assert.ok(line2, 'the frozen line is gone after a change');
assert.equal(line2.outcome, 'Line 2 written by the test', `the frozen line now reads "${line2.outcome}"`);
console.log('a changed frozen line is put back as it was sealed');

/* ---------- 4. A frozen line cannot be removed, even by name ---------- */

const removedState = await read();
const removedData = removedState.data;
removedData.audit = removedData.audit.filter((row) => row.id !== 'AUD-FREEZE-1');
const removedSave = await save(removedState, removedData, { removed: ['audit/AUD-FREEZE-1'] });
assert.equal(removedSave.status, 200, `the removal save answered ${removedSave.status}`);
const afterRemoval = await read();
assert.ok((afterRemoval.data.audit || []).some((row) => row.id === 'AUD-FREEZE-1'), 'a frozen line was removed by name');
console.log('a removed frozen line comes back');

/* ---------- 5. The check says it is frozen and sound ---------- */

const check = await (await call('/audit/verify')).json();
assert.equal(check.ok, true, `the check on a frozen trail said: ${JSON.stringify({ ok: check.ok, why: check.why })}`);
assert.ok(check.frozen && check.frozen.at, 'the check does not say the trail is frozen');
console.log('the check reads sound, and says the trail is frozen');

/* ---------- 6. The public status page says the record is whole, and names nobody ---------- */

const status = await (await fetch(`${LOCAL}api/status`)).json();
assert.equal(status.checks.length, 4, `the status page shows ${status.checks.length} checks`);
const trailCheck = status.checks.find((row) => row.key === 'trail');
assert.ok(trailCheck, 'the status page has no check for the record of changes');
assert.equal(trailCheck.state, 'ok', `the record check reads ${trailCheck.state}: ${trailCheck.detail}`);
assert.ok(/Sealed on/.test(trailCheck.detail), `the record check does not say it is sealed: ${trailCheck.detail}`);
const publicText = JSON.stringify(status);
assert.ok(!publicText.includes(OWNER), 'the public status page holds the owner email');
assert.ok(!publicText.includes('Freeze Test'), 'the public status page holds an actor name');
assert.ok(!publicText.includes('AUD-FREEZE'), 'the public status page holds a trail reference');
console.log(`the status page reads: ${trailCheck.label} — ${trailCheck.detail}`);

/* ---------- 7. The monitor says it too ---------- */

const monitor = await (await call('/monitor')).json();
const monitorTrail = (monitor.checks || []).find((row) => row.key === 'audit');
assert.ok(monitorTrail, 'the monitor has no audit check');
assert.ok(/Sealed on/.test(monitorTrail.detail), `the monitor does not say the trail is sealed: ${monitorTrail.detail}`);
console.log('the monitor says the trail is sealed');

/* ---------- 8. The screen ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });

  await page.goto(`${LOCAL}#/audit`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#audit-seal', { timeout: 20_000 });
  await page.waitForFunction(() => /Sealed/i.test(document.querySelector('#audit-seal')?.innerText || ''), null, { timeout: 20_000 });
  const sealText = await page.evaluate(() => document.querySelector('#audit-seal').innerText.replace(/\s+/g, ' '));
  assert.ok(/Sealed/.test(sealText), `the screen does not show the seal: ${sealText}`);
  assert.ok(!(await page.evaluate(() => Boolean(document.querySelector('[data-action="freeze-audit"]')))), 'the screen still offers Freeze on a frozen trail');
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  console.log('the screen shows the seal and drops the button');
} finally {
  await browser.close();
  stop();
}
console.log('audit freeze passed: admin only, sealed once, frozen lines cannot change or be removed, public and monitor say so');
