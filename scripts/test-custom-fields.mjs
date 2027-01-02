// Custom fields (D4): administrators add their own fields to jobs and customers,
// the sales team and administrators fill the values, and the values show on the
// job page and the customer file.
//
//   source scripts/browser-env.sh
//   npm run test:custom-fields
//
// A pass means: refusals and permissions are right; the limits and validation
// hold; add, edit, retire and restore work and write audit lines; a device save
// cannot rename or drop field definitions; values saved on a job and a customer
// survive a retire; the admin screen, job form, customer form and phone layout
// work in Firefox; and What's new shows tb906.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'CustomField2026!';
const DIR = `/tmp/tsf-custom-fields-${process.pid}`;
const PORT = 3186;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const BROWSER_PORT = 3187;
const BROWSER_ROOT = `http://127.0.0.1:${BROWSER_PORT}/`;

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
  const call = async (method, route, body, useCookie = cookie) => {
    const out = await fetch(`${base}/${String(route).replace(/^\/+/, '')}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(useCookie ? { cookie: useCookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await out.text();
    let data = {};
    try { data = JSON.parse(text); } catch { data = { text }; }
    return { status: out.status, data, text, headers: out.headers };
  };
  return { cookie, call };
}

const seedOffice = async (root) => {
  const session = await signIn(root);
  const first = await session.call('GET', '/api/state');
  assert.equal(first.status, 200, `Reading state answered ${first.status}`);
  const data = first.data.data && typeof first.data.data === 'object' ? first.data.data : {};
  data.cleanSlate = true;
  data.resetEpoch = '2026-11-21-zero-4';
  data.version = 15;
  data.customers = [
    { id: 'CUS-CF-1', name: 'Maple Custom', email: 'maple.cf@example.com', phone: '403-555-0111', address: '10 Maple Way', city: 'Calgary', postal: 'T2P 1A1' },
    { id: 'CUS-CF-2', name: 'Second Custom', email: 'second.cf@example.com', phone: '403-555-0112', address: '20 Second St', city: 'Edmonton', postal: 'T5J 1A1' },
  ];
  data.roofing = data.roofing && typeof data.roofing === 'object' ? data.roofing : {};
  data.roofing.workOrders = [
    {
      id: 'WO-CF-1', customer: 'Maple Custom', customerEmail: 'maple.cf@example.com', customerPhone: '403-555-0111',
      address: '10 Maple Way', city: 'Calgary', postal: 'T2P 1A1', trade: 'roofing', status: 'open',
      title: 'Roof repair', total: 1000,
    },
  ];
  const saved = await session.call('PUT', '/api/state', { baseRev: first.data.rev || 0, data });
  assert.equal(saved.status, 200, `Seed save answered ${saved.status}: ${saved.data.error || ''}`);
  return session;
};

const getState = async (session, root = LOCAL) => {
  const res = await session.call('GET', '/api/state');
  assert.equal(res.status, 200, `Reading state answered ${res.status}`);
  return res.data;
};

const waitState = async (session, check, why) => {
  for (let i = 0; i < 40; i += 1) {
    const state = await getState(session);
    if (check(state.data)) return state.data;
    await sleep(200);
  }
  throw new Error(`The office state did not show ${why}`);
};

const saveState = async (session, data) => {
  const current = await getState(session);
  const res = await session.call('PUT', '/api/state', { baseRev: current.rev || 0, data });
  assert.equal(res.status, 200, `State save answered ${res.status}: ${res.data?.error || ''}`);
  return res.data;
};

const fieldsFrom = async (session, root = LOCAL) => {
  const res = await session.call('GET', '/api/custom-fields');
  assert.equal(res.status, 200, `Reading custom fields answered ${res.status}`);
  assert.equal(res.data.ok, true);
  return res.data.fields || [];
};

try {
  await waitReady(LOCAL);
  await waitReady(BROWSER_ROOT);
  const session = await seedOffice(LOCAL);

  /* ---------- 1. Permissions and refusals ---------- */

  const anonGet = await fetch(`${LOCAL}api/custom-fields`);
  assert.equal(anonGet.status, 401, `A signed-out read was answered ${anonGet.status}`);
  const anonPost = await fetch(`${LOCAL}api/custom-fields`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ label: 'Anon field', target: 'job', type: 'text' }),
  });
  assert.equal(anonPost.status, 401, `A signed-out write was answered ${anonPost.status}`);

  const signup = await fetch(`${LOCAL}api/signup`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Custom Field Customer', email: 'cf.customer@example.com', password: 'CustomerPass2026!', phone: '403-555-0199' }),
  });
  assert.equal(signup.status, 201, `Customer sign-up answered ${signup.status}`);
  const customerCookie = (signup.headers.get('set-cookie') || '').split(';')[0];
  const custGet = await session.call('GET', '/api/custom-fields', undefined, customerCookie);
  assert.equal(custGet.status, 403, `A customer read was answered ${custGet.status}`);
  const custPost = await session.call('POST', '/api/custom-fields', { label: 'Customer field', target: 'job', type: 'text' }, customerCookie);
  assert.equal(custPost.status, 403, `A customer write was answered ${custPost.status}`);

  const madeSales = await session.call('POST', '/api/staff/login', { email: 'sales.cf@example.com', name: 'Sales Custom', password: 'SalesCustom2026!', role: 'sales' });
  assert.ok([200, 201].includes(madeSales.status), `Making a sales account answered ${madeSales.status}`);
  const sales = await signIn(LOCAL, 'sales.cf@example.com', 'SalesCustom2026!');
  const salesGet = await sales.call('GET', '/api/custom-fields');
  assert.equal(salesGet.status, 200, `A sales read was answered ${salesGet.status}`);
  assert.deepEqual(salesGet.data.fields, []);
  const salesPost = await sales.call('POST', '/api/custom-fields', { label: 'Sales field', target: 'job', type: 'text' });
  assert.equal(salesPost.status, 403, `A sales write was answered ${salesPost.status}`);

  const madeAdmin = await session.call('POST', '/api/staff/login', { email: 'second.admin@example.com', name: 'Second Admin', password: 'SecondAdmin2026!', role: 'admin' });
  assert.ok([200, 201].includes(madeAdmin.status), `Making a second administrator answered ${madeAdmin.status}`);
  const secondAdmin = await signIn(LOCAL, 'second.admin@example.com', 'SecondAdmin2026!');
  const secondGet = await secondAdmin.call('GET', '/api/custom-fields');
  assert.equal(secondGet.status, 200, `A second administrator read was answered ${secondGet.status}`);
  console.log('permissions: signed-out and customer calls are refused; sales may read but not change; a second administrator may read');

  /* ---------- 2. Validation and limits on a field ---------- */

  const badPayloads = [
    [{ target: 'job', type: 'text' }, 'a blank label'],
    [{ label: 'x'.repeat(61), target: 'job', type: 'text' }, 'a label over 60 characters'],
    [{ label: 'Bad target', target: 'invoice', type: 'text' }, 'an unknown record type'],
    [{ label: 'Bad type', target: 'job', type: 'money' }, 'an unknown field type'],
    [{ label: 'No choices', target: 'job', type: 'select' }, 'a choice list with no choices'],
    [{ label: 'Too many', target: 'job', type: 'select', options: Array.from({ length: 13 }, (_, i) => `Choice ${i + 1}`).join(', ') }, 'a choice list over 12 choices'],
    [{ label: 'Long choice', target: 'job', type: 'select', options: 'x'.repeat(41) }, 'a choice over 40 characters'],
  ];
  for (const [payload, why] of badPayloads) {
    const res = await session.call('POST', '/api/custom-fields', payload);
    assert.equal(res.status, 400, `${why} was answered ${res.status}`);
    assert.ok(res.data && res.data.error, `${why} gave no plain error`);
  }
  const badAction = await session.call('POST', '/api/custom-fields', { action: 'delete', id: 'CF-000000' });
  assert.equal(badAction.status, 400, `A bad action was answered ${badAction.status}`);
  const unknownRetire = await session.call('POST', '/api/custom-fields', { action: 'retire', id: 'CF-000000' });
  assert.equal(unknownRetire.status, 400, `Retiring an unknown field was answered ${unknownRetire.status}`);
  const unknownRestore = await session.call('POST', '/api/custom-fields', { action: 'restore', id: 'CF-000000' });
  assert.equal(unknownRestore.status, 400, `Restoring an unknown field was answered ${unknownRestore.status}`);
  console.log('validation: blank or long labels, bad types, bad choices and unknown fields are refused with a plain error');

  /* ---------- 3. Add, edit, retire, restore and the audit trail ---------- */

  const add = async (payload, expectedStatus = 201) => {
    const res = await session.call('POST', '/api/custom-fields', payload);
    assert.equal(res.status, expectedStatus, `Adding ${payload.label} answered ${res.status}: ${res.data?.error || ''}`);
    return res.data;
  };

  const siteAdd = await add({ label: 'Site contact', target: 'job', type: 'text' });
  assert.match(siteAdd.field.id, /^CF-[A-F0-9]{6}$/, `Unexpected field id ${siteAdd.field.id}`);
  assert.equal(siteAdd.field.target, 'job');
  assert.equal(siteAdd.field.type, 'text');
  assert.deepEqual(siteAdd.field.options, []);
  assert.ok(siteAdd.audit, 'Adding a field gave no audit ref');
  const siteId = siteAdd.field.id;

  const dupJob = await session.call('POST', '/api/custom-fields', { label: 'site contact', target: 'job', type: 'text' });
  assert.equal(dupJob.status, 400, `A duplicate label on jobs was answered ${dupJob.status}`);
  const customerSite = await add({ label: 'Site contact', target: 'customer', type: 'text' });
  assert.match(customerSite.field.id, /^CF-[A-F0-9]{6}$/);
  assert.notEqual(customerSite.field.id, siteId, 'A customer field reused the job field id');

  const accessAdd = await add({ label: 'Access', target: 'job', type: 'select', options: 'Front door, Back gate' });
  assert.deepEqual(accessAdd.field.options, ['Front door', 'Back gate']);
  const accessId = accessAdd.field.id;

  const editImmutable = await session.call('POST', '/api/custom-fields', { id: accessId, label: 'Access', target: 'customer' });
  assert.equal(editImmutable.status, 400, `Changing a field's record type was answered ${editImmutable.status}`);
  assert.match(editImmutable.text, /stay the same/i);
  const editType = await session.call('POST', '/api/custom-fields', { id: accessId, label: 'Access', type: 'text' });
  assert.equal(editType.status, 400, `Changing a field's type was answered ${editType.status}`);
  const editDup = await session.call('POST', '/api/custom-fields', { id: accessId, label: 'Site contact' });
  assert.equal(editDup.status, 400, `Renaming to a duplicate label was answered ${editDup.status}`);
  const editSame = await session.call('POST', '/api/custom-fields', { id: accessId, label: 'Access', options: 'Front door, Back gate' });
  assert.equal(editSame.status, 200, `An unchanged edit was answered ${editSame.status}`);
  assert.equal(editSame.data.changed, false, 'An unchanged edit said it changed');
  const editAccess = await session.call('POST', '/api/custom-fields', { id: accessId, label: 'Access point', options: 'Back gate, Side door' });
  assert.equal(editAccess.status, 200, `Editing Access answered ${editAccess.status}`);
  assert.equal(editAccess.data.changed, true);
  assert.equal(editAccess.data.field.label, 'Access point');
  assert.equal(editAccess.data.field.type, 'select');
  assert.deepEqual(editAccess.data.field.options, ['Back gate', 'Side door']);

  const permitAdd = await add({ label: 'Permit needed', target: 'job', type: 'yesno' });
  const permitId = permitAdd.field.id;
  const poAdd = await add({ label: 'PO number', target: 'customer', type: 'text' });
  const poId = poAdd.field.id;
  const billingAdd = await add({ label: 'Billing contact', target: 'customer', type: 'text' });
  const billingId = billingAdd.field.id;
  const legacyAdd = await add({ label: 'Legacy field', target: 'job', type: 'text' });
  const legacyId = legacyAdd.field.id;

  const retirePermit = await session.call('POST', '/api/custom-fields', { action: 'retire', id: permitId });
  assert.equal(retirePermit.status, 200, `Retiring Permit needed answered ${retirePermit.status}`);
  assert.ok(retirePermit.data.field.archivedAt, 'Retire did not set archivedAt');
  const restorePermit = await session.call('POST', '/api/custom-fields', { action: 'restore', id: permitId });
  assert.equal(restorePermit.status, 200, `Restoring Permit needed answered ${restorePermit.status}`);
  assert.equal(restorePermit.data.field.archivedAt, null, 'Restore did not clear archivedAt');

  /* Values saved on records; the definitions come from the live state. */
  const seeded = await getState(session);
  const seededData = seeded.data;
  assert.equal(Array.isArray(seededData.customFields), true, 'State did not include the custom field definitions');
  const job = seededData.roofing.workOrders.find((w) => w.id === 'WO-CF-1');
  const customer = seededData.customers.find((c) => c.id === 'CUS-CF-1');
  assert.ok(job && customer, 'Seeded job or customer is missing');
  job.customFields = { [siteId]: 'Jane Site', [accessId]: 'Side door', [permitId]: 'yes', [legacyId]: 'Legacy value' };
  customer.customFields = { [poId]: 'PO-1234', [billingId]: 'Accounts Payable', [customerSite.field.id]: 'Maple head office' };
  await saveState(session, seededData);

  const retiredLegacy = await session.call('POST', '/api/custom-fields', { action: 'retire', id: legacyId });
  assert.equal(retiredLegacy.status, 200, `Retiring Legacy field answered ${retiredLegacy.status}`);
  const whileRetired = await getState(session);
  const retiredJob = whileRetired.data.roofing.workOrders.find((w) => w.id === 'WO-CF-1');
  assert.equal(retiredJob.customFields[legacyId], 'Legacy value', 'Retiring a field dropped its saved value');
  const retiredDef = (whileRetired.data.customFields || []).find((f) => f.id === legacyId);
  assert.ok(retiredDef && retiredDef.archivedAt, 'The retired field is missing from the definitions');
  const restoredLegacy = await session.call('POST', '/api/custom-fields', { action: 'restore', id: legacyId });
  assert.equal(restoredLegacy.status, 200, `Restoring Legacy field answered ${restoredLegacy.status}`);
  const afterRestore = await getState(session);
  assert.equal(afterRestore.data.roofing.workOrders.find((w) => w.id === 'WO-CF-1').customFields[legacyId], 'Legacy value', 'Restoring a field lost its saved value');

  /* A device save tries to replace the definitions and change a value: the
     definitions must stay as the office holds them, while the values save. */
  const tamper = await getState(session);
  const tamperData = tamper.data;
  const beforeIds = (tamperData.customFields || []).map((f) => f.id).sort();
  tamperData.customFields = [{ id: 'CF-BADBAD', label: 'Injected field', target: 'job', type: 'text', options: [], createdAt: new Date().toISOString() }];
  const tamperJob = tamperData.roofing.workOrders.find((w) => w.id === 'WO-CF-1');
  const tamperCustomer = tamperData.customers.find((c) => c.id === 'CUS-CF-1');
  tamperJob.customFields[siteId] = 'Sam Site';
  tamperCustomer.customFields[poId] = 'PO-5678';
  await saveState(session, tamperData);
  const afterTamper = await getState(session);
  const afterIds = (afterTamper.data.customFields || []).map((f) => f.id).sort();
  assert.deepEqual(afterIds, beforeIds, 'A device save changed the custom field definitions');
  assert.equal((afterTamper.data.customFields || []).some((f) => f.id === 'CF-BADBAD'), false, 'A device save injected a custom field');
  assert.equal(afterTamper.data.roofing.workOrders.find((w) => w.id === 'WO-CF-1').customFields[siteId], 'Sam Site', 'A job custom field value did not save');
  assert.equal(afterTamper.data.customers.find((c) => c.id === 'CUS-CF-1').customFields[poId], 'PO-5678', 'A customer custom field value did not save');

  const trail = await session.call('GET', '/api/audit/trail');
  assert.equal(trail.status, 200, `Reading the audit trail answered ${trail.status}`);
  assert.match(trail.text, /Custom field added/);
  assert.match(trail.text, /Custom field changed/);
  assert.match(trail.text, /Custom field retired/);
  assert.match(trail.text, /Custom field restored/);
  assert.match(trail.text, /Site contact/);
  console.log('add, edit, retire and restore work; values stay when a field is retired; a device save keeps the office definitions; audit lines are written');

  /* ---------- 4. The 20 active field limit ---------- */

  const tempA = await add({ label: 'Temp A', target: 'job', type: 'text' });
  const tempB = await add({ label: 'Temp B', target: 'job', type: 'text' });
  for (const id of [tempA.field.id, tempB.field.id]) {
    const res = await session.call('POST', '/api/custom-fields', { action: 'retire', id });
    assert.equal(res.status, 200, `Retiring a temp field answered ${res.status}`);
  }
  let fields = await fieldsFrom(session);
  let active = fields.filter((f) => !f.archivedAt).length;
  let n = 1;
  let lastLimitId = '';
  while (active < 20) {
    const made = await add({ label: `Limit field ${n}`, target: 'job', type: 'text' });
    lastLimitId = made.field.id;
    active += 1;
    n += 1;
  }
  assert.equal(active, 20, `Expected 20 active fields, got ${active}`);
  const over = await session.call('POST', '/api/custom-fields', { label: 'Over limit', target: 'job', type: 'text' });
  assert.equal(over.status, 400, `A 21st active field was answered ${over.status}`);
  assert.match(over.text, /20 active custom fields/i);
  const restoreFull = await session.call('POST', '/api/custom-fields', { action: 'restore', id: tempA.field.id });
  assert.equal(restoreFull.status, 400, `Restoring a field while 20 were active was answered ${restoreFull.status}`);
  const retireOne = await session.call('POST', '/api/custom-fields', { action: 'retire', id: lastLimitId });
  assert.equal(retireOne.status, 200, `Retiring one field at the limit answered ${retireOne.status}`);
  const restoreA = await session.call('POST', '/api/custom-fields', { action: 'restore', id: tempA.field.id });
  assert.equal(restoreA.status, 200, `Restoring Temp A after retiring one was answered ${restoreA.status}`);
  const restoreB = await session.call('POST', '/api/custom-fields', { action: 'restore', id: tempB.field.id });
  assert.equal(restoreB.status, 400, `Restoring Temp B while 20 were active was answered ${restoreB.status}`);
  fields = await fieldsFrom(session);
  assert.equal(fields.filter((f) => !f.archivedAt).length, 20, 'The active count did not stay at 20');
  console.log('limits: 20 active fields; a 21st is refused; retiring one lets another in');

  /* ---------- 5. Browser: admin screen, values on a job and a customer, phone ---------- */

  const browserSession = await seedOffice(BROWSER_ROOT);
  const bAdd = async (payload) => {
    const res = await browserSession.call('POST', '/api/custom-fields', payload);
    assert.equal(res.status, 201, `Browser fixture field ${payload.label} answered ${res.status}: ${res.data?.error || ''}`);
    return res.data.field;
  };
  const bSite = await bAdd({ label: 'Site contact', target: 'job', type: 'text' });
  const bAccess = await bAdd({ label: 'Access', target: 'job', type: 'select', options: 'Front door, Back gate' });
  const bPo = await bAdd({ label: 'PO number', target: 'customer', type: 'text' });
  const bBilling = await bAdd({ label: 'Billing contact', target: 'customer', type: 'text' });
  const bOld = await bAdd({ label: 'Old field', target: 'customer', type: 'text' });
  const bState = await getState(browserSession);
  bState.data.roofing.workOrders.find((w) => w.id === 'WO-CF-1').customFields = { [bSite.id]: 'Jane Site', [bAccess.id]: 'Front door' };
  bState.data.customers.find((c) => c.id === 'CUS-CF-1').customFields = { [bPo.id]: 'PO-7788', [bBilling.id]: 'Accounts', [bOld.id]: 'Legacy' };
  await saveState(browserSession, bState.data);
  const bRetire = await browserSession.call('POST', '/api/custom-fields', { action: 'retire', id: bOld.id });
  assert.equal(bRetire.status, 200, `Browser fixture retire answered ${bRetire.status}`);

  browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.goto(`${BROWSER_ROOT}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.waitForTimeout(900);
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  const loginAnswer = page.waitForResponse((res) => res.url().endsWith('/api/login') && res.request().method() === 'POST', { timeout: 20_000 });
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  assert.equal((await loginAnswer).status(), 200, 'Browser sign-in failed');
  let signedIn = false;
  for (let i = 0; i < 40; i += 1) {
    const me = await page.evaluate(async () => (await fetch('/api/me')).json());
    if (me.signedIn) { signedIn = true; break; }
    await sleep(200);
  }
  assert.ok(signedIn, 'Browser sign-in did not open a session');

  const adminFieldsLoaded = page.waitForResponse((res) => res.url().endsWith('/api/custom-fields') && res.request().method() === 'GET', { timeout: 20_000 }).catch(() => null);
  await page.goto(`${BROWSER_ROOT}#/custom-fields`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#custom-fields-list', { timeout: 20_000 });
  await adminFieldsLoaded;
  await page.waitForTimeout(900);
  await page.waitForFunction(() => /Site contact/.test(document.querySelector('#custom-fields-list')?.innerText || ''), null, { timeout: 20_000 });
  const adminText = (await page.locator('#custom-fields-add').innerText()) + '\n' + (await page.locator('#custom-fields-limits').innerText());
  assert.match(adminText, /Add a custom field/i);
  assert.match(adminText, /Up to 20 active fields in the office/i);
  const activeBefore = await page.locator('#custom-fields-list').innerText();
  assert.match(activeBefore, /Site contact/);
  assert.match(activeBefore, /Access/);
  assert.match(activeBefore, /PO number/);
  assert.match(await page.locator('#custom-fields-retired').innerText(), /Old field/, 'The retired field is missing from the retired list');

  await page.fill('#cf-label', 'Gate code');
  await page.selectOption('#cf-target', 'job');
  await page.selectOption('#cf-type', 'text');
  const addAnswer = page.waitForResponse((res) => res.url().endsWith('/api/custom-fields') && res.request().method() === 'POST', { timeout: 15_000 });
  await page.locator('[data-action="custom-field-add"]').click();
  const addRes = await addAnswer;
  assert.equal(addRes.status(), 201, `The Add custom field button answered ${addRes.status()}`);
  await page.waitForFunction(() => /Gate code/.test(document.querySelector('#custom-fields-list')?.innerText || ''), null, { timeout: 20_000 });
  const afterAddFields = await fieldsFrom(browserSession, BROWSER_ROOT);
  const gateDef = afterAddFields.find((f) => f.label === 'Gate code');
  assert.ok(gateDef && gateDef.target === 'job' && gateDef.type === 'text', 'The added field was not saved on the server');

  const gateRow = page.locator(`#custom-fields-list tr[data-cf-field-id="${gateDef.id}"]`);
  await gateRow.locator('[data-action="custom-field-edit-open"]').click();
  await page.waitForSelector('form[data-action="custom-field-edit-submit"]', { timeout: 15_000 });
  await page.fill('#cf-edit-label', 'Crew gate code');
  await page.locator('form[data-action="custom-field-edit-submit"] button[type="submit"]').click();
  await page.waitForFunction((id) => {
    const row = document.querySelector(`#custom-fields-list tr[data-cf-field-id="${id}"]`);
    return row && /Crew gate code/.test(row.innerText);
  }, gateDef.id, { timeout: 20_000 });

  const accessRow = page.locator(`#custom-fields-list tr[data-cf-field-id="${bAccess.id}"]`);
  await accessRow.locator('[data-action="custom-field-edit-open"]').click();
  await page.waitForSelector('#cf-edit-options', { timeout: 15_000 });
  assert.equal(await page.inputValue('#cf-edit-options'), 'Front door, Back gate');
  await page.fill('#cf-edit-options', 'Front door, Back gate, Side door');
  await page.locator('form[data-action="custom-field-edit-submit"] button[type="submit"]').click();
  await page.waitForFunction((id) => {
    const row = document.querySelector(`#custom-fields-list tr[data-cf-field-id="${id}"]`);
    return row && /Side door/.test(row.innerText);
  }, bAccess.id, { timeout: 20_000 });

  await page.locator(`#custom-fields-list tr[data-cf-field-id="${gateDef.id}"] [data-action="custom-field-retire"]`).click();
  await page.waitForFunction((id) => {
    const row = document.querySelector(`#custom-fields-retired tr[data-cf-field-id="${id}"]`);
    return row && /Crew gate code/.test(row.innerText);
  }, gateDef.id, { timeout: 20_000 });
  await page.locator(`#custom-fields-retired tr[data-cf-field-id="${gateDef.id}"] [data-action="custom-field-restore"]`).click();
  await page.waitForFunction((id) => {
    const row = document.querySelector(`#custom-fields-list tr[data-cf-field-id="${id}"]`);
    return row && /Crew gate code/.test(row.innerText);
  }, gateDef.id, { timeout: 20_000 });
  const browserFields = await fieldsFrom(browserSession, BROWSER_ROOT);
  assert.equal(browserFields.find((f) => f.id === bAccess.id).options.includes('Side door'), true, 'The edited choice list did not save');
  assert.equal(Boolean(browserFields.find((f) => f.id === gateDef.id).archivedAt), false, 'The restored field is still retired on the server');
  assert.equal(browserFields.find((f) => f.id === gateDef.id).label, 'Crew gate code', 'The edited label did not save on the server');
  console.log('Firefox admin screen: add, edit a label, edit choices, retire and restore work and reach the server');

  await page.goto(`${BROWSER_ROOT}#/job/WO-CF-1`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#job-custom-fields', { timeout: 20_000 });
  await page.waitForFunction(() => /Crew gate code/.test(document.querySelector('#job-custom-fields')?.innerText || ''), null, { timeout: 20_000 });
  const jobCard = (await page.locator('#job-custom-fields').innerText()).replace(/\s+/g, ' ');
  assert.match(jobCard, /Site contact/);
  assert.match(jobCard, /Jane Site/);
  assert.match(jobCard, /Access/);
  assert.match(jobCard, /Front door/);
  assert.match(jobCard, /Crew gate code/);
  await page.locator('#job-custom-fields [data-action="wo-edit-job"]').click();
  await page.waitForSelector(`#ej-cf-${bSite.id}`, { timeout: 20_000 });
  await page.fill(`#ej-cf-${bSite.id}`, 'Sam Site');
  await page.fill(`#ej-cf-${gateDef.id}`, '4321');
  await page.evaluate(() => document.querySelector('form[data-action="wo-edit-job-submit"] button[type="submit"]').click());
  await page.waitForFunction(() => !document.querySelector('form[data-action="wo-edit-job-submit"]'), null, { timeout: 20_000 });
  await page.waitForFunction(() => /Sam Site/.test(document.querySelector('#job-custom-fields')?.innerText || ''), null, { timeout: 20_000 });
  const jobAfter = (await page.locator('#job-custom-fields').innerText()).replace(/\s+/g, ' ');
  assert.match(jobAfter, /4321/);
  assert.match(jobAfter, /Front door/);
  const savedJobData = await waitState(browserSession, (data) => {
    const row = data.roofing.workOrders.find((w) => w.id === 'WO-CF-1');
    return row && row.customFields && row.customFields[bSite.id] === 'Sam Site' && row.customFields[gateDef.id] === '4321';
  }, 'the saved job custom fields');
  const savedBrowserJob = savedJobData.roofing.workOrders.find((w) => w.id === 'WO-CF-1');
  assert.equal(savedBrowserJob.customFields[bSite.id], 'Sam Site', 'The job custom field did not save from the edit form');
  assert.equal(savedBrowserJob.customFields[gateDef.id], '4321', 'The added job custom field did not save from the edit form');
  assert.equal(savedBrowserJob.customFields[bAccess.id], 'Front door', 'Another job custom field was lost on save');
  console.log('Firefox job page: values show, the edit form saves custom fields and keeps the others');

  await page.goto(`${BROWSER_ROOT}#/sales-customer/CUS-CF-1`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('[data-action="sales-customer-details-open"]', { timeout: 20_000 });
  const customerCard = page.locator('.card', { has: page.locator('h3', { hasText: 'Customer details' }) }).first();
  const customerText = (await customerCard.innerText()).replace(/\s+/g, ' ');
  assert.match(customerText, /PO number/);
  assert.match(customerText, /PO-7788/);
  assert.match(customerText, /Billing contact/);
  assert.match(customerText, /Accounts/);
  assert.equal(/Old field/.test(customerText), false, 'A retired customer field is still shown on the customer file');
  await customerCard.locator('[data-action="sales-customer-details-open"]').click();
  await page.waitForSelector(`#scd-cf-${bPo.id}`, { timeout: 20_000 });
  assert.equal(await page.inputValue(`#scd-cf-${bPo.id}`), 'PO-7788');
  await page.fill(`#scd-cf-${bPo.id}`, 'PO-9900');
  await page.evaluate(() => document.querySelector('form[data-action="sales-customer-details-save"] button[type="submit"]').click());
  await page.waitForFunction(() => !document.querySelector('form[data-action="sales-customer-details-save"]'), null, { timeout: 20_000 });
  await page.waitForFunction(() => /PO-9900/.test(document.body.innerText), null, { timeout: 20_000 });
  const savedCustomerData = await waitState(browserSession, (data) => {
    const row = data.customers.find((c) => c.id === 'CUS-CF-1');
    return row && row.customFields && row.customFields[bPo.id] === 'PO-9900';
  }, 'the saved customer custom field');
  const savedBrowserCustomer = savedCustomerData.customers.find((c) => c.id === 'CUS-CF-1');
  assert.equal(savedBrowserCustomer.customFields[bPo.id], 'PO-9900', 'The customer custom field did not save from the edit form');
  assert.equal(savedBrowserCustomer.customFields[bBilling.id], 'Accounts', 'Another customer custom field was lost on save');
  assert.equal(savedBrowserCustomer.customFields[bOld.id], 'Legacy', 'A retired customer field value was lost on save');
  assert.equal(savedBrowserCustomer.name, 'Maple Custom', 'The customer details changed unexpectedly');
  console.log('Firefox customer file: values show, retired fields stay hidden, the edit form saves custom fields and keeps the others');

  await page.goto(`${BROWSER_ROOT}#/custom-fields`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#custom-fields-list', { timeout: 20_000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  const overAdmin = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overAdmin <= 1, `The Custom fields screen scrolls ${overAdmin}px sideways on a phone`);
  const addBox = await page.locator('#custom-fields-add').boundingBox();
  assert.ok(addBox && addBox.x >= 0 && addBox.x + addBox.width <= 391, 'The custom field form runs past the phone edge');

  await page.goto(`${BROWSER_ROOT}#/job/WO-CF-1`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#job-custom-fields', { timeout: 20_000 });
  await page.waitForTimeout(400);
  const overJob = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overJob <= 1, `The job page with custom fields scrolls ${overJob}px sideways on a phone`);
  const cardBox = await page.locator('#job-custom-fields').boundingBox();
  assert.ok(cardBox && cardBox.x >= 0 && cardBox.x + cardBox.width <= 391, 'The job custom fields card runs past the phone edge');

  await page.goto(`${BROWSER_ROOT}#/change-log`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('[data-change="tb906"]', { timeout: 20_000 });
  const whatsNewText = (await page.locator('[data-change="tb906"]').innerText()).replace(/\s+/g, ' ');
  assert.match(whatsNewText, /Custom fields: your own fields on jobs and customers/i);
  assert.equal(pageErrors.length, 0, `The browser reported errors: ${pageErrors.join(' | ')}`);
  console.log('Firefox: Custom fields screen and job card fit a phone with no sideways scroll; What\'s new shows tb906');

  console.log('custom fields passed: admin definitions, limits, permissions, audit lines, job and customer values, retire and restore, and desktop/phone screens');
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
