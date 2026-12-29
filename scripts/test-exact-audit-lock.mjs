// The audit line is a real office-side lock, so two phones cannot save the same
// audit line twice.
//
//   node scripts/test-exact-audit-lock.mjs
//
// An audit line recorded on two phones from the same office state is given the
// same next reference number (AUD-1043 on both). Two phones that logged the same
// action kept two lines under the same reference, so the trail showed the action
// twice. The office now takes the lock inside the save that writes its own
// record: a new line with the same reference and the same words, actor and role
// as one the office already holds under another id is refused, and the save
// answers with the line it kept.
//
// This check runs three parts:
//   1. A second phone's late save arrives after the first phone's line, with a
//      different id for the same reference and words. The office refuses the
//      second copy. A different line under the same reference, the same words
//      under another reference, and a line with no reference all stand.
//   2. Two saves for one new line go to the office at the same moment. The
//      office keeps one line, and the other phone is told its copy was refused.
//   2b. A correction that moves a line onto a reference and words the office
//      already holds is refused, and the office keeps its own copy.
//   3. A real browser saves a record through Admin edit, Other records, which
//      also records an audit line. While its save is held on the way, another
//      phone records the same line. The office keeps one line, leaves the
//      refused line out of the hash chain, the trail check still passes, and
//      the browser drops its own line, takes the office's line, and shows
//      "Audit line saved on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3519;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-audit-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactAuditLock26!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
server.stdout.on('data', (chunk) => { log += String(chunk); });
server.stderr.on('data', (chunk) => { log += String(chunk); });
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try { if ((await fetch(`${LOCAL}api/health`)).ok) break; } catch {}
  await sleep(250);
}

const line = (id, ref, action, extra = {}) => ({
  id,
  ref,
  at: '2026-12-17T10:00:00.000Z',
  actor: 'Owner Account',
  actorEmail: OWNER,
  actorRole: 'admin',
  action,
  subject: 'Exact lock audit subject',
  outcome: 'Exact lock audit outcome',
  ...extra,
});
const nameOf = (ref, action, subject = 'Exact lock audit subject', outcome = 'Exact lock audit outcome', actor = 'Owner Account', actorEmail = OWNER, actorRole = 'admin') => {
  const w = (v) => String(v || '').trim().replace(/\s+/g, ' ').toLowerCase();
  return `audit|${w(ref)}|${w(action)}|${w(subject)}|${w(outcome)}|${w(actor)}|${String(actorEmail || '').trim().toLowerCase()}|${String(actorRole || '').trim().toLowerCase()}`;
};

const login = await fetch(`${LOCAL}api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: OWNER, password: OWNER_PW }) });
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}: ${log.slice(-200)}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const api = (route, options = {}) => fetch(`${LOCAL}api${route}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });
const before = await (await api('/state')).json();
const seeded = await api('/state', {
  method: 'PUT',
  body: JSON.stringify({
    data: {
      cleanSlate: true,
      resetEpoch: '2026-11-21-zero-4',
      customers: [],
      invoices: [],
      staffAccounts: [],
      contractorApplications: [],
      transactions: [],
      audit: [],
      messenger: { threads: [], seeded: true },
      alerts: [],
      roofing: {
        workOrders: [], contractors: [], estimates: [], quoteRequests: [], disputes: [], safetySignoffs: [], salesStaff: [], documents: [], watchlist: [], dailyProgress: [], receipts: [], emails: [], quotes: [], reviews: [], weatherCity: 'Calgary',
      },
      accounting: {
        version: 16,
        openedAt: '2026-01-01T00:00:00.000Z',
        journal: [],
        seq: 0,
        bankPosted: {},
        expenses: [],
        trips: [],
        supplierPayments: [],
        overhead: { bills: [], months: {}, salary: {}, cra: {}, gst: {} },
        loans: [],
      },
      settings: { brand: 'Tiger' },
    },
    baseRev: before.rev,
  }),
});
assert.equal(seeded.status, 200, `the office save answered ${seeded.status}: ${(await seeded.text()).slice(0, 300)}`);

