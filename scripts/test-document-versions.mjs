// Document versioning and in-app e-signature (D6): documents keep earlier
// copies with an audit line, and signed copies carry the app's own typed-name
// signature record. No outside e-sign provider.
//
//   source scripts/browser-env.sh
//   npm run test:document-versions
//
// A pass means: the version helper keeps the earlier copy, stops at ten
// versions and skips an unchanged save; a signature record is built with the
// typed name, time, account, agreement and text fingerprint; Firefox uploads a
// file, files a new version, sees the earlier copy under Versions, and the
// office keeps v2 plus v1 with a Document version kept audit line; signing a
// permit authorization in the app saves a signature record on the signed file;
// a customer signs a quote in the app and the acceptance record carries its
// signature; the Documents screen fits a phone with no sideways scroll; and
// What's new shows tb908.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'Version2026!';
const DIR = `/tmp/tsf-doc-versions-${process.pid}`;
const PORT = 3194;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const BROWSER_PORT = 3195;
const BROWSER_ROOT = `http://127.0.0.1:${BROWSER_PORT}/`;

/* ---------- 0. Unit checks of the client helper ---------- */

const helperCode = fs.readFileSync(new URL('../src/js/doc-versions.js', import.meta.url), 'utf8');
const helper = new Function(`${helperCode}\nreturn { DOC_VERSION_LIMIT, docTextFingerprint, docVersionChanged, withDocumentVersion, signatureRecordFor };`)();
assert.equal(helper.DOC_VERSION_LIMIT, 10, 'The version limit is not ten in all');
const fp1 = helper.docTextFingerprint('Signed words');
const fp2 = helper.docTextFingerprint('Signed words');
const fp3 = helper.docTextFingerprint('Signed words changed');
assert.match(fp1, /^[0-9a-f]{16}$/, `The fingerprint is not 16 hex characters: ${fp1}`);
assert.equal(fp1, fp2, 'The same text gave two fingerprints');
assert.notEqual(fp1, fp3, 'A changed text gave the same fingerprint');

const sig = helper.signatureRecordFor({ name: '  Dana Signer ', at: '2026-12-30T12:00:00.000Z', role: 'customer', email: 'dana@example.com', method: 'In-app typed name', agreed: 'Terms ticked', text: 'Contract words' });
assert.equal(sig.typedName, 'Dana Signer');
assert.equal(sig.signedAt, '2026-12-30T12:00:00.000Z');
assert.equal(sig.signerRole, 'customer');
assert.equal(sig.signerEmail, 'dana@example.com');
assert.equal(sig.agreed, 'Terms ticked');
assert.equal(sig.fingerprint, helper.docTextFingerprint('Contract words'), 'The signature fingerprint does not match the signed words');
assert.match(sig.note, /Electronic Transactions Act/i);
const sigBehalf = helper.signatureRecordFor({ name: 'Dana Signer', at: '2026-12-30T12:00:00.000Z', onBehalf: { by: 'Owner', how: 'Walked the job on site' }, text: 'Words' });
assert.equal(sigBehalf.onBehalf.by, 'Owner');

