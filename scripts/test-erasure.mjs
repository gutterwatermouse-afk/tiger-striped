// The deletion flow: a customer asks, the office erases the person, not the money.
//
//   node scripts/test-erasure.mjs
//
// A pass means: only an administrator can run it, the email has to be typed to
// confirm, the screen refuses a wrong email and draws no receipt, the screen hands
// back a receipt for the person it erased, the name and the address really go, the
// invoice stays with no name on it, and the office record holds the receipt
// reference.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3163;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-erasure-${process.pid}`;
const DATA = `${DIR}/store.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const OWNER_PW = 'Erasure2026!';
const CUSTOMER = { id: 'C-ERA-1', name: 'Alice Eraseme', email: 'alice.eraseme@example.com', phone: '403-555-0101', address: '12 Forget Lane', city: 'Calgary', since: '2025' };
const OTHER = { id: 'C-ERA-2', name: 'Bob Eraseme', email: 'bob.eraseme@example.com', phone: '403-555-0102', address: '14 Forget Lane', city: 'Calgary', since: '2025' };

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: OWNER_PW, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGKILL'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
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
  body: JSON.stringify({ email: OWNER, password: OWNER_PW }),
});
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
const call = (path, options = {}) => fetch(`${LOCAL}api${path}`, { ...options, headers: { cookie, 'content-type': 'application/json', ...(options.headers || {}) } });

/* Alice has a job, an invoice and a document. Bob has nothing: he is the person
   the screen erases, so the receipt has to say "no job, no document, no invoice"
   in words instead of printing a row of zeros. */
const state = await (await call('/state')).json();
const data = state.data;
data.customers = [...(Array.isArray(data.customers) ? data.customers : []), CUSTOMER, OTHER];
data.roofing = data.roofing && typeof data.roofing === 'object' ? data.roofing : {};
data.roofing.workOrders = [...(Array.isArray(data.roofing.workOrders) ? data.roofing.workOrders : []), {
  id: 'WO-ERA-1', customer: CUSTOMER.name, customerId: CUSTOMER.id, customerEmail: CUSTOMER.email, address: CUSTOMER.address, city: CUSTOMER.city, status: 'complete', total: 9800, notes: 'Gate code 4471', photo: 'data:image/png;base64,AAAA',
}];
data.invoices = [...(Array.isArray(data.invoices) ? data.invoices : []), { id: 'INV-ERA-1', customer: CUSTOMER.name, customerEmail: CUSTOMER.email, jobId: 'WO-ERA-1', total: 9800, address: CUSTOMER.address, at: '2026-11-01' }];
data.documents = [...(Array.isArray(data.documents) ? data.documents : []), { id: 'DOC-ERA-1', name: 'Signed contract', customerEmail: CUSTOMER.email, jobId: 'WO-ERA-1' }];
const saved = await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: state.rev, data }) });
assert.equal(saved.status, 200, `the save answered ${saved.status}`);

/* ---------- 1. Only an administrator ---------- */

const signedOut = await fetch(`${LOCAL}api/erase`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: CUSTOMER.email, confirm: CUSTOMER.email }) });
assert.equal(signedOut.status, 403, `a signed-out erasure was answered ${signedOut.status}`);
const signedOutPreview = await fetch(`${LOCAL}api/erase/preview`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: CUSTOMER.email }) });
assert.equal(signedOutPreview.status, 403, `a signed-out preview was answered ${signedOutPreview.status}`);
console.log('a signed-out erasure and preview are turned away');

/* ---------- 2. The email has to be typed ---------- */

const wrong = await call('/erase', { method: 'POST', body: JSON.stringify({ email: CUSTOMER.email, confirm: 'someone.else@example.com' }) });
assert.equal(wrong.status, 400, `an unconfirmed erasure was answered ${wrong.status}`);
const stillThere = await (await call('/state')).json();
assert.ok(stillThere.data.customers.some((c) => c.email === CUSTOMER.email), 'the customer was erased without the confirmation');
console.log('the email has to be typed before anything is erased');

/* ---------- 2b. Find every record before erasing ---------- */

const missing = await call('/erase/preview', { method: 'POST', body: JSON.stringify({ email: 'nobody@example.com' }) });
assert.equal(missing.status, 404, `an unknown customer preview was answered ${missing.status}`);
const foundPreview = await call('/erase/preview', { method: 'POST', body: JSON.stringify({ email: CUSTOMER.email }) });
assert.equal(foundPreview.status, 200, `the preview was answered ${foundPreview.status}`);
const preview = await foundPreview.json();
assert.equal(preview.counts.erase.customers, 1, 'the preview did not count the customer record');
assert.equal(preview.counts.erase.jobs, 1, `the preview counted ${preview.counts.erase.jobs} jobs`);
assert.equal(preview.counts.erase.documents, 1, `the preview counted ${preview.counts.erase.documents} documents`);
assert.equal(preview.counts.keep.invoices, 1, `the preview counted ${preview.counts.keep.invoices} invoices`);
assert.ok(preview.counts.erase.photos >= 1, `the preview counted ${preview.counts.erase.photos} photo files`);
assert.equal(preview.records.jobs[0].id, 'WO-ERA-1', `the preview listed ${preview.records.jobs[0].id}`);
assert.equal(preview.records.documents[0].id, 'DOC-ERA-1', `the preview listed ${preview.records.documents[0].id}`);
assert.equal(preview.records.invoices[0].id, 'INV-ERA-1', `the preview listed ${preview.records.invoices[0].id}`);
assert.equal(preview.records.photos.length, preview.counts.erase.photos, 'the preview photo list and count do not match');
/* The preview must not erase anything. */
const noChange = await (await call('/state')).json();
assert.ok(noChange.data.customers.some((c) => c.email === CUSTOMER.email), 'the preview erased the customer');
assert.ok(noChange.data.roofing.workOrders.some((w) => w.id === 'WO-ERA-1'), 'the preview erased the job');
console.log(`the preview finds every record and changes nothing: ${preview.counts.erase.jobs} job, ${preview.counts.erase.documents} document, ${preview.counts.erase.photos} photo file, ${preview.counts.keep.invoices} invoice kept`);

/* ---------- 3. The button on the screen ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
let browserClosed = false;
try {
  const page = await (await browser.newContext()).newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', OWNER_PW);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });

  await page.goto(`${LOCAL}#/erasure`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('[data-action="erase-submit"]', { timeout: 20_000 });
  const pick = OTHER.email;
  await page.waitForFunction((who) => [...document.querySelectorAll('#erase-pick option')].some((o) => o.value === who), pick, { timeout: 20_000 });
  await page.selectOption('#erase-pick', pick);
  await page.fill('#erase-confirm', pick);
  await page.evaluate(() => document.querySelector('[data-action="tour-dismiss"]')?.click()).catch(() => null);
  await page.waitForTimeout(1200);

  /* Find every record draws the list before anything is erased. Bob has nothing,
     so the list says so. */
  await page.evaluate(() => document.querySelector('[data-action="erase-find"]')?.click());
  await page.waitForSelector('#erase-preview', { timeout: 20_000 });
  const looked = await page.evaluate(() => document.querySelector('#erase-preview').innerText.replace(/\s+/g, ' '));
  assert.ok(/Nothing has been erased yet/i.test(looked), `the preview does not say nothing was erased yet: ${looked}`);
  assert.ok(/No job was on file/.test(looked), `the preview does not say no job was on file: ${looked}`);
  assert.ok(/No document was on file/.test(looked), `the preview does not say no document was on file: ${looked}`);
  assert.ok(/No invoice was on file/.test(looked), `the preview does not say no invoice was on file: ${looked}`);
  assert.ok(/No photo file was on file/.test(looked), `the preview does not say no photo file was on file: ${looked}`);
  assert.ok(!(await page.evaluate(() => Boolean(document.querySelector('#erase-receipt')))), 'a receipt was drawn before the erasure');
  await page.fill('#erase-confirm', pick);
  console.log('the screen shows what will go before anything is erased');

  /* A wrong email is refused before the office is asked anything. */
  await page.fill('#erase-confirm', 'not.the.email@example.com');
  await page.evaluate(() => document.querySelector('[data-action="erase-submit"]')?.click());
  await page.waitForTimeout(1500);
  const said = await page.evaluate(() => [...document.querySelectorAll('.growl,.toast,[role="status"]')].map((n) => n.innerText.replace(/\s+/g, ' ')).join(' || '));
  assert.ok(/does not match/i.test(said), `a wrong email was not refused on the screen: ${said}`);
  assert.ok(!(await page.evaluate(() => Boolean(document.querySelector('#erase-receipt')))), 'a receipt was drawn for an email that did not match');
  console.log('the screen refuses a wrong email, and draws no receipt');

  /* The real erasure, from the screen. The refusal redraws the page, and a redraw
     puts the picker back on its first customer, so the picker, the typed email and
     the press are set in one go. */
  await page.evaluate((who) => {
    document.getElementById('erase-pick').value = who;
    document.getElementById('erase-confirm').value = who;
    document.querySelector('[data-action="erase-submit"]')?.click();
  }, pick);
  await page.waitForSelector('#erase-receipt', { timeout: 25_000 });
  const shown = await page.evaluate(() => document.querySelector('#erase-receipt').innerText.replace(/\s+/g, ' '));
  const shownRef = (shown.match(/ERA-\d{8}-[0-9A-F]{6}/) || [])[0];
  assert.ok(shownRef, `the receipt on the screen holds no reference: ${shown}`);
  assert.ok(/No job was on file/.test(shown), `the receipt does not say no job was on file: ${shown}`);
  assert.ok(/No document was on file/.test(shown), `the receipt does not say no document was on file: ${shown}`);
  assert.ok(/No invoice was on file/.test(shown), `the receipt does not say no invoice was on file: ${shown}`);
  assert.ok(/Erased customer/.test(shown), `the receipt does not say the record is marked erased: ${shown}`);
  const listAfter = await (await call('/erase/list')).json();
  assert.ok(!(listAfter.customers || []).some((c) => c.email === pick), 'the office still lists the customer the screen erased');
  console.log(`the screen hands back a receipt: ${shownRef}, and the office no longer lists that customer`);

  assert.equal(errors.length, 0, `the app reported errors: ${errors.join(' | ')}`);
  /* The browser is closed before the office half runs: an open app saves the office
     as it goes, and a save landing between the erasure and the checks would make
     this test about the save, not about the erasure. */
  await browser.close();
  browserClosed = true;
} finally {
  if (!browserClosed) await browser.close().catch(() => null);
}