const readState = async () => (await api('/state')).json();
const readTotals = async () => {
  const lean = await (await api('/state?lean=1')).json();
  return lean && lean.totals ? lean.totals : {};
};
const officeAudit = async () => {
  const state = await readState();
  const list = state && state.data && state.data.audit;
  return Array.isArray(list) ? list.filter((one) => one && (one.id || one.ref)) : [];
};
const saveAudit = async (lines, baseRev) => {
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      data: { audit: lines },
      holding: ['audit'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};
const verifyTrail = async () => {
  const res = await api('/audit/verify');
  const body = await res.json();
  assert.equal(res.status, 200, `the trail check answered ${res.status}: ${JSON.stringify(body).slice(0, 200)}`);
  assert.equal(body.ok, true, `the trail check failed: ${JSON.stringify(body).slice(0, 300)}`);
  assert.equal(body.sealOk, true, `the trail no longer matches its seal: ${JSON.stringify(body).slice(0, 300)}`);
  return body;
};

try {
  const baseCount = (await officeAudit()).length;
  const baseTotals = Number((await readTotals()).audit) || 0;
  assert.equal(baseTotals, baseCount, `the office counts ${baseTotals} audit lines while it holds ${baseCount}`);

  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const first = await saveAudit([line('AUD-ALE-3001-aaaa', 'AUD-ALE-3001', 'Exact Lock Audit One')], Number(state.rev));
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedAuditLines || []).length, `the office refused the first phone's line: ${JSON.stringify(first.body.lockedAuditLines || []).slice(0, 300)}`);

  /* A different line under the same reference stands: two phones can both be at
     one reference, and their different actions both stay. */
  state = await readState();
  const sameRef = await saveAudit([line('AUD-ALE-3001-bbbb', 'AUD-ALE-3001', 'Exact Lock Audit Two', { at: '2026-12-17T10:01:00.000Z' })], Number(state.rev));
  assert.equal(sameRef.status, 200, `the same-reference save answered ${sameRef.status}: ${JSON.stringify(sameRef.body).slice(0, 200)}`);
  assert.ok(!(sameRef.body.lockedAuditLines || []).length, `the office refused a different line under the same reference: ${JSON.stringify(sameRef.body.lockedAuditLines || []).slice(0, 300)}`);

  /* The same words under another reference stand: each reference is its own
     line. This line is dated far ahead so a later correction of it is not held
     by the trail's automatic freeze. */
  state = await readState();
  const otherRef = await saveAudit([line('AUD-ALE-3002-cccc', 'AUD-ALE-3002', 'Exact Lock Audit One', { at: '2099-01-02T00:00:00.000Z' })], Number(state.rev));
  assert.equal(otherRef.status, 200, `the other-reference save answered ${otherRef.status}: ${JSON.stringify(otherRef.body).slice(0, 200)}`);
  assert.ok(!(otherRef.body.lockedAuditLines || []).length, `the office refused the same words under another reference: ${JSON.stringify(otherRef.body.lockedAuditLines || []).slice(0, 300)}`);

  /* Lines with no reference are not named and are never locked. */
  state = await readState();
  const blankOne = await saveAudit([line('AUD-ALE-BLANK-1', '', 'Exact Lock Audit Blank', { at: '2099-01-03T00:00:00.000Z' })], Number(state.rev));
  assert.equal(blankOne.status, 200, `the first blank save answered ${blankOne.status}: ${JSON.stringify(blankOne.body).slice(0, 200)}`);
  assert.ok(!(blankOne.body.lockedAuditLines || []).length, `the office refused a line with no reference: ${JSON.stringify(blankOne.body.lockedAuditLines || []).slice(0, 300)}`);
  state = await readState();
  const blankTwo = await saveAudit([line('AUD-ALE-BLANK-2', '   ', 'Exact Lock Audit Blank', { at: '2099-01-04T00:00:00.000Z' })], Number(state.rev));
  assert.equal(blankTwo.status, 200, `the second blank save answered ${blankTwo.status}: ${JSON.stringify(blankTwo.body).slice(0, 200)}`);
  assert.ok(!(blankTwo.body.lockedAuditLines || []).length, `the office refused a second line with no reference: ${JSON.stringify(blankTwo.body.lockedAuditLines || []).slice(0, 300)}`);
  let lines = await officeAudit();
  assert.equal(lines.length, baseCount + 5, `the office holds ${lines.length} audit lines after five saves, not ${baseCount + 5}`);
  let totals = await readTotals();
  assert.equal(Number(totals.audit), baseCount + 5, `the office counts ${totals.audit} audit lines, not ${baseCount + 5}`);

  /* Phone two recorded the same line on its own, with a different id and time,
     the words in other case and extra spaces around and inside them. */
  state = await readState();
  const late = await saveAudit([line('AUD-ALE-9001-dddd', 'AUD-ALE-3001', '  EXACT   LOCK   AUDIT   ONE ', {
    subject: '  exact lock audit subject ',
    outcome: 'EXACT LOCK AUDIT OUTCOME',
    actor: '  owner   account ',
    at: '2099-01-10T00:00:00.000Z',
  })], Number(state.rev));
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedAuditLines) ? late.body.lockedAuditLines : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} audit lines on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'AUD-ALE-9001-dddd', `the office refused ${lockedOne[0].id}, not the second phone's line`);
  assert.equal(lockedOne[0].name, nameOf('AUD-ALE-3001', 'Exact Lock Audit One'), `the locked line is named ${lockedOne[0].name}, not ${nameOf('AUD-ALE-3001', 'Exact Lock Audit One')}`);
  assert.equal(lockedOne[0].heldId, 'AUD-ALE-3001-aaaa', `the office kept ${lockedOne[0].heldId}, not the first phone's line`);
  assert.ok(lockedOne[0].line && lockedOne[0].line.id === 'AUD-ALE-3001-aaaa', 'the office did not answer with the line it kept');
  assert.equal(lockedOne[0].oldLine, null, 'a brand new refused line came back with an older line under its id');
  lines = await officeAudit();
  assert.equal(lines.length, baseCount + 5, `the office holds ${lines.length} audit lines after the second phone's save, not ${baseCount + 5}: ${JSON.stringify(lines.map((one) => one.id))}`);
  const oneLines = lines.filter((one) => one && String(one.ref || '').trim() === 'AUD-ALE-3001' && String(one.action || '').trim().toLowerCase() === 'exact lock audit one');
  assert.equal(oneLines.length, 1, `the office holds ${oneLines.length} lines for AUD-ALE-3001 Exact Lock Audit One, not 1`);
  totals = await readTotals();
  assert.equal(Number(totals.audit), baseCount + 5, `the office counts ${totals.audit} audit lines, not ${baseCount + 5}`);
  await verifyTrail();
  console.log(`the second phone's late save is locked: the office keeps one line, blank and other-reference lines stand, and the trail still checks`);

  /* ---------- Part 2: two saves for one new line at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = line('AUD-ALE-3003-eeee', 'AUD-ALE-3003', 'Exact Lock Audit Ice', { at: '2099-01-05T00:00:00.000Z' });
  const phoneB = line('AUD-ALE-9003-ffff', 'AUD-ALE-3003', 'Exact Lock Audit Ice', { at: '2099-01-05T00:00:01.000Z' });
  const answers = await Promise.all([
    saveAudit([phoneA], rev2).then((res) => ({ res, row: phoneA })),
    saveAudit([phoneB], rev2).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedAuditLines || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedAuditLines || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment lines, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment lines, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the line');
  assert.equal(refused[0].res.body.lockedAuditLines[0].id, refused[0].row.id, 'the refused phone is not told which line was refused');
  assert.equal(refused[0].res.body.lockedAuditLines[0].heldId, accepted[0].row.id, 'the refused phone is not told which line the office kept');
  assert.equal(refused[0].res.body.lockedAuditLines[0].name, nameOf('AUD-ALE-3003', 'Exact Lock Audit Ice'), 'the refused line does not name its reference and words');
  lines = await officeAudit();
  assert.equal(lines.length, baseCount + 6, `the office holds ${lines.length} audit lines after the same-moment saves, not ${baseCount + 6}: ${JSON.stringify(lines.map((one) => one.id))}`);
  assert.equal(lines.filter((one) => String(one.ref || '').trim() === 'AUD-ALE-3003' && String(one.action || '').trim() === 'Exact Lock Audit Ice').length, 1, 'the office holds two Exact Lock Audit Ice lines under AUD-ALE-3003');
  totals = await readTotals();
  assert.equal(Number(totals.audit), baseCount + 6, `the office counts ${totals.audit} audit lines after the same-moment saves, not ${baseCount + 6}`);
  await verifyTrail();
  console.log(`two same-moment saves: the office keeps one Exact Lock Audit Ice line (${accepted[0].row.id}), and counts ${baseCount + 6} audit lines`);

  /* ---------- Part 2b: a correction that moves a line onto a reference and words the office already holds ---------- */
  state = await readState();
  const heldNeighbour = lines.find((one) => one.id === 'AUD-ALE-3002-cccc');
  assert.ok(heldNeighbour, 'the other-reference line is missing before the correction');
  const movedNeighbour = { ...heldNeighbour, ref: 'AUD-ALE-3001', action: 'Exact Lock Audit One', subject: 'Exact lock audit subject', outcome: 'Exact lock audit outcome', actor: 'Owner Account', actorEmail: OWNER, actorRole: 'admin' };
  const move = await saveAudit([movedNeighbour], Number(state.rev));
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedAuditLines) ? move.body.lockedAuditLines : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} audit lines on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, 'AUD-ALE-3002-cccc', `the office refused ${movedLock[0].id}, not the corrected line`);
  assert.equal(movedLock[0].heldId, 'AUD-ALE-3001-aaaa', `the office held ${movedLock[0].heldId}, not the line already on that reference and those words`);
  assert.equal(movedLock[0].name, nameOf('AUD-ALE-3001', 'Exact Lock Audit One'), 'the refused correction does not name the reference and words it moved to');
  assert.ok(movedLock[0].line && movedLock[0].line.id === 'AUD-ALE-3001-aaaa', 'the office did not answer with the line it kept on that reference and those words');
  assert.ok(movedLock[0].oldLine && movedLock[0].oldLine.id === 'AUD-ALE-3002-cccc' && movedLock[0].oldLine.ref === 'AUD-ALE-3002', 'the office did not answer with its own copy of the corrected line');
  lines = await officeAudit();
  assert.equal(lines.length, baseCount + 6, `the office holds ${lines.length} audit lines after the refused correction, not ${baseCount + 6}`);
  assert.equal(lines.find((one) => one.id === 'AUD-ALE-3002-cccc').ref, 'AUD-ALE-3002', 'the refused correction changed the line in the office');
  totals = await readTotals();
  assert.equal(Number(totals.audit), baseCount + 6, `the office counts ${totals.audit} audit lines after the refused correction, not ${baseCount + 6}`);
  await verifyTrail();
  console.log('a correction that moves a line onto a reference and words the office already holds is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser saves a record while another phone records the same audit line ---------- */
  const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
  const errors = [];
  const signIn = async (page) => {
    await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
    await page.fill('#si-email', OWNER);
    await page.fill('#si-password', OWNER_PW);
    await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
    const open = () => page.evaluate(() => Boolean(document.querySelector('[data-action="signout"]')));
    for (let waited = 0; waited < 90_000 && !(await open()); waited += 1_000) await sleep(1_000);
    assert.ok(await open(), 'the office did not open after signing in');
    await sleep(6_000);
    await page.waitForFunction(() => (document.querySelector('#app')?.innerText || '').length > 3000, { timeout: 60_000 }).catch(() => null);
  };
  try {
    const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(err.message));
    let browserLock = [];
    page.on('response', async (res) => {
      if (!/\/api\/state$/.test(res.url()) || res.request().method() !== 'PUT') return;
      try {
        const data = await res.json();
        if (data && Array.isArray(data.lockedAuditLines) && data.lockedAuditLines.length) browserLock = data.lockedAuditLines;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/admin-edit/records'; });
    await page.waitForSelector('[data-action="ae-add-record"][data-path="transactions"]', { timeout: 60_000 });
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');

    /* Hold the browser's save once it is on its way, so the other phone can
       record the same line first. */
    let capturedPost = '';
    let releaseSave = null;
    let sawSave;
    const saveSeen = new Promise((resolve) => { sawSave = resolve; });
    await page.route('**/api/state', async (route) => {
      const post = route.request().postData() || '';
      if (route.request().method() !== 'PUT' || !post.includes('TX-RACE-B')) return route.continue();
      if (capturedPost) return route.continue();
      capturedPost = post;
      sawSave();
      await new Promise((resolve) => { releaseSave = resolve; });
      await route.continue();
    });
    await page.locator('[data-action="ae-add-record"][data-path="transactions"]').first().click();
    await page.waitForSelector('#modal-root .modal #ae-record-json', { timeout: 15_000 });
    const browserRecord = { id: 'TX-RACE-B', name: 'Exact Lock Audit Race', amount: 12, at: '2026-12-17T10:30:00.000Z' };
    await page.fill('#ae-record-json', JSON.stringify(browserRecord, null, 2));
    await page.locator('#modal-root .modal button[type="submit"]').click();
    const captured = await Promise.race([saveSeen.then(() => true), sleep(20_000).then(() => false)]);
    assert.ok(captured, `the browser did not send the record save: ${JSON.stringify(await toastText())}`);
    let sent = null;
    try { sent = JSON.parse(capturedPost); } catch (err) { sent = null; }
    const sentAudit = sent && sent.data && Array.isArray(sent.data.audit) ? sent.data.audit : [];
    const raceLine = sentAudit.find((one) => one && one.action === 'Admin saved a record' && String(one.subject || '').includes('TX-RACE-B'));
    assert.ok(raceLine && raceLine.id && raceLine.ref, `the browser's save carried no audit line for the record: ${JSON.stringify(sentAudit.slice(0, 2)).slice(0, 600)}`);
    console.log(`the browser's audit line is ${raceLine.ref} (${raceLine.id})`);

    state = await readState();
    const beforeRace = (await officeAudit()).length;
    const otherRace = {
      ...raceLine,
      id: `AUD-RACE-O-${Date.now().toString(36).slice(-5)}`,
      at: '2099-01-06T00:00:00.000Z',
    };
    const otherPost = await saveAudit([otherRace], Number(state.rev));
    assert.equal(otherPost.status, 200, `the other phone's save answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedAuditLines || []).length, `the office refused the other phone's line: ${JSON.stringify(otherPost.body.lockedAuditLines || []).slice(0, 300)}`);
    const afterOther = await officeAudit();
    assert.equal(afterOther.length, beforeRace + 1, `the office holds ${afterOther.length} audit lines after the other phone saved, not ${beforeRace + 1}`);

    /* The browser's save lands after the other phone's. The office refuses its
       line and the browser says the audit line was saved on another phone. */
    releaseSave();
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Audit line saved on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its audit line was saved on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf(raceLine.ref, raceLine.action, raceLine.subject, raceLine.outcome, raceLine.actor, raceLine.actorEmail, raceLine.actorRole));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked audit lines for the race line, not 1: ${JSON.stringify(browserLock).slice(0, 500)}`);
    assert.equal(refusedOne[0].id, raceLine.id, `the office refused ${refusedOne[0].id}, not the browser's own line ${raceLine.id}`);
    assert.equal(refusedOne[0].heldId, otherRace.id, `the office kept ${refusedOne[0].heldId}, not the other phone's line ${otherRace.id}`);
    assert.ok(refusedOne[0].line && refusedOne[0].line.id === otherRace.id, 'the office did not answer the browser with the line it kept');
    lines = await officeAudit();
    assert.equal(lines.length, beforeRace + 1, `the office holds ${lines.length} audit lines after the browser's save, not ${beforeRace + 1}: ${JSON.stringify(lines.map((one) => one.id))}`);
    assert.equal(lines.filter((one) => one && String(one.subject || '') === 'transactions · TX-RACE-B').length, 1, 'the office holds two audit lines for the browser record');
    totals = await readTotals();
    assert.equal(Number(totals.audit), beforeRace + 1, `the office counts ${totals.audit} audit lines after the browser's save, not ${beforeRace + 1}`);
    await verifyTrail();

    /* The browser dropped its own line and took the office's line. */
    let tookOfficeLine = false;
    for (let waited = 0; waited < 8_000; waited += 200) {
      const local = await page.evaluate(() => {
        try {
          const held = JSON.parse(localStorage.getItem('tsf-viking-demo-v1') || '{}');
          return Array.isArray(held.audit) ? held.audit : [];
        } catch (err) {
          return [];
        }
      });
      if (local.some((one) => one && one.id === otherRace.id) && !local.some((one) => one && one.id === raceLine.id)) { tookOfficeLine = true; break; }
      await sleep(200);
    }
    assert.ok(tookOfficeLine, 'the browser did not drop its own audit line and take the office line');
    await page.evaluate(() => { location.hash = '#/audit'; });
    await page.waitForSelector('#audit-seal', { timeout: 30_000 });
    await page.waitForTimeout(1_500);
    const raceRows = await page.evaluate(() => [...document.querySelectorAll('.audit-row')].filter((el) => (el.innerText || '').includes('transactions · TX-RACE-B')).length);
    assert.equal(raceRows, 1, `the audit screen shows ${raceRows} rows for transactions · TX-RACE-B, not 1`);
    await sleep(4_000);
    const after = await officeAudit();
    assert.equal(after.length, beforeRace + 1, `a later save put ${after.length - (beforeRace + 1)} extra audit line(s) in the office`);
    assert.equal(after.filter((one) => one && String(one.subject || '') === 'transactions · TX-RACE-B').length, 1, 'a later save put a second audit line for the browser record in the office');
    await verifyTrail();
    console.log(`the browser's late save is locked: the office keeps one line ${otherRace.id}, the browser takes it, the trail still checks, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact audit lock passed: the office refuses an audit line it already holds for the same reference and words, so two phones save it once');