const v1 = { id: 'DOC-1', name: 'Permit note', fileName: 'permit-note.txt', mime: 'text/plain', dataUrl: 'data:text/plain;base64,VmVyc2lvbiBvbmUgdGV4dA==', bytes: 16, size: '1 KB', typeLabel: 'Permit', woId: 'WO-1', by: 'Owner', at: '2026-12-30T10:00:00.000Z', version: 1 };
const changed = { ...v1, dataUrl: 'data:text/plain;base64,VmVyc2lvbiB0d28gdGV4dA==', at: '2026-12-30T11:00:00.000Z', note: 'Second copy' };
const moved = helper.withDocumentVersion(v1, changed, { by: 'Owner', at: '2026-12-30T11:00:00.000Z' });
assert.equal(moved.kept, true, 'A changed copy was not versioned');
assert.equal(moved.version, 2);
assert.equal(moved.keptVersion, 1);
assert.equal(moved.doc.versions.length, 1, 'The earlier copy was not kept');
assert.equal(moved.doc.versions[0].dataUrl, v1.dataUrl, 'The earlier copy lost its file');
assert.equal(moved.doc.versions[0].version, 1);
assert.equal(moved.doc.versions[0].keptBy, 'Owner');
const same = helper.withDocumentVersion(moved.doc, { ...moved.doc, note: 'Second copy' }, { by: 'Owner', at: '2026-12-30T11:30:00.000Z' });
assert.equal(same.kept, false, 'An unchanged save made a new version');
assert.equal(same.doc.version, 2, 'An unchanged save moved the version number');
assert.equal(same.doc.versions.length, 1, 'An unchanged save lost an earlier copy');
assert.equal(helper.docVersionChanged(v1, { ...v1 }), false, 'Identical copies count as changed');
assert.equal(helper.docVersionChanged(v1, { ...v1, note: 'New note' }), true, 'A note change is not counted as changed');

let rolling = v1;
for (let i = 2; i <= 13; i += 1) {
  rolling = helper.withDocumentVersion(rolling, { ...rolling, dataUrl: `data:text/plain;base64,VmVyc2lvbiB${i}`, at: `2026-12-30T12:${String(i).padStart(2, '0')}:00.000Z` }, { by: 'Owner' }).doc;
}
assert.equal(rolling.version, 13, 'The rolling version number is not 13');
assert.equal(rolling.versions.length, 9, `Expected nine earlier copies kept, got ${rolling.versions.length}`);
assert.equal(rolling.versions[rolling.versions.length - 1].version, 12, 'The newest earlier copy is not v12');
console.log('helper: fingerprint, signature record, one copy kept per change, unchanged save skipped, ten versions kept in all');

/* ---------- Local server and fixtures ---------- */

const startServer = (port, dataFile, logFile) => {
  const env = {
    ...process.env,
    PORT: String(port),
    TSF_DATA_FILE: dataFile,
    TSF_OWNER_EMAIL: OWNER,
    TSF_OWNER_PASSWORD: PASSWORD,
    RESEND_API_KEY: '',
  };
  const out = fs.openSync(logFile, 'a');
  const child = spawn(process.execPath, ['server/index.mjs'], { env, stdio: ['ignore', out, out] });
  child.on('exit', () => {
    try { fs.closeSync(out); } catch { /* ignore */ }
  });
  return child;
};

fs.mkdirSync(DIR, { recursive: true });
const server = startServer(PORT, path.join(DIR, 'store.json'), path.join(DIR, 'server.log'));
const browserServer = startServer(BROWSER_PORT, path.join(DIR, 'browser-store.json'), path.join(DIR, 'browser-server.log'));

let browser = null;
const stopAll = () => {
  try { server.kill('SIGTERM'); } catch { /* ignore */ }
  try { browserServer.kill('SIGTERM'); } catch { /* ignore */ }
  try { if (browser) browser.close().catch(() => null); } catch { /* ignore */ }
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch { /* ignore */ }
};
process.on('exit', stopAll);