/* ---------- 4. The erasure at the office ---------- */

/* The records this half counts are written again here, so the counts below are
   about this erasure and nothing else. */
const again = await (await call('/state')).json();
const data2 = again.data;
data2.customers = [...(Array.isArray(data2.customers) ? data2.customers : []).filter((c) => c.email !== CUSTOMER.email), CUSTOMER];
data2.roofing = data2.roofing && typeof data2.roofing === 'object' ? data2.roofing : {};
data2.roofing.workOrders = [...(Array.isArray(data2.roofing.workOrders) ? data2.roofing.workOrders : []).filter((w) => w.id !== 'WO-ERA-1'), {
  id: 'WO-ERA-1', customer: CUSTOMER.name, customerId: CUSTOMER.id, customerEmail: CUSTOMER.email, address: CUSTOMER.address, city: CUSTOMER.city, status: 'complete', total: 9800, notes: 'Gate code 4471', photo: 'data:image/png;base64,AAAA',
}];
data2.invoices = [...(Array.isArray(data2.invoices) ? data2.invoices : []).filter((i) => i.id !== 'INV-ERA-1'), { id: 'INV-ERA-1', customer: CUSTOMER.name, customerEmail: CUSTOMER.email, jobId: 'WO-ERA-1', total: 9800, address: CUSTOMER.address, at: '2026-11-01' }];
data2.documents = [...(Array.isArray(data2.documents) ? data2.documents : []).filter((d) => d.id !== 'DOC-ERA-1'), { id: 'DOC-ERA-1', name: 'Signed contract', customerEmail: CUSTOMER.email, jobId: 'WO-ERA-1' }];
const saved2 = await call('/state', { method: 'PUT', body: JSON.stringify({ baseRev: again.rev, data: data2 }) });
assert.equal(saved2.status, 200, `the second save answered ${saved2.status}`);

