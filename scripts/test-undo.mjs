// Per-record undo: one wrong change goes back on its own, without rolling the
// whole office back.
//
//   source scripts/browser-env.sh
//   node scripts/test-undo.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3254;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-undo-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'UndoTest2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { fs.rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: PASSWORD }),
});
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const call = (pathname, options = {}) => fetch(`${LOCAL}api${pathname}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });

const readState = async () => (await call('/state')).json();
const saveData = async (data, baseRev) => {
  const out = await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev, data }) });
  const body = await out.json().catch(() => ({}));
  assert.equal(out.status, 200, `the save answered ${out.status}: ${JSON.stringify(body).slice(0, 200)}`);
  return body;
};
const recent = async () => {
  const out = await call('/undo/recent');
  assert.equal(out.status, 200, `the undo list answered ${out.status}`);
  return (await out.json()).entries || [];
};
const undo = async (key) => {
  const out = await call('/undo/run', { method: 'POST', body: JSON.stringify({ key }) });
  return { status: out.status, data: await out.json().catch(() => ({})) };
};

/* ---------- 1. A small office ---------- */

const start = await readState();
const data = {
  ...(start.data && typeof start.data === 'object' ? start.data : {}),
  customers: [
    { id: 'CUS-UNDO-1', name: 'Dana Undo', email: 'dana.undo@example.com', phone: '403-555-0100', address: '1 Undo Way', city: 'Calgary' },
    { id: 'CUS-UNDO-2', name: 'Eli Keep', email: 'eli.keep@example.com', phone: '403-555-0101', address: '2 Undo Way', city: 'Calgary' },
  ],
  roofing: { ...(start.data?.roofing && typeof start.data.roofing === 'object' ? start.data.roofing : {}), workOrders: [
    { id: 'WO-UNDO-1', customer: 'Dana Undo', customerId: 'CUS-UNDO-1', customerEmail: 'dana.undo@example.com', address: '1 Undo Way', status: 'open', total: 1000, notes: 'Original note' },
  ] },
};
const first = await saveData(data, start.rev);
assert.equal(first.ok, true, 'the first save did not say ok');

const signedOutList = await fetch(`${LOCAL}api/undo/recent`);
assert.equal(signedOutList.status, 401, `a signed-out undo list was answered ${signedOutList.status}`);
const signedOutUndo = await fetch(`${LOCAL}api/undo/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key: 'customers/CUS-UNDO-1' }) });
assert.equal(signedOutUndo.status, 401, `a signed-out undo was answered ${signedOutUndo.status}`);
console.log('a signed-out undo list and undo are turned away');

/* ---------- 2. One save changes two records; undo only one of them ---------- */

let state = await readState();
const changed = JSON.parse(JSON.stringify(state.data));
changed.customers.find((c) => c.id === 'CUS-UNDO-1').name = 'Dana Wrong Name';
changed.customers.find((c) => c.id === 'CUS-UNDO-1').phone = '403-555-9999';
changed.roofing.workOrders.find((w) => w.id === 'WO-UNDO-1').status = 'complete';
const second = await saveData(changed, state.rev);
assert.equal(second.ok, true, 'the second save did not say ok');

let entries = await recent();
const customerEntry = entries.find((e) => e.key === 'customers/CUS-UNDO-1');
const jobEntry = entries.find((e) => e.key === 'workOrders/WO-UNDO-1');
assert.ok(customerEntry, `the customer change is not in the undo list: ${JSON.stringify(entries.map((e) => e.key))}`);
assert.ok(jobEntry, `the job change is not in the undo list: ${JSON.stringify(entries.map((e) => e.key))}`);
assert.equal(customerEntry.kind, 'changed', `the customer entry is ${customerEntry.kind}`);
assert.equal(customerEntry.title, 'Customer', `the customer entry title is ${customerEntry.title}`);
assert.ok(customerEntry.fields.includes('name'), `the customer entry does not name the changed field: ${JSON.stringify(customerEntry.fields)}`);
assert.equal(customerEntry.label, 'Dana Wrong Name', `the customer entry is labelled ${customerEntry.label}`);
assert.ok(customerEntry.by, 'the customer entry has no actor');
assert.ok(customerEntry.at && !Number.isNaN(Date.parse(customerEntry.at)), 'the customer entry has no time');
console.log(`the undo list holds both records: ${entries.map((e) => e.key).join(', ')}`);

const undoOne = await undo('customers/CUS-UNDO-1');
assert.equal(undoOne.status, 200, `undoing the customer answered ${undoOne.status}: ${JSON.stringify(undoOne.data)}`);
assert.equal(undoOne.data.ok, true, 'undoing the customer did not say ok');
state = await readState();
const restoredCustomer = state.data.customers.find((c) => c.id === 'CUS-UNDO-1');
assert.equal(restoredCustomer.name, 'Dana Undo', `the customer name came back as ${restoredCustomer.name}`);
assert.equal(restoredCustomer.phone, '403-555-0100', `the customer phone came back as ${restoredCustomer.phone}`);
const jobAfter = state.data.roofing.workOrders.find((w) => w.id === 'WO-UNDO-1');
assert.equal(jobAfter.status, 'complete', 'undoing the customer also rolled the job back');
assert.equal(jobAfter.notes, 'Original note', 'undoing the customer changed the job notes');
assert.ok(state.data.customers.find((c) => c.id === 'CUS-UNDO-2'), 'undoing the customer removed another customer');
console.log('undo put one record back and left the other change from the same save alone');

