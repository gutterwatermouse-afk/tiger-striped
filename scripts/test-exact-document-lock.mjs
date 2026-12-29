// The document is a real office-side lock, so two phones cannot save the same
// document twice.
//
//   node scripts/test-exact-document-lock.mjs
//
// A document filed on two phones is given a different document number on each
// phone (DOC-482913, DOC-482944...). Two phones that filed the same document for
// the same job kept two document rows, so the job's document room showed the
// same paper twice and the office counted it twice. The office now takes the
// lock inside the save that writes its own record: a document for a job the
// office already holds under another number is refused, and the save answers
// with the document it kept.
//
// This check runs four parts:
//   1. A second phone's late save arrives after the first phone's document, with
//      a different number for the same job and name. The office refuses the
//      second copy. A different job, a different name on the same job, and a
//      document with no job stand.
//   2. Two saves for one new document go to the office at the same moment. The
//      office keeps one document, and the other phone is told its copy was
//      refused.
//   2b. A correction that moves a document onto a job and name the office
//      already holds is refused, and the office keeps its own copy.
//   3. A real browser adds a document through Admin edit, Other records. While
//      its save is on its way, another phone files the same document for the
//      same job. The office keeps one record, and the browser drops its own
//      copy, keeps the office's document, and shows "Document saved on another
//      phone".
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3517;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-exact-document-lock-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'ExactDocumentLock26!';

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

const document = (id, woId, name, extra = {}) => ({
  id,
  kind: 'upload',
  source: 'manual',
  name,
  fileName: `${String(id).toLowerCase()}.txt`,
  mime: 'text/plain',
  dataUrl: '',
  bytes: 12,
  typeLabel: 'Other',
  docDate: '2026-12-16',
  woId,
  job: String(woId || '').trim() ? `${woId} · Exact Lock Address, Calgary` : '',
  customer: 'Exact Lock Customer',
  by: 'Owner Account',
  at: '2026-12-16T10:00:00.000Z',
  size: '1 KB',
  note: 'Exact lock document note',
  ...extra,
});
const nameOf = (woId, name) => `doc|${String(woId || '').trim()}|${String(name || '').trim().toLowerCase().replace(/\s+/g, ' ')}`;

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
const officeDocs = async () => {
  const state = await readState();
  const list = state && state.data && state.data.roofing && state.data.roofing.documents;
  return Array.isArray(list) ? list.filter((one) => one && one.id) : [];
};
const saveDocuments = async (rows, baseRev, stateForDocs, gone = []) => {
  const currentRoofing = (stateForDocs && stateForDocs.data && stateForDocs.data.roofing) || {};
  const roofing = { ...currentRoofing, documents: rows };
  const res = await api('/state', {
    method: 'PUT',
    body: JSON.stringify({
      partial: true,
      changedRows: { documents: { rows, gone } },
      data: { roofing },
      holding: ['documents'],
      baseRev,
    }),
  });
  const body = await res.json();
  return { status: res.status, body };
};