/* The preview and the erasure act on the same list. The photo file exists before
   the erasure and is gone after it. */
const beforePreview = await (await call('/erase/preview', { method: 'POST', body: JSON.stringify({ email: CUSTOMER.email }) })).json();
assert.ok(beforePreview.ok && beforePreview.counts.erase.photos >= 1, 'the preview found no photo file to remove');
const photoKey = beforePreview.records.photos[0];
const photoBefore = await fetch(`${LOCAL}api/photo/${photoKey}`);
assert.equal(photoBefore.status, 200, `the photo file answered ${photoBefore.status} before the erasure`);

const done = await call('/erase', { method: 'POST', body: JSON.stringify({ email: CUSTOMER.email, confirm: CUSTOMER.email }) });
assert.equal(done.status, 200, `the erasure answered ${done.status}`);
const receipt = await done.json();
assert.match(receipt.ref, /^ERA-\d{8}-[0-9A-F]{6}$/, `the receipt reference is ${receipt.ref}`);
assert.equal(receipt.erased.customers, 1, 'the customer record was not erased');
assert.equal(receipt.erased.jobs, 1, `the erasure counted ${receipt.erased.jobs} jobs`);
assert.equal(receipt.erased.documents, 1, `the erasure counted ${receipt.erased.documents} documents`);
assert.equal(receipt.erased.photos, beforePreview.counts.erase.photos, `the erasure counted ${receipt.erased.photos} photo files; the preview found ${beforePreview.counts.erase.photos}`);
assert.equal(receipt.kept.invoices, 1, `the erasure counted ${receipt.kept.invoices} invoices`);
const photoAfter = await fetch(`${LOCAL}api/photo/${photoKey}`);
assert.equal(photoAfter.status, 404, `the picture file answered ${photoAfter.status} after the erasure`);
console.log(`the erasure gave a receipt: ${receipt.ref}, ${receipt.erased.jobs} job, ${receipt.erased.documents} document, ${receipt.erased.photos} photo file removed, ${receipt.kept.invoices} invoice kept`);

