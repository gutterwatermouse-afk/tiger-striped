// A copy of everything: one file, every record, one button.
//
//   node scripts/test-data-export.mjs
//
// A pass means: an administrator gets one file with the office's own records in
// it, the counts match the records, a signed-out request and a customer are
// turned away, the button in the app hands over the same file, and taking the
// copy is written into the audit trail.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';
import { readZip, zipText } from './read-zip.mjs';

const PORT = 3136;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-data-export-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'DataExport2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 60; i += 1) {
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
const asOwner = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });

/* Put two records of our own in the office, so the copy has something to carry. */
const read = await asOwner('/state');
assert.equal(read.status, 200, `the office answered ${read.status}`);
const state = await read.json();
const data = state.data;
data.customers = [...(Array.isArray(data.customers) ? data.customers : []), { id: 'C-EXPORT-1', name: 'Export Test Customer', email: 'export.test@example.com', phone: '403-555-0199', address: '9 Export Road', city: 'Calgary', since: '2026' }];
data.roofing = data.roofing && typeof data.roofing === 'object' ? data.roofing : {};
data.roofing.workOrders = [...(Array.isArray(data.roofing.workOrders) ? data.roofing.workOrders : []), { id: 'WO-EXPORT-1', customer: 'Export Test Customer', address: '9 Export Road', city: 'Calgary', status: 'open', total: 4200 }];
const saved = await asOwner('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data }) });
assert.equal(saved.status, 200, `the save answered ${saved.status}`);

/* ---------- 1. The office hands over one file ---------- */

const answer = await asOwner('/export/office');
assert.equal(answer.status, 200, `the export answered ${answer.status}`);
assert.match(answer.headers.get('content-type') || '', /application\/json/, 'the file is not JSON');
const name = answer.headers.get('content-disposition') || '';
assert.match(name, /attachment; filename="tiger-striped-office-\d{4}-\d{2}-\d{2}\.json"/, `the file has no name: ${name}`);
const body = await answer.json();
assert.equal(body.format, 'tiger-striped-office-export', `the file says it is ${body.format}`);
assert.equal(body.by, OWNER, 'the file does not say who took it');
assert.ok(body.counts.customers >= 1, 'the copy holds no customers');
assert.ok(body.counts.workOrders >= 1, 'the copy holds no jobs');
assert.ok(Array.isArray(body.data.customers), 'the copy has no customer list');
assert.ok(body.data.customers.some((c) => c.id === 'C-EXPORT-1'), 'our customer is not in the copy');
assert.ok(body.data.roofing.workOrders.some((w) => w.id === 'WO-EXPORT-1'), 'our job is not in the copy');
assert.ok(body.counts.customers === body.data.customers.length, 'the count does not match the records');
assert.ok(typeof body.note === 'string' && body.note.length > 10, 'the file says nothing about the photo files');
console.log(`the office handed over one file: ${body.counts.customers} customers, ${body.counts.workOrders} jobs, ${body.counts.invoices} invoices, ${body.counts.audit} audit lines`);

const refused = await fetch(`${LOCAL}api/export/office`);
assert.equal(refused.status, 403, `a signed-out request was answered ${refused.status}, not turned away`);

const signup = await fetch(`${LOCAL}api/signup`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'export.customer@example.com', password: 'CustomerPass2026!', name: 'Export Customer', phone: '403-555-0198', address: '8 Export Road', city: 'Calgary' }),
});
if (signup.status === 201) {
  const customerCookie = (signup.headers.get('set-cookie') || '').split(';')[0];
  const asCustomer = await fetch(`${LOCAL}api/export/office`, { headers: { cookie: customerCookie } });
  assert.equal(asCustomer.status, 403, `a customer was answered ${asCustomer.status}, not turned away`);
  console.log('a customer is turned away from the whole-office copy');
} else {
  console.log(`the customer sign-up answered ${signup.status}, so the customer check was skipped`);
}

/* ---------- 2. One button in the app ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });

  await page.goto(`${LOCAL}#/data-tools`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('[data-action="office-export"]', { timeout: 20_000 });
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('[data-action="office-export"]').click(),
  ]);
  const file = await download.path();
  const bytes = readFileSync(file);
  console.log(`the button handed over ${download.suggestedFilename()}, ${Math.round(bytes.length / 1024)} KB`);
  assert.match(download.suggestedFilename(), /^tiger-striped-office-\d{4}-\d{2}-\d{2}\.zip$/, `the button named the file ${download.suggestedFilename()}`);
  const zip = readZip(new Uint8Array(bytes));
  const officeName = [...zip.files.keys()].find((one) => one.endsWith('/office.json'));
  assert.ok(officeName, 'the button zip holds no office.json');
  const got = JSON.parse(zipText(zip, officeName));
  assert.equal(got.format, 'tiger-striped-office-export', 'the button file is not the office copy');
  assert.equal(got.packaged, 'zip', 'the button zip does not say it is a zip export');
  assert.ok(got.data.customers.some((c) => c.id === 'C-EXPORT-1'), 'the button file is missing our customer');

  /* The records-only JSON button still hands over the older single file. */
  const [jsonDownload] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('[data-action="office-export-json"]').click(),
  ]);
  const jsonText = readFileSync(await jsonDownload.path(), 'utf8');
  const old = JSON.parse(jsonText);
  assert.match(jsonDownload.suggestedFilename(), /^tiger-striped-office-\d{4}-\d{2}-\d{2}\.json$/, `the records-only button named the file ${jsonDownload.suggestedFilename()}`);
  assert.equal(old.format, 'tiger-striped-office-export', 'the records-only button file is not the office copy');
  assert.ok(old.data.customers.some((c) => c.id === 'C-EXPORT-1'), 'the records-only button file is missing our customer');

  await page.waitForTimeout(1500);
  await page.goto(`${LOCAL}#/audit`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .shell', { timeout: 20_000 });
  await page.waitForTimeout(1200);
  const trail = await page.locator('#app').innerText();
  assert.ok(/Office exported/i.test(trail), 'the export was not written into the audit trail');
  console.log('the export is written into the audit trail');

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('data export passed: one file, every record, admin only, one button, recorded');
