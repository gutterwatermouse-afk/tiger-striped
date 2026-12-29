// The alert is a real office-side lock, so two phones cannot save the same
// alert twice.
//
//   node scripts/test-exact-alert-lock.mjs
//
// An alert raised on two phones is given a different alert number on each phone
// (AL-482913, AL-482944...). Two phones that raised the same notice kept two
// alert rows, so the office showed the same notice twice and counted it twice.
// The office now takes the lock inside the save that writes its own record: a
// new alert with the same words, link and audience as one the office already
// holds under another number is refused, and the save answers with the alert it
// kept.
//
// This check runs four parts:
//   1. A second phone's late save arrives after the first phone's alert, with
//      a different number for the same words, link and audience. The office
//      refuses the second copy. A different link, a different audience and an
//      alert with no title and no body stand.
//   2. Two saves for one new alert go to the office at the same moment. The
//      office keeps one alert, and the other phone is told its copy was refused.
//   2b. A correction that moves an alert onto words, link and audience the
//      office already holds is refused, and the office keeps its own copy.
//   3. A real browser adds an alert through Admin edit, Other records. While
//      its save is on its way, another phone raises the same notice. The office
//      keeps one record, and the browser drops its own copy, keeps the office's
//      alert, and shows "Alert saved on another phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3518;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-alert-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactAlertLock26!';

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