entries = await recent();
assert.ok(!entries.some((e) => e.key === 'customers/CUS-UNDO-1'), 'the undone customer is still in the undo list');
assert.ok(entries.some((e) => e.key === 'workOrders/WO-UNDO-1'), 'undoing the customer removed the job change from the list');
const again = await undo('customers/CUS-UNDO-1');
assert.equal(again.status, 404, `undoing the same change twice answered ${again.status}`);
console.log('the undone change leaves the list and cannot be undone twice');

const undoJob = await undo('workOrders/WO-UNDO-1');
assert.equal(undoJob.status, 200, `undoing the job answered ${undoJob.status}`);
state = await readState();
assert.equal(state.data.roofing.workOrders.find((w) => w.id === 'WO-UNDO-1').status, 'open', 'undoing the job did not put the status back');
assert.equal(state.data.customers.find((c) => c.id === 'CUS-UNDO-1').name, 'Dana Undo', 'undoing the job changed the customer again');
console.log('the second record also goes back on its own');

/* ---------- 3. Added record: undo removes it. Deleted record: undo restores it ---------- */

state = await readState();
const withNew = JSON.parse(JSON.stringify(state.data));
withNew.customers.push({ id: 'CUS-UNDO-3', name: 'New Wrong', email: 'new.wrong@example.com', phone: '', address: '', city: 'Airdrie' });
await saveData(withNew, state.rev);
entries = await recent();
const created = entries.find((e) => e.key === 'customers/CUS-UNDO-3');
assert.ok(created, 'the added customer is not in the undo list');
assert.equal(created.kind, 'created', `the added customer is listed as ${created.kind}`);
const undoAdd = await undo('customers/CUS-UNDO-3');
assert.equal(undoAdd.status, 200, `undoing the added customer answered ${undoAdd.status}`);
state = await readState();
assert.ok(!state.data.customers.some((c) => c.id === 'CUS-UNDO-3'), 'undoing the added customer left it in the office');
console.log('undo removes a record that change added');

const withoutB = JSON.parse(JSON.stringify(state.data));
withoutB.customers = withoutB.customers.filter((c) => c.id !== 'CUS-UNDO-2');
await saveData(withoutB, state.rev);
state = await readState();
assert.ok(!state.data.customers.some((c) => c.id === 'CUS-UNDO-2'), 'the customer was not deleted before the undo test');
entries = await recent();
const deleted = entries.find((e) => e.key === 'customers/CUS-UNDO-2');
assert.ok(deleted, 'the deleted customer is not in the undo list');
assert.equal(deleted.kind, 'deleted', `the deleted customer is listed as ${deleted.kind}`);
const undoDelete = await undo('customers/CUS-UNDO-2');
assert.equal(undoDelete.status, 200, `undoing the deleted customer answered ${undoDelete.status}`);
state = await readState();
const back = state.data.customers.find((c) => c.id === 'CUS-UNDO-2');
assert.ok(back, 'undoing the deleted customer did not restore it');
assert.equal(back.name, 'Eli Keep', `the restored customer name is ${back.name}`);
assert.equal(back.phone, '403-555-0101', `the restored customer phone is ${back.phone}`);
console.log('undo restores a record that change deleted');

/* ---------- 4. The audit trail holds the undo ---------- */

let trail = '';
for (let i = 0; i < 10; i += 1) {
  trail = await (await call('/audit/trail')).text();
  if (trail.includes('Record change undone')) break;
  await sleep(400);
}
assert.ok(trail.includes('Record change undone'), 'the audit trail does not name the undo');
assert.ok(trail.includes('one record only'), 'the audit trail does not say one record only');
assert.ok(trail.includes('Dana Wrong Name'), 'the audit trail does not name the undone record');
console.log('the audit trail holds the undo and says one record only');

/* ---------- 5. The card on the screen ---------- */

state = await readState();
const forBrowser = JSON.parse(JSON.stringify(state.data));
forBrowser.customers.find((c) => c.id === 'CUS-UNDO-1').phone = '403-555-7777';
await saveData(forBrowser, state.rev);

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
let closed = false;
try {
  const page = await (await browser.newContext()).newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForTimeout(1200);
  await page.goto(`${LOCAL}#/data-tools`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(1200);
  await page.waitForSelector('#undo-card [data-action="undo-record"]', { timeout: 20_000 });
  await page.evaluate(() => document.querySelector('[data-action="tour-dismiss"]')?.click()).catch(() => null);
  const cardText = await page.evaluate(() => document.querySelector('#undo-card').innerText.replace(/\s+/g, ' '));
  assert.ok(/Undo one change/i.test(cardText), `the card has no heading: ${cardText}`);
  assert.ok(/Dana Undo/i.test(cardText), `the card does not name the changed customer: ${cardText}`);
  assert.ok(/phone/i.test(cardText), `the card does not say which field changed: ${cardText}`);
  await page.evaluate(() => document.querySelector('#undo-card [data-action="undo-record"]')?.click());
  await page.waitForFunction(() => /Change undone/i.test(document.body.innerText), null, { timeout: 25_000 });
  const afterBrowser = await readState();
  assert.equal(afterBrowser.data.customers.find((c) => c.id === 'CUS-UNDO-1').phone, '403-555-0100', 'the screen undo did not put the phone back');
  console.log('the screen card lists the change and its Undo button puts the record back');
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  await browser.close();
  closed = true;
} finally {
  if (!closed) await browser.close().catch(() => null);
}

stop();
console.log('per-record undo passed: change, add, delete undone one at a time; other records and same-save changes left alone; audit line written');
