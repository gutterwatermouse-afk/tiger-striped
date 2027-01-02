// Audit trail that stands up (E10): the written retention rule, the office
// clock, the read log and the office receive stamp.
//
//   node scripts/test-audit-standup.mjs
//
// A pass means: the written rule is public read-only JSON and text; the office
// clock, the read log and recording an open are administrator only; opening the
// screen is recorded once inside two minutes; a new line keeps its event time
// and gains an office receive time; a device save cannot wipe the read log;
// exporting the trail records the export and leaves the rev unchanged; and the
// Audit trail screen shows the clock, the read log and the rule on desktop and
// phone without scrolling sideways.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3195;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-audit-standup-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'Standup2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: `${DIR}/store.json`, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

let ready = false;
for (let i = 0; i < 80 && !ready; i += 1) {
  try { ready = (await fetch(`${LOCAL}api/health`)).ok; } catch {}
  if (!ready) await sleep(250);
}
assert.ok(ready, 'local server did not start');

/* ---------- 1. The written rule is public and read-only ---------- */

const ruleRes = await fetch(`${LOCAL}api/audit/retention`);
assert.equal(ruleRes.status, 200, `GET /api/audit/retention answered ${ruleRes.status} signed out`);
const rule = await ruleRes.json();
assert.equal(rule.ok, true, 'the rule did not say ok');
assert.equal(rule.version, '1', 'the rule version is not 1');
assert.equal(rule.updated, '2027-01-01', `the rule updated date is ${rule.updated}`);
assert.equal(Number(rule.keepMonths), 24, 'the rule should keep 24 months');
assert.equal(Number(rule.readLogKeep), 200, 'the read log should keep 200 reads');
assert.ok(Array.isArray(rule.facts) && rule.facts.length >= 7, 'the rule should list its promises');
const ids = rule.facts.map((fact) => fact.id);
for (const id of ['keep', 'archive', 'append-only', 'chain', 'office-time', 'read-log', 'export', 'limit']) {
  assert.ok(ids.includes(id), `the rule is missing the ${id} promise`);
}
assert.ok(rule.facts.some((fact) => /24 months/i.test(fact.text)), 'the rule does not state the 24-month keep');
assert.ok(rule.facts.some((fact) => /archive/i.test(fact.text)), 'the rule does not name the archive before removal');
assert.ok(rule.facts.some((fact) => /last 200 reads/i.test(fact.text)), 'the rule does not state the read log limit');
assert.ok(/TIGER STRIPED - AUDIT TRAIL RETENTION AND READ RULE/i.test(rule.text), 'the rule text has no heading');

const txtRes = await fetch(`${LOCAL}api/audit/retention.txt`);
assert.equal(txtRes.status, 200, `GET /api/audit/retention.txt answered ${txtRes.status}`);
assert.match(txtRes.headers.get('content-type') || '', /text\/plain/, 'the rule download is not plain text');
assert.match(txtRes.headers.get('content-disposition') || '', /attachment; filename="tiger-striped-audit-retention-2027-01-01\.txt"/, 'the rule download has no file name');
const txt = await txtRes.text();
assert.ok(txt.includes('24 months') && txt.includes('last 200 reads'), 'the rule text is missing key terms');
assert.ok(!/password|secret|apikey/i.test(txt), 'the rule text should not mention secrets');
console.log('the written retention rule is public JSON and text');

/* ---------- 2. The clock, the read log and the open are admin only ---------- */