const notice = (id, extra = {}) => ({
  id,
  tone: 'warn',
  title: 'Exact Lock Notice',
  body: 'Exact lock alert body for the office.',
  at: '2026-12-16T10:00:00.000Z',
  read: false,
  icon: 'bell',
  link: '#/work-orders',
  roles: ['admin'],
  kind: '',
  contractorId: '',
  customerEmail: '',
  salesId: '',
  salesEmail: '',
  action: null,
  ...extra,
});
const nameOf = (title, body, link = '#/work-orders', roles = ['admin'], who = '') => {
  const t = String(title || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const b = String(body || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const l = String(link || '').trim().replace(/\s+/g, ' ');
  const r = (Array.isArray(roles) ? roles : []).map((one) => String(one || '').trim().toLowerCase()).filter(Boolean).sort().join(',');
  return `alert|${t}|${b}|${l}|${r}|${who || '|||'}`;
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
const officeAlerts = async () => {
  const state = await readState();
  const list = state && state.data && state.data.alerts;
  return Array.isArray(list) ? list.filter((one) => one && one.id) : [];
};
const saveAlerts = async (rows, baseRev, stateForAlerts, gone = []) => {
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { alerts: { rows, gone } },
      data: { alerts: rows },
      holding: ['alerts'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const first = await saveAlerts([notice('AL-2001')], Number(state.rev), state);
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedAlerts || []).length, `the office refused the first phone's alert: ${JSON.stringify(first.body.lockedAlerts || []).slice(0, 300)}`);
  let alerts = await officeAlerts();
  assert.equal(alerts.length, 1, `the office holds ${alerts.length} alerts after the first save, not 1`);

  /* An alert with the same words and audience that opens elsewhere stands. */
  state = await readState();
  const apart = await saveAlerts([notice('AL-2002', { link: '#/invoices' })], Number(state.rev), state);
  assert.equal(apart.status, 200, `the different-link save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedAlerts || []).length, `the office refused an alert with another link: ${JSON.stringify(apart.body.lockedAlerts || []).slice(0, 300)}`);
  alerts = await officeAlerts();
  assert.equal(alerts.length, 2, `the office holds ${alerts.length} alerts after the different link, not 2`);

  /* An alert with the same words and link for another audience stands. */
  state = await readState();
  const otherAudience = await saveAlerts([notice('AL-2003', { roles: ['sales'] })], Number(state.rev), state);
  assert.equal(otherAudience.status, 200, `the other-audience save answered ${otherAudience.status}: ${JSON.stringify(otherAudience.body).slice(0, 200)}`);
  assert.ok(!(otherAudience.body.lockedAlerts || []).length, `the office refused an alert for another audience: ${JSON.stringify(otherAudience.body.lockedAlerts || []).slice(0, 300)}`);
  alerts = await officeAlerts();
  assert.equal(alerts.length, 3, `the office holds ${alerts.length} alerts after the other audience, not 3`);

  /* Alerts with no title and no body are not named and are never locked. */
  state = await readState();
  const blankOne = await saveAlerts([notice('AL-2004', { title: '', body: '', link: '#/today' })], Number(state.rev), state);
  assert.equal(blankOne.status, 200, `the first blank save answered ${blankOne.status}: ${JSON.stringify(blankOne.body).slice(0, 200)}`);
  assert.ok(!(blankOne.body.lockedAlerts || []).length, `the office refused a blank alert: ${JSON.stringify(blankOne.body.lockedAlerts || []).slice(0, 300)}`);
  state = await readState();
  const blankTwo = await saveAlerts([notice('AL-2005', { title: '   ', body: '   ', link: '#/today' })], Number(state.rev), state);
  assert.equal(blankTwo.status, 200, `the second blank save answered ${blankTwo.status}: ${JSON.stringify(blankTwo.body).slice(0, 200)}`);
  assert.ok(!(blankTwo.body.lockedAlerts || []).length, `the office refused a second blank alert: ${JSON.stringify(blankTwo.body.lockedAlerts || []).slice(0, 300)}`);
  alerts = await officeAlerts();
  assert.equal(alerts.length, 5, `the office holds ${alerts.length} alerts after the blank saves, not 5: ${JSON.stringify(alerts.map((one) => one.id))}`);

  /* Phone two raised the same notice on its own, with a different number, the
     words in other case and extra spaces around and inside them, and read. */
  state = await readState();
  const late = await saveAlerts([notice('AL-9001', {
    title: '  EXACT   LOCK   NOTICE ',
    body: '  exact   lock alert body for the office. ',
    at: '2026-12-16T10:00:05.000Z',
    read: true,
  })], Number(state.rev), state);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedAlerts) ? late.body.lockedAlerts : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} alerts on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'AL-9001', `the office refused ${lockedOne[0].id}, not the second phone's alert`);
  assert.equal(lockedOne[0].name, nameOf('Exact Lock Notice', 'Exact lock alert body for the office.'), `the locked alert is named ${lockedOne[0].name}, not ${nameOf('Exact Lock Notice', 'Exact lock alert body for the office.')}`);
  assert.equal(lockedOne[0].heldId, 'AL-2001', `the office kept ${lockedOne[0].heldId}, not the first phone's alert`);
  assert.ok(lockedOne[0].alert && lockedOne[0].alert.id === 'AL-2001', 'the office did not answer with the alert it kept');
  assert.equal(lockedOne[0].oldAlert, null, 'a brand new refused alert came back with an older alert under its number');
  alerts = await officeAlerts();
  assert.equal(alerts.length, 5, `the office holds ${alerts.length} alerts after the second phone's save, not 5: ${JSON.stringify(alerts.map((one) => one.id))}`);
  assert.equal(alerts.filter((one) => String(one.title || '').trim().toLowerCase() === 'exact lock notice' && String(one.link || '') === '#/work-orders' && (one.roles || []).includes('admin')).length, 1, 'the office holds two admin Exact Lock Notice alerts for #/work-orders');
  let totals = await readTotals();
  assert.equal(Number(totals.alerts), 5, `the office counts ${totals.alerts} alerts, not 5`);
  console.log(`the second phone's late save is locked: the office keeps one exact alert, and blank alerts are not locked`);

  /* ---------- Part 2: two saves for one new alert at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = notice('AL-2006', { title: 'Exact Lock Ice Notice', link: '#/jobs-in-progress' });
  const phoneB = notice('AL-9004', { title: 'Exact Lock Ice Notice', link: '#/jobs-in-progress', at: '2026-12-16T10:01:00.000Z' });
  const answers = await Promise.all([
    saveAlerts([phoneA], rev2, state).then((res) => ({ res, row: phoneA })),
    saveAlerts([phoneB], rev2, state).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedAlerts || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedAlerts || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment alerts, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment alerts, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the alert');
  assert.equal(refused[0].res.body.lockedAlerts[0].id, refused[0].row.id, 'the refused phone is not told which alert was refused');
  assert.equal(refused[0].res.body.lockedAlerts[0].heldId, accepted[0].row.id, 'the refused phone is not told which alert the office kept');
  assert.equal(refused[0].res.body.lockedAlerts[0].name, nameOf('Exact Lock Ice Notice', 'Exact lock alert body for the office.', '#/jobs-in-progress'), 'the refused alert does not name the words, link and audience');
  alerts = await officeAlerts();
  assert.equal(alerts.length, 6, `the office holds ${alerts.length} alerts after the same-moment saves, not 6: ${JSON.stringify(alerts.map((one) => one.id))}`);
  assert.equal(alerts.filter((one) => String(one.title || '').trim() === 'Exact Lock Ice Notice' && String(one.link || '') === '#/jobs-in-progress').length, 1, 'the office holds two Exact Lock Ice Notice alerts for #/jobs-in-progress');
  totals = await readTotals();
  assert.equal(Number(totals.alerts), 6, `the office counts ${totals.alerts} alerts after the same-moment saves, not 6`);
  console.log(`two same-moment saves: the office keeps one Exact Lock Ice Notice alert (${accepted[0].row.id}), and counts 6 alerts`);

  /* ---------- Part 2b: a correction that moves an alert onto words, link and audience the office already holds ---------- */
  state = await readState();
  const heldNeighbour = alerts.find((one) => one.id === 'AL-2002');
  const movedNeighbour = { ...heldNeighbour, title: 'Exact Lock Notice', body: 'Exact lock alert body for the office.', link: '#/work-orders', roles: ['admin'] };
  const move = await saveAlerts([movedNeighbour], Number(state.rev), state);
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedAlerts) ? move.body.lockedAlerts : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} alerts on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, 'AL-2002', `the office refused ${movedLock[0].id}, not the corrected alert`);
  assert.equal(movedLock[0].heldId, 'AL-2001', `the office held ${movedLock[0].heldId}, not the alert already on those words, link and audience`);
  assert.equal(movedLock[0].name, nameOf('Exact Lock Notice', 'Exact lock alert body for the office.'), 'the refused correction does not name the words, link and audience it moved to');
  assert.ok(movedLock[0].alert && movedLock[0].alert.id === 'AL-2001', 'the office did not answer with the alert it kept on those words, link and audience');
  assert.ok(movedLock[0].oldAlert && movedLock[0].oldAlert.id === 'AL-2002' && movedLock[0].oldAlert.link === '#/invoices', 'the office did not answer with its own copy of the corrected alert');
  alerts = await officeAlerts();
  assert.equal(alerts.length, 6, `the office holds ${alerts.length} alerts after the refused correction, not 6`);
  assert.equal(alerts.find((one) => one.id === 'AL-2002').link, '#/invoices', 'the refused correction changed the alert in the office');
  totals = await readTotals();
  assert.equal(Number(totals.alerts), 6, `the office counts ${totals.alerts} alerts after the refused correction, not 6`);
  console.log('a correction that moves an alert onto words, link and audience the office already holds is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser adds an alert while another phone raises the same notice ---------- */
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
        if (data && Array.isArray(data.lockedAlerts) && data.lockedAlerts.length) browserLock = data.lockedAlerts;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/admin-edit/records'; });
    await page.waitForSelector('[data-action="ae-add-record"][data-path="alerts"]', { timeout: 60_000 });
    await page.locator('[data-action="ae-add-record"][data-path="alerts"]').first().click();
    await page.waitForSelector('#modal-root .modal #ae-record-json', { timeout: 15_000 });
    const browserAlert = notice('AL-RACE-B', { title: 'Exact Lock Race Notice', body: 'Exact lock race alert body for the office.', link: '#/inbox', roles: ['admin'] });
    await page.fill('#ae-record-json', JSON.stringify(browserAlert, null, 2));
    await page.locator('#modal-root .modal button[type="submit"]').click();
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    /* The browser has saved the alert locally and its save is on its way
       (the app waits a moment before it saves). The other phone raises the
       same notice now, under its own number. */
    let savedSeen = false;
    for (let waited = 0; waited < 20_000; waited += 50) {
      if (/Record saved/i.test(await toastText())) { savedSeen = true; break; }
      await sleep(50);
    }
    assert.ok(savedSeen, `the browser did not save the alert before the other phone saved: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const otherAlert = notice('AL-RACE-O', { title: 'EXACT LOCK RACE NOTICE', body: 'Exact lock race alert body for the office.', link: '#/inbox', roles: ['admin'] });
    const otherPost = await saveAlerts([otherAlert], Number(state.rev), state);
    assert.equal(otherPost.status, 200, `the other phone's save answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedAlerts || []).length, `the office refused the other phone's alert: ${JSON.stringify(otherPost.body.lockedAlerts || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeAlerts();
    assert.equal(beforeBrowserSave.length, 7, `the office holds ${beforeBrowserSave.length} alerts after the other phone saved, not 7`);
    /* The browser's save lands after the other phone's. The office refuses its
       alert and the browser says it was saved on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Alert saved on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its alert was saved on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('Exact Lock Race Notice', 'Exact lock race alert body for the office.', '#/inbox', ['admin']));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked alerts for the race notice, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedKey = String(refusedOne[0].id || '');
    assert.ok(refusedKey && refusedKey !== 'AL-RACE-O', `the office refused ${refusedKey}, not the browser's own alert`);
    assert.equal(refusedOne[0].heldId, 'AL-RACE-O', `the office kept ${refusedOne[0].heldId}, not the other phone's alert`);
    assert.ok(refusedOne[0].alert && refusedOne[0].alert.id === 'AL-RACE-O', 'the office did not answer the browser with the alert it kept');
    alerts = await officeAlerts();
    assert.equal(alerts.length, 7, `the office holds ${alerts.length} alerts after the browser's save, not 7: ${JSON.stringify(alerts.map((one) => one.id))}`);
    const raceAlerts = alerts.filter((one) => String(one.title || '').trim().toLowerCase().replace(/\s+/g, ' ') === 'exact lock race notice' && String(one.link || '') === '#/inbox' && (one.roles || []).includes('admin'));
    assert.equal(raceAlerts.length, 1, `the office holds ${raceAlerts.length} Exact Lock Race Notice alerts for #/inbox, not 1: ${JSON.stringify(raceAlerts.map((one) => one.id))}`);
    assert.equal(raceAlerts[0].id, 'AL-RACE-O', `the office kept ${raceAlerts[0].id}, not the other phone's alert`);
    await sleep(4_000);
    const after = await officeAlerts();
    assert.equal(after.length, 7, `a later save put ${after.length - 7} extra alert(s) in the office`);
    assert.equal(after.filter((one) => String(one.title || '').trim().toLowerCase().replace(/\s+/g, ' ') === 'exact lock race notice' && String(one.link || '') === '#/inbox').length, 1, 'a later save put a second Exact Lock Race Notice alert in the office');
    totals = await readTotals();
    assert.equal(Number(totals.alerts), 7, `the office counts ${totals.alerts} alerts after the browser added one, not 7`);
    /* The browser dropped its own alert and took the office's alert: its
       Alerts card shows the office's copy and not its own. */
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.ok(screen.includes('EXACT LOCK RACE NOTICE'), 'the Alerts card did not show the office alert after the lock');
    assert.ok(!screen.includes('Exact Lock Race Notice'), 'the Alerts card still shows the refused browser alert');
    await page.locator('#app .card', { hasText: 'Alerts' }).locator('[data-action="ae-browse"][data-path="alerts"]').first().click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
    const modalText = (await page.evaluate(() => document.querySelector('#modal-root .modal')?.innerText || '')).replace(/\s+/g, ' ');
    assert.ok(modalText.includes('AL-RACE-O'), `the alerts collection does not show the office alert AL-RACE-O: ${JSON.stringify(modalText.slice(0, 600))}`);
    assert.ok(!modalText.includes(refusedKey), `the alerts collection still shows the refused alert ${refusedKey}`);
    assert.ok(modalText.includes('EXACT LOCK RACE NOTICE'), 'the alerts collection did not keep the office alert after the lock');
    assert.ok(!modalText.includes('Exact Lock Race Notice'), 'the alerts collection still shows the refused browser alert');
    console.log(`the browser's late save is locked: the office keeps one #/inbox alert AL-RACE-O, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact alert lock passed: the office refuses an alert it already holds for the same words, link and audience, so two phones save it once');