async function waitReady(root, tries = 80) {
  for (let i = 0; i < tries; i += 1) {
    try {
      if ((await fetch(`${root}api/health`)).ok) return;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error(`Server ${root} did not start.`);
}

async function signIn(root, email = OWNER, password = PASSWORD) {
  const res = await fetch(`${root}api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Sign-in answered ${res.status} for ${email}`);
  const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
  assert.ok(cookie, 'Sign-in did not set a cookie');
  const base = root.replace(/\/+$/, '');
  const call = async (method, route, body) => {
    const out = await fetch(`${base}/${String(route).replace(/^\/+/, '')}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(cookie ? { cookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await out.text();
    let data = {};
    try { data = JSON.parse(text); } catch { data = { text }; }
    return { status: out.status, data, text };
  };
  return { cookie, call };
}

const jobOf = (id, address) => ({
  id,
  customer: 'Maple Version',
  customerEmail: 'maple.dv@example.com',
  customerPhone: '403-555-0121',
  address,
  city: 'Calgary',
  postal: 'T2P 1A1',
  trade: 'roofing',
  product: 'Asphalt shingles',
  colour: 'Charcoal',
  bundles: 100,
  areaSqft: 5000,
  roofType: 'gable',
  wastePct: 5,
  estimate: 24000,
  status: 'open',
  title: 'Roof replacement',
  total: 24000,
  createdAt: '2026-12-30T08:00:00.000Z',
  createdBy: 'Owner Account',
  soldBy: 'Owner Account',
  notes: 'Document version test. No real work or money.',
  materials: [],
  installed: {},
  crewLog: [],
  crewPhotos: [],
  safetySignoffs: [],
  permits: [{ typeId: 'roof-covering', label: 'Roof covering permit', addedAt: '2026-12-30T08:30:00.000Z', addedBy: 'Owner Account' }],
  auction: {
    status: 'open',
    manualPricing: true,
    pricingUnit: 'bundle',
    postedAt: '2026-12-30T08:00:00.000Z',
    endsAt: '2026-12-30T20:00:00.000Z',
    listedPerBundle: 100,
    reservePerBundle: 80,
    bids: [],
    winnerId: null,
    watchers: [],
  },
});

const seedOffice = async (root) => {
  const session = await signIn(root);
  const first = await session.call('GET', '/api/state');
  assert.equal(first.status, 200, `Reading state answered ${first.status}`);
  const data = first.data.data && typeof first.data.data === 'object' ? first.data.data : {};
  data.cleanSlate = true;
  data.resetEpoch = '2026-11-21-zero-4';
  data.version = 15;
  data.customers = [
    { id: 'CUS-DV-1', name: 'Maple Version', email: 'maple.dv@example.com', phone: '403-555-0121', address: '10 Version Way', city: 'Calgary', postal: 'T2P 1A1' },
  ];
  data.roofing = data.roofing && typeof data.roofing === 'object' ? data.roofing : {};
  data.roofing.workOrders = [jobOf('WO-DV-1', '10 Version Way')];
  data.roofing.documents = [];
  data.roofing.estimates = [];
  data.roofing.quotes = [];
  data.invoices = [];
  const saved = await session.call('PUT', '/api/state', { baseRev: first.data.rev || 0, data });
  assert.equal(saved.status, 200, `Seed save answered ${saved.status}: ${saved.data.error || ''}`);
  return session;
};

const getState = async (session) => {
  const res = await session.call('GET', '/api/state');
  assert.equal(res.status, 200, `Reading state answered ${res.status}`);
  return res.data;
};

const waitState = async (session, check, why) => {
  for (let i = 0; i < 80; i += 1) {
    const state = await getState(session);
    if (check(state.data)) return state.data;
    await sleep(200);
  }
  throw new Error(`The office state did not show ${why}`);
};

const putState = async (session, mutate) => {
  const current = await getState(session);
  const data = current.data;
  mutate(data);
  const res = await session.call('PUT', '/api/state', { baseRev: current.rev || 0, data });
  assert.equal(res.status, 200, `State save answered ${res.status}: ${res.data?.error || ''}`);
  return res.data;
};

const decodeDataUrl = (url) => {
  const raw = String(url || '');
  const comma = raw.indexOf(',');
  if (comma < 0) return '';
  const meta = raw.slice(5, comma);
  const body = raw.slice(comma + 1);
  return /;base64/i.test(meta) ? Buffer.from(body, 'base64').toString('utf8') : decodeURIComponent(body);
};

try {
  await waitReady(LOCAL);
  await waitReady(BROWSER_ROOT);

  /* ---------- 1. Server-backed office fixture ---------- */
  const session = await seedOffice(BROWSER_ROOT);
  console.log('server: office seeded with a roofing job carrying a permit type');

  /* ---------- 2. Firefox: upload, new version, versions view, audit, permit signing, phone ---------- */
  browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  const clickFor = async (clickSel, waitSel, timeout = 12_000) => {
    let lastErr = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        await page.locator(clickSel).first().click({ timeout: 8_000 });
        await page.waitForSelector(waitSel, { timeout });
        return;
      } catch (err) {
        lastErr = err;
        await page.waitForTimeout(700);
      }
    }
    throw lastErr;
  };
  await page.goto(`${BROWSER_ROOT}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await page.waitForTimeout(900);
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  const loginAnswer = page.waitForResponse((res) => res.url().endsWith('/api/login') && res.request().method() === 'POST', { timeout: 60_000 });
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  assert.equal((await loginAnswer).status(), 200, 'Browser sign-in failed');
  let signedIn = false;
  for (let i = 0; i < 40; i += 1) {
    const me = await page.evaluate(async () => (await fetch('/api/me')).json());
    if (me.signedIn) { signedIn = true; break; }
    await sleep(200);
  }
  assert.ok(signedIn, 'Browser sign-in did not open a session');

  await page.goto(`${BROWSER_ROOT}#/roofing-documents`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('[data-action="doc-upload-open"]', { timeout: 60_000 });
  await page.waitForTimeout(600);
  await clickFor('[data-action="doc-upload-open"]', '#doc-file', 12_000);
  await page.setInputFiles('#doc-file', { name: 'permit-note.txt', mimeType: 'text/plain', buffer: Buffer.from('Version one text') });
  await page.fill('#doc-note', 'First copy of the permit note');
  const uploadDone = page.waitForResponse((res) => res.url().endsWith('/api/state') && res.request().method() === 'PUT' && res.status() === 200, { timeout: 60_000 }).catch(() => null);
  await page.evaluate(() => document.querySelector('form[data-action="doc-upload-submit"] button[type="submit"]').click());
  await uploadDone;
  const uploaded = await waitState(session, (data) => {
    const docs = (data.roofing && data.roofing.documents) || [];
    return docs.some((d) => d && (d.kind || 'upload') === 'upload' && d.name === 'permit-note.txt');
  }, 'the uploaded document');
  const uploadedDoc = uploaded.roofing.documents.find((d) => d && (d.kind || 'upload') === 'upload' && d.name === 'permit-note.txt');
  assert.ok(uploadedDoc, 'The upload was not saved in the office');
  assert.equal(decodeDataUrl(uploadedDoc.dataUrl), 'Version one text', 'The uploaded file lost its contents');
  assert.equal(Number(uploadedDoc.version) || 1, 1, 'A first upload should be v1');
  console.log('Firefox: office uploads a file; the first copy is v1');

  await page.waitForSelector(`[data-action="doc-new-version-open"][data-id="${uploadedDoc.id}"]`, { timeout: 60_000 });
  await clickFor(`[data-action="doc-new-version-open"][data-id="${uploadedDoc.id}"]`, '#doc-ver-file', 12_000);
  const newVersionModal = (await page.locator('#modal-root .modal').innerText()).replace(/\s+/g, ' ');
  assert.match(newVersionModal, /The current copy stays on file as v1/i);
  await page.setInputFiles('#doc-ver-file', { name: 'permit-note-v2.txt', mimeType: 'text/plain', buffer: Buffer.from('Version two text') });
  await page.fill('#doc-ver-note', 'Revised copy with the corrected address');
  const versionSave = page.waitForResponse((res) => res.url().endsWith('/api/state') && res.request().method() === 'PUT' && res.status() === 200, { timeout: 60_000 }).catch(() => null);
  await page.evaluate(() => document.querySelector('form[data-action="doc-new-version-submit"] button[type="submit"]').click());
  await versionSave;
  const versioned = await waitState(session, (data) => {
    const docs = (data.roofing && data.roofing.documents) || [];
    const doc = docs.find((d) => d && d.id === uploadedDoc.id);
    return Boolean(doc && doc.version === 2 && Array.isArray(doc.versions) && doc.versions.length === 1);
  }, 'the new version saved as v2 with v1 kept');
  const v2Doc = versioned.roofing.documents.find((d) => d && d.id === uploadedDoc.id);
  assert.equal(v2Doc.version, 2, 'The new copy is not v2');
  assert.equal(v2Doc.versions.length, 1, 'v1 was not kept');
  assert.equal(v2Doc.versions[0].version, 1, 'The earlier copy is not numbered v1');
  assert.equal(decodeDataUrl(v2Doc.dataUrl), 'Version two text', 'The new version lost its contents');
  assert.equal(decodeDataUrl(v2Doc.versions[0].dataUrl), 'Version one text', 'The earlier copy lost its contents');
  assert.ok(v2Doc.versions[0].keptBy, 'The earlier copy does not name who kept it');
  assert.match(v2Doc.note, /Revised copy with the corrected address/);
  assert.ok((versioned.audit || []).some((line) => line && line.action === 'Document version kept' && /v1 kept/.test(line.outcome || '') && /v2 filed/.test(line.outcome || '') && line.actorRole === 'admin'), 'The Document version kept audit line is missing');
  console.log('Firefox: New version saves v2, keeps v1 with its file, and writes the Document version kept audit line');

  await page.waitForFunction((id) => Boolean(document.querySelector(`[data-action="doc-versions"][data-id="${id}"]`)), uploadedDoc.id, { timeout: 60_000 });
  const docRowText = await page.evaluate((id) => {
    const row = document.querySelector(`[data-action="doc-new-version-open"][data-id="${id}"]`)?.closest('tr');
    return row ? row.innerText.replace(/\s+/g, ' ') : '';
  }, uploadedDoc.id);
  assert.match(docRowText, /v2/i, `The documents row does not show v2: ${docRowText}`);
  await clickFor(`[data-action="doc-versions"][data-id="${uploadedDoc.id}"]`, '[data-doc-version="1"]', 12_000);
  const versionsModal = (await page.locator('#modal-root .modal').innerText()).replace(/\s+/g, ' ');
  assert.match(versionsModal, /v2 current/i);
  assert.match(versionsModal, /Earlier versions \(1\)/i);
  assert.match(versionsModal, /v1/);
  assert.match(versionsModal, /permit-note-v2\.txt/);
  assert.ok(await page.locator('[data-action="doc-version-download"][data-id="' + uploadedDoc.id + '|0"]').count() === 1, 'No download button for the earlier copy');
  const oldDownload = page.waitForEvent('download', { timeout: 40_000 }).catch(() => null);
  await page.locator('[data-action="doc-version-download"][data-id="' + uploadedDoc.id + '|0"]').click();
  const downloaded = await oldDownload;
  assert.ok(downloaded, 'Downloading the earlier copy did not start');
  assert.equal(downloaded.suggestedFilename(), 'permit-note.txt', `The earlier copy downloaded as ${downloaded.suggestedFilename()}`);
  const downloadedPath = await downloaded.path();
  if (downloadedPath) {
    assert.equal(fs.readFileSync(downloadedPath, 'utf8'), 'Version one text', 'The downloaded earlier copy has the wrong words');
  }
  console.log('Firefox: Versions lists v2 current and v1 earlier, and v1 downloads with its original words');

  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  await page.goto(`${BROWSER_ROOT}#/job/WO-DV-1`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('[data-action="permit-sign-open"]', { timeout: 60_000 });
  await page.waitForTimeout(600);
  await clickFor('[data-action="permit-sign-open"]', '#permit-sign-name', 12_000);
  await page.fill('#permit-sign-name', 'Dana Homeowner');
  await page.check('#permit-sign-agree');
  const signSave = page.waitForResponse((res) => res.url().endsWith('/api/state') && res.request().method() === 'PUT' && res.status() === 200, { timeout: 60_000 }).catch(() => null);
  await page.evaluate(() => document.querySelector('form[data-action="permit-sign"] button[type="submit"]').click());
  await signSave;
  const signedState = await waitState(session, (data) => {
    const docs = (data.roofing && data.roofing.documents) || [];
    return docs.some((d) => d && d.id === 'PERMIT-SIGNED-WO-DV-1-roof-covering' && d.signature);
  }, 'the signed permit authorization with its signature record');
  const permitDoc = signedState.roofing.documents.find((d) => d && d.id === 'PERMIT-SIGNED-WO-DV-1-roof-covering');
  assert.equal(permitDoc.signature.typedName, 'Dana Homeowner', 'The permit signature does not hold the typed name');
  assert.match(permitDoc.signature.method, /permit authorization/i);
  assert.ok(permitDoc.signature.signedAt, 'The permit signature has no time');
  assert.match(permitDoc.signature.fingerprint, /^[0-9a-f]{16}$/, 'The permit signature has no text fingerprint');
  assert.match(permitDoc.signature.note, /Electronic Transactions Act/i);
  assert.ok((signedState.audit || []).some((line) => line && line.action === 'Permit authorization signed'), 'The permit signature audit line is missing');
  console.log('Firefox: signing a permit authorization in the app saves the typed-name signature record on the signed PDF row');

  /* Versions view on the signed document. */
  await page.goto(`${BROWSER_ROOT}#/roofing-documents`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForFunction(() => /Signed in app/i.test(document.body.innerText), null, { timeout: 60_000 });
  await page.waitForSelector(`[data-action="doc-versions"][data-id="PERMIT-SIGNED-WO-DV-1-roof-covering"]`, { timeout: 60_000 });
  await clickFor(`[data-action="doc-versions"][data-id="PERMIT-SIGNED-WO-DV-1-roof-covering"]`, '[data-doc-signature]', 12_000);
  const signedModal = (await page.locator('#modal-root .modal').innerText()).replace(/\s+/g, ' ');
  assert.match(signedModal, /Signed in the app/i);
  assert.match(signedModal, /Dana Homeowner/);
  assert.match(signedModal, /permit authorization/i);
  assert.match(signedModal, /text fingerprint/i);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  console.log('Firefox: the signed document shows its in-app signature record under Versions');

  /* Phone layout: Documents screen and the Versions modal. */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  const overDocs = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overDocs <= 1, `The Documents screen scrolls ${overDocs}px sideways on a phone`);
  await page.evaluate((id) => document.querySelector(`[data-action="doc-versions"][data-id="${id}"]`)?.click(), uploadedDoc.id);
  await page.waitForSelector('#modal-root .modal', { timeout: 40_000 });
  await page.waitForTimeout(400);
  const overModal = await page.evaluate(() => {
    const doc = document.documentElement;
    const modal = document.querySelector('#modal-root .modal');
    return { page: Math.round(doc.scrollWidth - window.innerWidth), modalOver: modal ? Math.round(modal.scrollWidth - modal.clientWidth) : 0 };
  });
  assert.ok(overModal.page <= 1, `The phone page scrolls ${overModal.page}px sideways with Versions open`);
  assert.ok(overModal.modalOver <= 1, `The Versions modal scrolls ${overModal.modalOver}px sideways on a phone`);
  await page.keyboard.press('Escape');

  await page.goto(`${BROWSER_ROOT}#/change-log`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('[data-change="tb908"]', { timeout: 60_000 });
  const whatsNewText = (await page.locator('[data-change="tb908"]').innerText()).replace(/\s+/g, ' ');
  assert.match(whatsNewText, /Document versions and in-app signatures/i);
  assert.equal(pageErrors.length, 0, `The browser reported errors: ${pageErrors.join(' | ')}`);
  console.log("Firefox: phone layout fits with 0px sideways; What's new shows tb908");

  /* ---------- 3. Local-first customer signs a quote: acceptance carries a signature ---------- */
  const lp = await browser.newContext({ viewport: { width: 1280, height: 950 } });
  const lpage = await lp.newPage();
  const lErrors = [];
  lpage.on('pageerror', (err) => lErrors.push(err.message));
  const TARGET = `${BROWSER_ROOT}`;
  const KEY = 'tsf-viking-demo-v1';
  const RUN = Date.now();
  const now = Date.now();
  const HOUR = 36e5;
  const EMAIL = `acceptance.${RUN}@example.com`;
  const NAME = 'Dana Acceptance';
  const WO = `WO-QACC-${RUN}`;
  const EST = `EST-QACC-${RUN}`;
  const QUOTE = `Q-QACC-${RUN}`;
  const PRICE = 24000;
  const JOB = {
    id: WO, customer: NAME, customerEmail: EMAIL, address: '9 Signature Way', city: 'Calgary', trade: 'roofing',
    product: 'Asphalt shingles', colour: 'Charcoal', bundles: 100, areaSqft: 5000, roofType: 'gable', wastePct: 5,
    estimate: PRICE, status: 'open', quoteId: QUOTE, createdAt: new Date(now).toISOString(), createdBy: 'Test Sales 1',
    soldBy: 'Test Sales 1', notes: 'Quote acceptance test. No real work or money.', materials: [], installed: {},
    crewLog: [], crewPhotos: [], permits: [], safetySignoffs: [],
    auction: { status: 'open', manualPricing: true, pricingUnit: 'bundle', postedAt: new Date(now - 2 * HOUR).toISOString(), endsAt: new Date(now + 6 * HOUR).toISOString(), listedPerBundle: 100, reservePerBundle: 80, bids: [], winnerId: null, watchers: [] },
  };
  const ESTIMATE = {
    id: EST, woId: WO, quoteId: QUOTE, customer: NAME, customerEmail: EMAIL, address: '9 Signature Way', city: 'Calgary',
    trade: 'roofing', product: 'Asphalt shingles', colour: 'Charcoal', estimate: PRICE, units: 100, unitsLabel: 'bundles',
    at: new Date(now - 2 * HOUR).toISOString(), sentAt: new Date(now - 2 * HOUR).toISOString(),
  };
  const QUOTE_ROW = {
    id: QUOTE, estimateId: EST, customer: NAME, customerEmail: EMAIL, address: '9 Signature Way', city: 'Calgary',
    trade: 'roofing', tradeLabel: 'Roofing', estimate: PRICE, areaSqft: 5000, units: 100, unitsLabel: 'bundles',
    product: 'Asphalt shingles', sentAt: new Date(now - 2 * HOUR).toISOString(), status: 'sent',
  };
  await lpage.route('**/api/**', (route) => route.abort());
  await lpage.goto(TARGET, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await lpage.waitForSelector('#app .shell, #app .auth-shell', { timeout: 60_000 });
  await lpage.waitForTimeout(500);
  await lpage.evaluate(async (key) => {
    localStorage.removeItem(key);
    await new Promise((resolve) => {
      const req = indexedDB.deleteDatabase('tsf-demo-store');
      req.onsuccess = resolve;
      req.onerror = resolve;
      req.onblocked = resolve;
    });
  }, KEY);
  await lpage.goto('about:blank');
  await lpage.goto(`${TARGET}#/customer`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await lpage.waitForSelector('#app .shell, #app .auth-shell', { timeout: 60_000 });
  await lpage.waitForTimeout(500);
  await lpage.waitForSelector('#cu-name', { timeout: 60_000 });
  await lpage.fill('#cu-name', NAME);
  await lpage.fill('#cu-email', EMAIL);
  await lpage.fill('#cu-password', 'RooftopChatter2026');
  await lpage.locator('form[data-action="cust-signup"] button[type="submit"]').click();
  await lpage.waitForFunction(({ key, email }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    return String(state.customerSession || '').toLowerCase() === email;
  }, { key: KEY, email: EMAIL }, { timeout: 60_000 });
  await lpage.waitForTimeout(600);
  await lpage.evaluate(({ key, job, estimate, quote }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    state.roofing = state.roofing || {};
    state.roofing.workOrders = [job, ...(state.roofing.workOrders || []).filter((w) => w && w.id !== job.id)];
    state.roofing.estimates = [estimate, ...(state.roofing.estimates || []).filter((e) => e && e.id !== estimate.id)];
    state.roofing.quotes = [quote, ...(state.roofing.quotes || []).filter((q) => q && q.id !== quote.id)];
    state.roofing.documents = (state.roofing.documents || []).filter((d) => d && d.woId !== job.id);
    state.customers = [{
      id: `CUS-QACC-${job.id}`, name: job.customer, email: job.customerEmail, address: job.address, city: job.city, testAccount: true,
    }, ...(state.customers || []).filter((c) => c && String(c.email || '').toLowerCase() !== String(job.customerEmail).toLowerCase())];
    localStorage.setItem(key, JSON.stringify(state));
  }, { key: KEY, job: JOB, estimate: ESTIMATE, quote: QUOTE_ROW });
  await lpage.goto('about:blank');
  await lpage.goto(`${TARGET}#/customer-estimates`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await lpage.waitForSelector('#app .shell, #app .auth-shell', { timeout: 60_000 });
  await lpage.waitForTimeout(500);
  const acceptButton = lpage.locator(`#app .quote-card [data-action="cust-estimate-open"][data-id="${EST}"]`).first();
  await acceptButton.waitFor({ timeout: 60_000 });
  await acceptButton.click();
  await lpage.waitForSelector('#modal-root .modal', { timeout: 40_000 });
  await lpage.locator('#cst-est-agree').check();
  await lpage.locator('#cst-est-name').fill(NAME);
  await lpage.locator('form[data-action="cust-estimate-sign"] button[type="submit"]').click();
  await lpage.waitForTimeout(900);
  const acceptance = await lpage.evaluate(({ key, woId, quoteId }) => {
    const state = JSON.parse(localStorage.getItem(key) || '{}');
    const doc = (state.roofing?.documents || []).find((d) => d && d.woId === woId && d.kind === 'acceptance');
    return doc ? { id: doc.id, quoteNo: doc.quoteNo, version: Number(doc.version) || 1, signature: doc.signature || null } : null;
  }, { key: KEY, woId: WO, quoteId: QUOTE });
  assert.ok(acceptance, 'Signing the quote did not file an acceptance record');
  assert.equal(acceptance.id, `ACCEPT-${QUOTE}`);
  assert.equal(acceptance.version, 1, 'The first quote acceptance should be v1');
  assert.ok(acceptance.signature, 'The quote acceptance record has no signature record');
  assert.equal(acceptance.signature.typedName, NAME, 'The quote acceptance signature does not hold the typed name');
  assert.equal(acceptance.signature.signerRole, 'customer');
  assert.equal(acceptance.signature.signerEmail, EMAIL);
  assert.match(acceptance.signature.method, /quote acceptance/i);
  assert.match(acceptance.signature.fingerprint, /^[0-9a-f]{16}$/, 'The quote acceptance signature has no text fingerprint');
  assert.match(acceptance.signature.agreed, /Quote terms accepted/i);
  assert.equal(lErrors.length, 0, `The customer browser reported errors: ${lErrors.join(' | ')}`);
  console.log('Firefox: customer signs a quote in the app; the acceptance record carries the signature and its fingerprint');

  console.log('document versions passed: helper limits, new version and Versions UI, audit line, in-app signatures on a permit and a quote, phone layout, and tb908 What\'s new');
  if (browser) {
    await browser.close().catch(() => null);
    browser = null;
  }
  stopAll();
} catch (err) {
  try {
    if (fs.existsSync(path.join(DIR, 'server.log'))) console.error('server log tail:\n' + fs.readFileSync(path.join(DIR, 'server.log'), 'utf8').slice(-1200));
    if (fs.existsSync(path.join(DIR, 'browser-server.log'))) console.error('browser server log tail:\n' + fs.readFileSync(path.join(DIR, 'browser-server.log'), 'utf8').slice(-800));
  } catch { /* ignore */ }
  throw err;
}