for (const [path, method] of [['/audit/clock', 'GET'], ['/audit/reads', 'GET'], ['/audit/opened', 'POST']]) {
  const res = await fetch(`${LOCAL}api${path}`, { method, headers: { 'content-type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
  assert.equal(res.status, 403, `${method} /api${path} should be turned away signed out, answered ${res.status}`);
}
console.log('the clock, the read log and the open are turned away signed out');

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: PASSWORD }),
});
assert.equal(login.status, 200, `owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
assert.ok(cookie.includes('='), 'the sign-in left no session cookie');
const call = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
const readState = async () => (await call('/state')).json();
const before = await readState();
const revBefore = Number(before.rev) || 0;
assert.ok(Number.isFinite(revBefore), 'the office sends no rev');
console.log(`the office starts at rev ${revBefore}`);

/* ---------- 3. The office clock answers with office time ---------- */

const clockRes = await call('/audit/clock');
assert.equal(clockRes.status, 200, `the office clock answered ${clockRes.status}`);
const clock = await clockRes.json();
assert.equal(clock.ok, true, 'the office clock did not say ok');
assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(String(clock.at || '')), `the office clock sends no ISO time: ${clock.at}`);
assert.ok(Math.abs(Date.now() - Date.parse(clock.at)) < 60000, 'the office clock is more than a minute from this test clock');
assert.equal(clock.timeZone, 'America/Edmonton', `the office clock time zone is ${clock.timeZone}`);
assert.equal(Number(clock.toleranceMs), 120000, 'the office clock should warn past two minutes');
console.log(`the office clock answers ${clock.at} (${clock.timeZone})`);

/* ---------- 4. Opening the screen is recorded once ---------- */

const none = await (await call('/audit/reads')).json();
assert.equal(none.ok, true, 'the read log did not say ok');
assert.equal(none.count, 0, `a fresh office should have no reads, got ${none.count}`);

const opened = await (await call('/audit/opened', { method: 'POST', body: '{}' })).json();
assert.equal(opened.ok, true, 'recording the open did not say ok');
assert.equal(opened.recorded, true, 'the first open was not recorded');
assert.equal(opened.reads.length, 1, 'the read log should hold one read after the first open');
assert.equal(opened.reads[0].action, 'Trail opened', 'the read action is wrong');
assert.equal(opened.reads[0].byEmail, OWNER, 'the read did not name the reader');
assert.equal(opened.reads[0].role, 'admin', 'the read did not name the role');
assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(String(opened.reads[0].at || '')), 'the read has no office time');

const again = await (await call('/audit/opened', { method: 'POST', body: '{}' })).json();
assert.equal(again.recorded, false, 'a second open inside two minutes should count once');
assert.equal(again.reads.length, 1, 'the second open added a read inside two minutes');
console.log('the read log records an open once inside two minutes');

const afterReads = await readState();
assert.equal(Number(afterReads.rev), revBefore, 'reading the clock or the read log should not change the office rev');

/* ---------- 5. A new line keeps its event time and gains office time ---------- */

const eventAt = '2026-06-01T10:11:12.000Z';
const seedLine = {
  id: 'AUD-STANDUP-1',
  ref: 'AUD-STANDUP-1',
  at: eventAt,
  actor: 'Standup Test',
  actorEmail: OWNER,
  actorRole: 'admin',
  action: 'Standup line',
  subject: 'Audit trail standup check',
  outcome: 'Line written with an old event time',
};
const forSave = await readState();
forSave.data.audit = [seedLine, ...(Array.isArray(forSave.data.audit) ? forSave.data.audit : [])];
const savedRes = await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: forSave.rev, data: forSave.data }) });
assert.equal(savedRes.status, 200, `the save answered ${savedRes.status}`);
const rowsBody = await (await call('/rows?collection=audit&limit=500')).json();
const stored = (Array.isArray(rowsBody.rows) ? rowsBody.rows : []).find((row) => row && row.id === 'AUD-STANDUP-1');
assert.ok(stored, 'the saved audit line was not stored');
assert.equal(stored.at, eventAt, `the event time changed: ${stored.at}`);
assert.ok(stored.officeAt, 'the saved audit line has no office receive time');
assert.ok(Math.abs(Date.now() - Date.parse(stored.officeAt)) < 120000, `the office receive time is not near now: ${stored.officeAt}`);
assert.ok(stored.hash && stored.prev !== undefined, 'the saved line is not sealed');

const verifyRes = await call('/audit/verify');
assert.equal(verifyRes.status, 200, `the trail check answered ${verifyRes.status}`);
const verified = await verifyRes.json();
assert.equal(verified.ok, true, `the trail check failed: ${verified.why || ''} ${verified.firstBad || ''}`);
console.log('a new line keeps its event time and gains an office receive time; the trail verifies');

/* ---------- 6. A device save cannot wipe the read log ---------- */

const wiped = await readState();
delete wiped.data.auditReads;
const wipedRes = await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: wiped.rev, data: wiped.data }) });
assert.equal(wipedRes.status, 200, `the save without the read log answered ${wipedRes.status}`);
const keptReads = await (await call('/audit/reads')).json();
assert.equal(keptReads.count, 1, `the device save wiped the read log: ${keptReads.count}`);
console.log('a device save cannot wipe the read log');

/* ---------- 7. Exporting the trail is recorded and leaves the rev unchanged ---------- */

const revBeforeExport = Number((await readState()).rev);
const trailRes = await call('/audit/trail');
assert.equal(trailRes.status, 200, `the trail export answered ${trailRes.status}`);
const csv = await trailRes.text();
assert.ok(csv.includes('AUD-STANDUP-1'), 'the exported trail is missing the standup line');
const readsAfterExport = await (await call('/audit/reads')).json();
assert.ok(readsAfterExport.reads.some((r) => r.action === 'Trail exported' && r.byEmail === OWNER), 'the export was not recorded in the read log');
const revAfterExport = Number((await readState()).rev);
assert.equal(revAfterExport, revBeforeExport, 'exporting the trail should not change the office rev');
console.log('the export is recorded in the read log and leaves the rev unchanged');

/* ---------- 8. The screen shows the clock, the read log and the rule ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash !== '#/signin', null, { timeout: 25000 });
  await page.evaluate(() => localStorage.setItem('tsf-install-dismissed-at', String(Date.now())));
  await page.waitForSelector('[data-action="tour-dismiss"]', { timeout: 8000 }).catch(() => null);
  await page.evaluate(() => document.querySelector('[data-action="tour-dismiss"]')?.click()).catch(() => null);
  await page.waitForTimeout(800);
  await page.goto(`${LOCAL}#/audit`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#audit-clock', { timeout: 20000 });
  await page.waitForSelector('#audit-retention [data-policy-fact]', { timeout: 20000 });
  await page.waitForSelector('#audit-reads [data-audit-read]', { timeout: 20000 });
  await page.waitForFunction(() => {
    const el = document.querySelector('#audit-clock .stat .v');
    return el && el.textContent.trim() && el.textContent.trim() !== '\u2014';
  }, null, { timeout: 20000 });

  const facts = await page.locator('#audit-retention [data-policy-fact]').count();
  assert.ok(facts >= 7, `the rule card should list every promise, found ${facts}`);
  const clockText = await page.locator('#audit-clock').innerText();
  assert.ok(/Office time/i.test(clockText) && /America\/Edmonton/i.test(clockText), `the clock card is missing its office time: ${clockText}`);
  assert.ok(/Matched|Device clock off/i.test(clockText), 'the clock card does not compare the device clock');
  const readsText = await page.locator('#audit-reads').innerText();
  assert.ok(/Trail opened/i.test(readsText) && /Trail exported/i.test(readsText), `the read log card is missing its reads: ${readsText.slice(0, 300)}`);
  assert.ok(/last 200 reads/i.test(readsText), 'the read log card does not state its limit');
  const ruleText = await page.locator('#audit-retention').innerText();
  assert.ok(/24 months/i.test(ruleText) && /archive/i.test(ruleText), 'the rule card is missing the keep or the archive');
  assert.equal(await page.locator('#audit-retention-download').getAttribute('href'), '/api/audit/retention.txt', 'the rule download link is wrong');
  const pageText = await page.locator('#app').innerText();
  assert.ok(/Office received/i.test(pageText), 'the audit rows do not show the office receive time');

  const overDesktop = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overDesktop <= 1, `the audit standup cards scroll ${overDesktop}px sideways on desktop`);
  await page.screenshot({ path: 'files/tb965-audit-standup-desktop.png' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(400);
  const overPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overPhone <= 1, `the audit standup cards scroll ${overPhone}px sideways on a phone`);
  await page.screenshot({ path: 'files/tb965-audit-standup-phone.png' });
  console.log('the Audit trail screen shows the office clock, the read log and the written rule on desktop and phone');

  /* The Security page carries the rule download for a signed-out visitor. */
  await page.goto(`${LOCAL}#/security`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('a[href="/api/audit/retention.txt"]', { state: 'attached', timeout: 20000 });
  assert.ok(await page.locator('a[href="/api/audit/retention.txt"]').count(), 'the Security page has no link to the retention rule');
  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
}
stop();
console.log('audit standup passed: written rule, office clock, read log, receive stamp, device-save guard, rev unchanged, screen fits');
process.exit(0);
