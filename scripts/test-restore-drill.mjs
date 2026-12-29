// The restore drill, run for real: take a fresh backup, rebuild it into a test
// copy, check the counts against the live office, record the time taken, and
// prove the live office was not changed.
//
//   source scripts/browser-env.sh
//   node scripts/test-restore-drill.mjs
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3252;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tsf-drill-'));
const DATA = path.join(DIR, 'store.json');
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'RestoreDrill2026!';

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

/* A small office with known records: 2 customers, 1 job, 1 invoice, 1 document. */
const state = await (await call('/state')).json();
const data = {
  ...(state.data && typeof state.data === 'object' ? state.data : {}),
  marker: 'live office before drill',
  customers: [
    { id: 'CUS-DRILL-1', name: 'Dana Drill', email: 'dana@example.com', phone: '403-555-0100', address: '1 Drill Way', city: 'Calgary' },
    { id: 'CUS-DRILL-2', name: 'Eli Drill', email: 'eli@example.com', phone: '403-555-0101', address: '2 Drill Way', city: 'Calgary' },
  ],
  invoices: [{ id: 'INV-DRILL-1', customer: 'Dana Drill', customerEmail: 'dana@example.com', jobId: 'WO-DRILL-1', total: 4200, at: '2026-12-01' }],
  documents: [{ id: 'DOC-DRILL-1', name: 'Signed contract', customerEmail: 'dana@example.com', jobId: 'WO-DRILL-1' }],
};
data.roofing = { ...(data.roofing && typeof data.roofing === 'object' ? data.roofing : {}), workOrders: [
  { id: 'WO-DRILL-1', customer: 'Dana Drill', customerId: 'CUS-DRILL-1', customerEmail: 'dana@example.com', address: '1 Drill Way', status: 'complete', total: 4200, notes: 'Drill job' },
] };
const saved = await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data }) });
assert.equal(saved.status, 200, `the save answered ${saved.status}`);
console.log('the live office has 2 customers, 1 job, 1 invoice and 1 document');

/* ---------- 1. Only a signed-in administrator ---------- */

const signedOut = await fetch(`${LOCAL}api/backups/drill`, { method: 'POST' });
assert.equal(signedOut.status, 401, `a signed-out drill was answered ${signedOut.status}`);
const signedOutRead = await fetch(`${LOCAL}api/backups/drill`);
assert.equal(signedOutRead.status, 401, `a signed-out drill read was answered ${signedOutRead.status}`);
console.log('a signed-out drill and drill read are turned away');

/* ---------- 2. The drill runs and proves the office comes back ---------- */

const before = await (await call('/state')).json();
const ran = await call('/backups/drill', { method: 'POST' });
assert.equal(ran.status, 200, `the drill answered ${ran.status}: ${JSON.stringify(await ran.clone().json().catch(() => null))}`);
const out = await ran.json();
assert.equal(out.ok, true, 'the drill did not say ok');
const drill = out.drill;
assert.deepEqual(drill, drill && typeof drill === 'object' ? drill : {}, 'the drill returned no result');
assert.equal(drill.passed, true, `the drill failed: ${JSON.stringify(drill)}`);
assert.equal(drill.sourceMatches, true, 'the copy did not hold the live record');
assert.equal(drill.countsMatch, true, 'the rebuilt counts did not match');
assert.equal(drill.liveUntouched, true, 'the drill did not say live data was untouched');
assert.match(drill.key, /^[hd]-\d{8,10}$/, `the drill named copy ${drill.key}`);
assert.ok(Number.isFinite(drill.ms) && drill.ms >= 0, `the drill time is ${drill.ms} ms`);
assert.ok(drill.at && !Number.isNaN(Date.parse(drill.at)), `the drill time stamp is ${drill.at}`);
assert.equal(drill.counts.customers, 2, `the drill counted ${drill.counts.customers} customers`);
assert.equal(drill.counts.jobs, 1, `the drill counted ${drill.counts.jobs} jobs`);
assert.equal(drill.counts.invoices, 1, `the drill counted ${drill.counts.invoices} invoices`);
assert.equal(drill.counts.documents, 1, `the drill counted ${drill.counts.documents} documents`);
console.log(`the drill passed in ${drill.ms} ms: copy ${drill.key} rebuilt with ${drill.counts.customers} customers, ${drill.counts.jobs} job, ${drill.counts.invoices} invoice, ${drill.counts.documents} document`);