const after = await (await call('/state')).json();
const record = after.data.customers.find((c) => c.erasedRef === receipt.ref);
assert.ok(record, 'the erased record is gone from the office');
assert.equal(record.name, 'Erased customer', `the name still reads ${record.name}`);
assert.ok(String(record.email).includes('@tiger-striped.invalid'), `the email still reads ${record.email}`);
assert.equal(record.phone, '', 'the phone number stayed');
assert.equal(record.address, '', 'the address stayed');
const job = after.data.roofing.workOrders.find((w) => w.id === 'WO-ERA-1');
assert.ok(job, 'the job was removed, but the work and the money should stay');
assert.equal(job.customer, 'Erased customer', `the job still names ${job.customer}`);
assert.equal(job.customerEmail, '', 'the job still holds the customer email');
assert.equal(job.address, '', 'the job still holds the site address');
assert.equal(job.notes, '', 'the job still holds the note');
assert.equal(job.photo, undefined, 'the job still holds the picture');
assert.equal(Number(job.total), 9800, 'the amount was changed');
console.log('the person and the place are gone, and the work and the amount stay');

const invoice = after.data.invoices.find((i) => i.id === 'INV-ERA-1');
assert.ok(invoice, 'the invoice was removed, but a tax record must stay');
assert.equal(invoice.customer, 'Erased customer', `the invoice still names ${invoice.customer}`);
assert.equal(invoice.customerEmail, '', 'the invoice still holds the customer email');
assert.equal(Number(invoice.total), 9800, 'the invoice amount was changed');
assert.ok(!after.data.documents.some((d) => d.id === 'DOC-ERA-1'), 'the document stayed');
console.log('the invoice stays with no name on it, and the document goes');

/* The audit trail holds the erasure, with the same reference as the receipt. */
let trail = '';
for (let i = 0; i < 10; i += 1) {
  trail = await (await call('/audit/trail')).text();
  if (trail.includes(receipt.ref)) break;
  await sleep(500);
}
assert.ok(trail.includes(receipt.ref), `the audit trail does not hold the receipt reference ${receipt.ref}`);
assert.ok(/Customer details erased/.test(trail), 'the audit trail does not name the erasure');
console.log('the same reference is in the audit trail');

stop();
console.log('deletion flow passed: admin only, typed confirmation, screen receipt, person erased, invoice kept');