try {
  /* ---------- Part 1: a second phone's late save ---------- */
  let state = await readState();
  const first = await saveDocuments([document('DOC-2001', 'WO-2001', 'Exact Lock Permit')], Number(state.rev), state);
  assert.equal(first.status, 200, `the first phone's save answered ${first.status}: ${JSON.stringify(first.body).slice(0, 200)}`);
  assert.ok(!(first.body.lockedDocuments || []).length, `the office refused the first phone's document: ${JSON.stringify(first.body.lockedDocuments || []).slice(0, 300)}`);
  let docs = await officeDocs();
  assert.equal(docs.length, 1, `the office holds ${docs.length} documents after the first save, not 1`);

  /* A document with the same name on a different job stands. */
  state = await readState();
  const apart = await saveDocuments([document('DOC-2002', 'WO-2002', 'Exact Lock Permit')], Number(state.rev), state);
  assert.equal(apart.status, 200, `the different-job save answered ${apart.status}: ${JSON.stringify(apart.body).slice(0, 200)}`);
  assert.ok(!(apart.body.lockedDocuments || []).length, `the office refused a document for a different job: ${JSON.stringify(apart.body.lockedDocuments || []).slice(0, 300)}`);
  docs = await officeDocs();
  assert.equal(docs.length, 2, `the office holds ${docs.length} documents after the different job, not 2`);

  /* A document with another name on the same job stands. */
  state = await readState();
  const otherName = await saveDocuments([document('DOC-2003', 'WO-2001', 'Exact Lock Photo Sheet')], Number(state.rev), state);
  assert.equal(otherName.status, 200, `the other-name save answered ${otherName.status}: ${JSON.stringify(otherName.body).slice(0, 200)}`);
  assert.ok(!(otherName.body.lockedDocuments || []).length, `the office refused a document with another name on the same job: ${JSON.stringify(otherName.body.lockedDocuments || []).slice(0, 300)}`);
  docs = await officeDocs();
  assert.equal(docs.length, 3, `the office holds ${docs.length} documents after the other name, not 3`);

  /* Documents with no job are not named and are never locked. */
  state = await readState();
  const noJobOne = await saveDocuments([document('DOC-2004', '', 'Exact Lock General')], Number(state.rev), state);
  assert.equal(noJobOne.status, 200, `the first no-job save answered ${noJobOne.status}: ${JSON.stringify(noJobOne.body).slice(0, 200)}`);
  assert.ok(!(noJobOne.body.lockedDocuments || []).length, `the office refused a document with no job: ${JSON.stringify(noJobOne.body.lockedDocuments || []).slice(0, 300)}`);
  state = await readState();
  const noJobTwo = await saveDocuments([document('DOC-2005', '   ', 'Exact Lock General')], Number(state.rev), state);
  assert.equal(noJobTwo.status, 200, `the second no-job save answered ${noJobTwo.status}: ${JSON.stringify(noJobTwo.body).slice(0, 200)}`);
  assert.ok(!(noJobTwo.body.lockedDocuments || []).length, `the office refused a second document with no job: ${JSON.stringify(noJobTwo.body.lockedDocuments || []).slice(0, 300)}`);
  docs = await officeDocs();
  assert.equal(docs.length, 5, `the office holds ${docs.length} documents after the no-job saves, not 5: ${JSON.stringify(docs.map((one) => one.id))}`);

  /* Phone two filed the same document on its own, with a different number, the
     name in other case and extra spaces around and inside it. */
  state = await readState();
  const late = await saveDocuments([document('DOC-9001', 'WO-2001', '  EXACT   LOCK PERMIT ', { note: 'Second phone copy' })], Number(state.rev), state);
  assert.equal(late.status, 200, `the second phone's late save answered ${late.status}: ${JSON.stringify(late.body).slice(0, 200)}`);
  const lockedOne = Array.isArray(late.body.lockedDocuments) ? late.body.lockedDocuments : [];
  assert.equal(lockedOne.length, 1, `the office locked ${lockedOne.length} documents on the late save, not 1 (locked: ${JSON.stringify(lockedOne).slice(0, 300)})`);
  assert.equal(lockedOne[0].id, 'DOC-9001', `the office refused ${lockedOne[0].id}, not the second phone's document`);
  assert.equal(lockedOne[0].name, nameOf('WO-2001', 'Exact Lock Permit'), `the locked document is named ${lockedOne[0].name}, not ${nameOf('WO-2001', 'Exact Lock Permit')}`);
  assert.equal(lockedOne[0].heldId, 'DOC-2001', `the office kept ${lockedOne[0].heldId}, not the first phone's document`);
  assert.ok(lockedOne[0].doc && lockedOne[0].doc.id === 'DOC-2001', 'the office did not answer with the document it kept');
  assert.equal(lockedOne[0].oldDoc, null, 'a brand new refused document came back with an older document under its number');
  docs = await officeDocs();
  assert.equal(docs.length, 5, `the office holds ${docs.length} documents after the second phone's save, not 5: ${JSON.stringify(docs.map((one) => one.id))}`);
  assert.equal(docs.filter((one) => String(one.woId || '').trim() === 'WO-2001' && String(one.name || '').trim().toLowerCase() === 'exact lock permit').length, 1, 'the office holds two Exact Lock Permit documents for WO-2001');
  let totals = await readTotals();
  assert.equal(Number(totals.documents), 5, `the office counts ${totals.documents} documents, not 5`);
  console.log(`the second phone's late save is locked: the office keeps one exact document, and documents with no job are not locked`);

  /* ---------- Part 2: two saves for one new document at the same moment ---------- */
  state = await readState();
  const rev2 = Number(state.rev);
  const phoneA = document('DOC-2006', 'WO-2003', 'Exact Lock Ice Slip');
  const phoneB = document('DOC-9004', 'WO-2003', 'Exact Lock Ice Slip', { note: 'Other phone copy' });
  const answers = await Promise.all([
    saveDocuments([phoneA], rev2, state).then((res) => ({ res, row: phoneA })),
    saveDocuments([phoneB], rev2, state).then((res) => ({ res, row: phoneB })),
  ]);
  for (const one of answers) assert.equal(one.res.status, 200, `a same-moment save answered ${one.res.status}: ${JSON.stringify(one.res.body).slice(0, 200)}`);
  const accepted = answers.filter((one) => !(one.res.body.lockedDocuments || []).length);
  const refused = answers.filter((one) => (one.res.body.lockedDocuments || []).length === 1);
  assert.equal(accepted.length, 1, `the office accepted ${accepted.length} of two same-moment documents, not 1`);
  assert.equal(refused.length, 1, `the office refused ${refused.length} of two same-moment documents, not 1`);
  assert.notEqual(accepted[0].row.id, refused[0].row.id, 'the same phone both won and lost the document');
  assert.equal(refused[0].res.body.lockedDocuments[0].id, refused[0].row.id, 'the refused phone is not told which document was refused');
  assert.equal(refused[0].res.body.lockedDocuments[0].heldId, accepted[0].row.id, 'the refused phone is not told which document the office kept');
  assert.equal(refused[0].res.body.lockedDocuments[0].name, nameOf('WO-2003', 'Exact Lock Ice Slip'), 'the refused document does not name the job and document name');
  docs = await officeDocs();
  assert.equal(docs.length, 6, `the office holds ${docs.length} documents after the same-moment saves, not 6: ${JSON.stringify(docs.map((one) => one.id))}`);
  assert.equal(docs.filter((one) => String(one.woId || '').trim() === 'WO-2003' && String(one.name || '').trim().toLowerCase() === 'exact lock ice slip').length, 1, 'the office holds two Exact Lock Ice Slip documents for WO-2003');
  totals = await readTotals();
  assert.equal(Number(totals.documents), 6, `the office counts ${totals.documents} documents after the same-moment saves, not 6`);
  console.log(`two same-moment saves: the office keeps one WO-2003 document (${accepted[0].row.id}), and counts 6 documents`);

  /* ---------- Part 2b: a correction that moves a document onto a job and name the office already holds ---------- */
  state = await readState();
  const heldNeighbour = docs.find((one) => one.id === 'DOC-2003');
  const movedNeighbour = { ...heldNeighbour, name: 'Exact Lock Permit' };
  const move = await saveDocuments([movedNeighbour], Number(state.rev), state);
  assert.equal(move.status, 200, `the correction's save answered ${move.status}: ${JSON.stringify(move.body).slice(0, 200)}`);
  const movedLock = Array.isArray(move.body.lockedDocuments) ? move.body.lockedDocuments : [];
  assert.equal(movedLock.length, 1, `the office locked ${movedLock.length} documents on the correction, not 1 (locked: ${JSON.stringify(movedLock).slice(0, 300)})`);
  assert.equal(movedLock[0].id, 'DOC-2003', `the office refused ${movedLock[0].id}, not the corrected document`);
  assert.equal(movedLock[0].heldId, 'DOC-2001', `the office held ${movedLock[0].heldId}, not the document already on that job and name`);
  assert.equal(movedLock[0].name, nameOf('WO-2001', 'Exact Lock Permit'), 'the refused correction does not name the job and document name it moved to');
  assert.ok(movedLock[0].doc && movedLock[0].doc.id === 'DOC-2001', 'the office did not answer with the document it kept on that job and name');
  assert.ok(movedLock[0].oldDoc && movedLock[0].oldDoc.id === 'DOC-2003' && movedLock[0].oldDoc.name === 'Exact Lock Photo Sheet', 'the office did not answer with its own copy of the corrected document');
  docs = await officeDocs();
  assert.equal(docs.length, 6, `the office holds ${docs.length} documents after the refused correction, not 6`);
  assert.equal(docs.find((one) => one.id === 'DOC-2003').name, 'Exact Lock Photo Sheet', 'the refused correction changed the document in the office');
  totals = await readTotals();
  assert.equal(Number(totals.documents), 6, `the office counts ${totals.documents} documents after the refused correction, not 6`);
  console.log('a correction that moves a document onto a job and name the office already holds is refused, and the office keeps its own copy');

  /* ---------- Part 3: a real browser adds a document while another phone files the same document ---------- */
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
        if (data && Array.isArray(data.lockedDocuments) && data.lockedDocuments.length) browserLock = data.lockedDocuments;
      } catch (err) {
        /* an answer without a body is not counted */
      }
    });
    await signIn(page);
    await page.addStyleTag({ content: '#install-banner,#tour-invite{display:none!important}' });
    await page.evaluate(() => { location.hash = '#/admin-edit/records'; });
    await page.waitForSelector('[data-action="ae-add-record"][data-path="roofing.documents"]', { timeout: 60_000 });
    await page.locator('[data-action="ae-add-record"][data-path="roofing.documents"]').first().click();
    await page.waitForSelector('#modal-root .modal #ae-record-json', { timeout: 15_000 });
    const browserDoc = document('DOC-RACE-B', 'WO-RACE-1', 'Exact Lock Race Permit', { note: 'Browser saved this document for the race job.' });
    await page.fill('#ae-record-json', JSON.stringify(browserDoc, null, 2));
    await page.locator('#modal-root .modal button[type="submit"]').click();
    const toastText = async () => (await page.evaluate(() => document.querySelector('#toasts')?.innerText || '')).replace(/\s+/g, ' ');
    /* The browser has saved the document locally and its save is on its way
       (the app waits a moment before it saves). The other phone files the same
       document for the same job now, under its own number. */
    let savedSeen = false;
    for (let waited = 0; waited < 20_000; waited += 50) {
      if (/Record saved/i.test(await toastText())) { savedSeen = true; break; }
      await sleep(50);
    }
    assert.ok(savedSeen, `the browser did not save the document before the other phone saved: ${JSON.stringify(await toastText())}`);
    state = await readState();
    const otherDoc = document('DOC-RACE-O', 'WO-RACE-1', 'EXACT LOCK RACE PERMIT', { note: 'Other phone saved this document for the race job.' });
    const otherPost = await saveDocuments([otherDoc], Number(state.rev), state);
    assert.equal(otherPost.status, 200, `the other phone's save answered ${otherPost.status}: ${JSON.stringify(otherPost.body).slice(0, 200)}`);
    assert.ok(!(otherPost.body.lockedDocuments || []).length, `the office refused the other phone's document: ${JSON.stringify(otherPost.body.lockedDocuments || []).slice(0, 300)}`);
    const beforeBrowserSave = await officeDocs();
    assert.equal(beforeBrowserSave.length, 7, `the office holds ${beforeBrowserSave.length} documents after the other phone saved, not 7`);
    /* The browser's save lands after the other phone's. The office refuses its
       document and the browser says it was saved on another phone. */
    let lockedSeen = false;
    let lastToast = '';
    for (let waited = 0; waited < 30_000; waited += 200) {
      lastToast = await toastText();
      if (/Document saved on another phone/i.test(lastToast)) { lockedSeen = true; break; }
      await sleep(200);
    }
    assert.ok(lockedSeen, `the browser was not told its document was saved on another phone: ${JSON.stringify(lastToast)}`);
    for (let waited = 0; waited < 5_000 && !browserLock.length; waited += 200) await sleep(200);
    const refusedOne = browserLock.filter((one) => one && one.name === nameOf('WO-RACE-1', 'Exact Lock Race Permit'));
    assert.equal(refusedOne.length, 1, `the office answered the browser with ${refusedOne.length} locked documents for the race job, not 1: ${JSON.stringify(browserLock).slice(0, 400)}`);
    const refusedKey = String(refusedOne[0].id || '');
    assert.ok(refusedKey && refusedKey !== 'DOC-RACE-O', `the office refused ${refusedKey}, not the browser's own document`);
    assert.equal(refusedOne[0].heldId, 'DOC-RACE-O', `the office kept ${refusedOne[0].heldId}, not the other phone's document`);
    assert.ok(refusedOne[0].doc && refusedOne[0].doc.id === 'DOC-RACE-O', 'the office did not answer the browser with the document it kept');
    docs = await officeDocs();
    assert.equal(docs.length, 7, `the office holds ${docs.length} documents after the browser's save, not 7: ${JSON.stringify(docs.map((one) => one.id))}`);
    const raceDocs = docs.filter((one) => String(one.woId || '').trim() === 'WO-RACE-1' && String(one.name || '').trim().toLowerCase().replace(/\s+/g, ' ') === 'exact lock race permit');
    assert.equal(raceDocs.length, 1, `the office holds ${raceDocs.length} Exact Lock Race Permit documents for WO-RACE-1, not 1: ${JSON.stringify(raceDocs.map((one) => one.id))}`);
    assert.equal(raceDocs[0].id, 'DOC-RACE-O', `the office kept ${raceDocs[0].id}, not the other phone's document`);
    await sleep(4_000);
    const after = await officeDocs();
    assert.equal(after.length, 7, `a later save put ${after.length - 7} extra document(s) in the office`);
    assert.equal(after.filter((one) => String(one.woId || '').trim() === 'WO-RACE-1' && String(one.name || '').trim().toLowerCase().replace(/\s+/g, ' ') === 'exact lock race permit').length, 1, 'a later save put a second document for WO-RACE-1 in the office');
    totals = await readTotals();
    assert.equal(Number(totals.documents), 7, `the office counts ${totals.documents} documents after the browser added one, not 7`);
    /* The browser dropped its own document and took the office's document: its
       Job documents card shows the office's copy and not its own. */
    const screen = (await page.evaluate(() => document.querySelector('#app')?.innerText || '')).replace(/\s+/g, ' ');
    assert.ok(screen.includes('EXACT LOCK RACE PERMIT'), 'the Job documents card did not show the office document after the lock');
    assert.ok(!screen.includes('Exact Lock Race Permit'), 'the Job documents card still shows the refused browser document');
    await page.locator('#app .card', { hasText: 'Job documents' }).locator('[data-action="ae-browse"][data-path="roofing.documents"]').first().click();
    await page.waitForSelector('#modal-root .modal', { timeout: 10_000 });
    const modalText = (await page.evaluate(() => document.querySelector('#modal-root .modal')?.innerText || '')).replace(/\s+/g, ' ');
    assert.ok(modalText.includes('DOC-RACE-O'), `the documents collection does not show the office document DOC-RACE-O: ${JSON.stringify(modalText.slice(0, 600))}`);
    assert.ok(!modalText.includes(refusedKey), `the documents collection still shows the refused document ${refusedKey}`);
    assert.ok(modalText.includes('EXACT LOCK RACE PERMIT'), 'the documents collection did not keep the office document after the lock');
    assert.ok(!modalText.includes('Exact Lock Race Permit'), 'the documents collection still shows the refused browser document');
    console.log(`the browser's late save is locked: the office keeps one WO-RACE-1 document DOC-RACE-O, the browser takes it, and the browser is told`);
    assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  } finally {
    await browser.close();
  }
} finally {
  stop();
}
console.log('exact document lock passed: the office refuses a document it already holds for a job, so two phones save it once');