/* ---------- 3. Live data was not changed ---------- */

const after = await (await call('/state')).json();
assert.equal(after.rev, before.rev, `the live record revision changed from ${before.rev} to ${after.rev}`);
assert.equal(after.data.marker, 'live office before drill', `the live marker reads ${after.data.marker}`);
assert.equal(after.data.customers.length, 2, 'the live customer list changed');
assert.equal(after.data.roofing.workOrders.length, 1, 'the live job list changed');
assert.equal(after.data.invoices.length, 1, 'the live invoice list changed');
console.log('the live record was not changed by the drill');

/* ---------- 4. The last drill is kept and in the audit trail ---------- */

const last = await call('/backups/drill');
assert.equal(last.status, 200, `reading the last drill answered ${last.status}`);
const lastJson = await last.json();
assert.equal(lastJson.drill.key, drill.key, 'the stored drill names another copy');
assert.equal(lastJson.drill.ms, drill.ms, 'the stored drill has another time');
assert.equal(lastJson.drill.passed, true, 'the stored drill did not pass');

const listed = await call('/backups');
const listedJson = await listed.json();
assert.ok((listedJson.backups || []).some((row) => row.key === drill.key), 'the drill copy is not listed with the backups');
assert.equal(listedJson.drill.key, drill.key, 'the backup list does not carry the last drill');

let trail = '';
for (let i = 0; i < 10; i += 1) {
  trail = await (await call('/audit/trail')).text();
  if (trail.includes('Restore drill passed')) break;
  await sleep(400);
}
assert.ok(trail.includes('Restore drill passed'), 'the audit trail does not name the restore drill');
assert.ok(trail.includes(drill.key), 'the audit trail does not name the drill copy');
assert.ok(trail.includes(`${drill.ms} ms`), 'the audit trail does not hold the time taken');
assert.ok(trail.includes('live data untouched'), 'the audit trail does not say the live data was untouched');
console.log('the drill is stored on the office record and the audit trail holds its copy, time and result');

/* ---------- 5. The button on the screen ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
let closed = false;
try {
  const page = await (await browser.newContext()).newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForTimeout(1200);
  await page.goto(`${LOCAL}#/data-tools`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForTimeout(1200);
  await page.waitForSelector('[data-action="backup-drill"]', { timeout: 20_000 });
  await page.waitForFunction(() => /Passed/.test(document.querySelector('#backup-drill-last')?.innerText || ''), null, { timeout: 20_000 });
  await page.evaluate(() => document.querySelector('[data-action="tour-dismiss"]')?.click()).catch(() => null);
  await page.waitForTimeout(500);
  const lastOnCard = await page.evaluate(() => document.querySelector('#backup-drill-last')?.innerText || '');
  assert.ok(/Passed/.test(lastOnCard), `the card does not show the last drill: "${lastOnCard}"`);
  assert.ok(/ms/.test(lastOnCard), `the card does not show the time taken: ${lastOnCard}`);
  await page.evaluate(() => document.querySelector('[data-action="backup-drill"]')?.click());
  await page.waitForFunction(() => /Restore drill passed/i.test(document.body.innerText), null, { timeout: 25_000 });
  const modalText = await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  assert.ok(/Time taken/i.test(modalText) && /ms/i.test(modalText), 'the drill result does not show the time taken');
  assert.ok(/Live data was not changed/i.test(modalText), 'the drill result does not say live data was not changed');
  assert.ok(/Customers/i.test(modalText) && /Jobs/i.test(modalText), 'the drill result does not show the counts');
  console.log('the screen button runs the drill and shows the time taken and counts');
  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  await browser.close();
  closed = true;
} finally {
  if (!closed) await browser.close().catch(() => null);
}

stop();
console.log('restore drill passed: backup taken, test copy rebuilt, counts matched, time recorded, live data untouched');
