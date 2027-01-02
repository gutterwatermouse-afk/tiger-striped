// Vendor list with reviews (E4).
//
//   source scripts/browser-env.sh
//   node scripts/test-vendors.mjs
//
// A pass means: a signed-out visitor reads the vendor list and the plain text
// download; the list matches the data agreement and names Esri; a signed-out
// request and a customer cannot record a review; an administrator records one,
// it shows on the public page and writes an audit line; a device save cannot
// wipe or rewrite the office reviews; and the page fits a phone without
// scrolling sideways.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3271;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DATA = `/tmp/tsf-vendors-${process.pid}.json`;
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'VendorsTest2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: DATA, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DATA, { force: true }); } catch {}
};
process.on('exit', stop);

for (let i = 0; i < 80; i += 1) {
  try {
    if ((await fetch(`${LOCAL}api/health`)).ok) break;
  } catch {}
  await sleep(250);
}

const healthBefore = await (await fetch(`${LOCAL}api/health`)).json();

/* ---------- 1. Public list and download ---------- */

const listRes = await fetch(`${LOCAL}api/vendors`);
assert.equal(listRes.status, 200, `GET /api/vendors answered ${listRes.status} signed out`);
const list = await listRes.json();
assert.equal(list.ok, true);
assert.ok(Array.isArray(list.vendors) && list.vendors.length >= 9, 'the vendor list is too short');
assert.ok(list.vendors.some((v) => v.id === 'esri' && /Esri/.test(v.name)), 'Esri is missing from the vendor list');
assert.deepEqual(list.summary, { total: list.vendors.length, checked: 0, due: list.vendors.length, ok: 0, watch: 0, action: 0 }, 'a new list should have no reviews yet');
for (const v of list.vendors) {
  assert.ok(v.id && v.name && v.purpose && v.data && v.when, `vendor ${v.id || '?'} is missing a column`);
  assert.equal(v.status, 'due', `vendor ${v.id} should start as not checked yet`);
  assert.equal(v.statusLabel, 'Not checked yet');
}

const dpa = await (await fetch(`${LOCAL}api/dpa`)).json();
assert.equal(dpa.updated, '2026-12-31', 'the data agreement date should be updated for Esri');
assert.deepEqual(list.vendors.map((v) => v.id), dpa.subprocessors.map((s) => s.id), 'the vendor list and the data agreement should name the same services in the same order');

const txtRes = await fetch(`${LOCAL}api/vendors.txt`);
assert.equal(txtRes.status, 200, `GET /api/vendors.txt answered ${txtRes.status}`);
assert.match(txtRes.headers.get('content-type') || '', /text\/plain/i);
assert.match(txtRes.headers.get('content-disposition') || '', /tiger-striped-vendor-list-2026-12-31\.txt/);
const txt = await txtRes.text();
for (const term of ['TIGER STRIPED - VENDOR LIST', 'Freebuff Sites / Cloudflare', 'Esri (ArcGIS)', 'Last checked: Not checked yet', 'Status key'.toUpperCase()]) {
  assert.ok(txt.includes(term), `the text download is missing "${term}"`);
}
console.log(`public list returns ${list.vendors.length} services and the text download matches`);

/* ---------- 2. Refusals and review save ---------- */

const bad = await fetch(`${LOCAL}api/vendors/review`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ id: 'esri', status: 'ok', note: 'should not save' }),
});
assert.equal(bad.status, 403, `a signed-out review was answered ${bad.status}, not refused`);

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: PASSWORD }),
});
assert.equal(login.status, 200, `the owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];

const signup = await fetch(`${LOCAL}api/signup`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'vendor.customer@example.com', password: 'CustomerPass2026!', name: 'Vendor Customer', phone: '403-555-0124', address: '2 Test Road', city: 'Calgary' }),
});
assert.equal(signup.status, 201, `customer sign-up answered ${signup.status}`);
const customerCookie = (signup.headers.get('set-cookie') || '').split(';')[0];
const asCustomer = await fetch(`${LOCAL}api/vendors/review`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie: customerCookie },
  body: JSON.stringify({ id: 'esri', status: 'ok', note: 'customer should not save' }),
});
assert.equal(asCustomer.status, 403, `a customer review was answered ${asCustomer.status}, not refused`);

const healthBeforeReview = await (await fetch(`${LOCAL}api/health`)).json();

const invalidId = await fetch(`${LOCAL}api/vendors/review`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ id: 'made-up-service', status: 'ok' }),
});
assert.equal(invalidId.status, 400, `an unknown vendor was answered ${invalidId.status}, not refused`);

const invalidStatus = await fetch(`${LOCAL}api/vendors/review`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ id: 'esri', status: 'fine' }),
});
assert.equal(invalidStatus.status, 400, `an unknown status was answered ${invalidStatus.status}, not refused`);

const savedRes = await fetch(`${LOCAL}api/vendors/review`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ id: 'esri', status: 'watch', note: 'Check pricing at next renewal' }),
});
assert.equal(savedRes.status, 200, `the owner review answered ${savedRes.status}`);
const saved = await savedRes.json();
assert.equal(saved.ok, true);
assert.equal(saved.review.id, 'esri');
assert.equal(saved.review.status, 'watch');
assert.equal(saved.review.note, 'Check pricing at next renewal');
assert.ok(saved.review.at && saved.review.by, 'the review should record a date and a name');
assert.equal(saved.summary.checked, 1);
assert.equal(saved.summary.watch, 1);
assert.equal(saved.summary.due, saved.vendors.length - 1);
const esriAfter = saved.vendors.find((v) => v.id === 'esri');
assert.equal(esriAfter.status, 'watch');
assert.equal(esriAfter.statusLabel, 'Watch');
assert.equal(esriAfter.reviewedBy, 'Owner');
assert.ok(esriAfter.reviewedAt);
console.log('review refusals, validation and save work');

const listAfter = await (await fetch(`${LOCAL}api/vendors`)).json();
assert.equal(listAfter.summary.checked, 1, 'the public list should show the saved review');
assert.equal(listAfter.vendors.find((v) => v.id === 'esri').note, 'Check pricing at next renewal');
const txtAfter = await (await fetch(`${LOCAL}api/vendors.txt`)).text();
assert.ok(txtAfter.includes('Status: Watch') && txtAfter.includes('Check pricing at next renewal'), 'the text download should show the review');
console.log('the saved review shows on the public list and download');

/* The owner reads the audit line through the protected audit route and then
   checks that a state save cannot wipe the vendor reviews. */
const auditRes = await fetch(`${LOCAL}api/audit/trail`, { headers: { cookie } });
assert.equal(auditRes.status, 200, `GET /api/audit/trail answered ${auditRes.status}`);
const auditText = await auditRes.text();
assert.ok(auditText.includes('Vendor review recorded') && auditText.includes('Esri (ArcGIS): Watch'), 'the review should write an audit line');

const healthRead = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(healthRead.rev, healthBeforeReview.rev, 'reading the list and recording a review should not change the office rev');

const stateRes = await fetch(`${LOCAL}api/state`, { headers: { cookie } });
assert.equal(stateRes.status, 200, `GET /api/state answered ${stateRes.status}`);
const state = await stateRes.json();
const workspace = state.data && typeof state.data === 'object' ? state.data : {};
delete workspace.vendorReviews;
const put = await fetch(`${LOCAL}api/state`, {
  method: 'PUT',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ data: workspace, baseRev: state.rev }),
});
assert.equal(put.status, 200, `the device save answered ${put.status}`);
const listKept = await (await fetch(`${LOCAL}api/vendors`)).json();
assert.equal(listKept.summary.checked, 1, 'a device save should not wipe the vendor reviews');
assert.equal(listKept.vendors.find((v) => v.id === 'esri').status, 'watch');
console.log('the review writes an audit line and survives a device save');

const healthAfter = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(healthAfter.rev, healthBeforeReview.rev, 'the device save changed no office record, so the rev stays the same');

/* ---------- 3. Public page in Firefox, desktop and phone ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/vendors`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#vendors-list [data-vendor="freebuff-sites"]', { timeout: 20_000 });
  await page.waitForFunction(() => document.querySelectorAll('#vendors-list [data-vendor]').length >= 9, null, { timeout: 20_000 });
  const pageText = await page.locator('#app').innerText();
  assert.ok(/Vendor list/i.test(pageText), 'the page has no heading');
  assert.ok(/Esri \(ArcGIS\)/i.test(pageText), 'the page does not name Esri');
  assert.ok(/Check pricing at next renewal/i.test(pageText), 'the page does not show the saved review');
  assert.ok(/Last checked:/i.test(pageText) && /Not checked yet/i.test(pageText), 'the page does not show the check dates');
  assert.equal(await page.locator('#vendor-review-card').count(), 0, 'a signed-out visitor should not see the review form');
  assert.ok(await page.locator('a[href="#/dpa"]').count(), 'the vendor page has no link to the data agreement');
  assert.ok(await page.locator('a[href="#/security"]').count(), 'the vendor page has no link to the security page');

  await page.goto(`${LOCAL}#/security`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#app .page-head', { timeout: 20_000 });
  assert.ok(await page.locator('a[href="#/vendors"]').count(), 'the security page has no link to the vendor list');
  await page.goto(`${LOCAL}#/dpa`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#dpa-subprocessors', { timeout: 20_000 });
  assert.ok(await page.locator('a[href="#/vendors"]').count(), 'the data agreement page has no link to the vendor list');
  assert.ok((await page.locator('#dpa-subprocessors').innerText()).includes('Esri (ArcGIS)'), 'the data agreement table does not name Esri');
  console.log('public page shows the list and review, and Security and Data agreement link to it');

  await page.goto(`${LOCAL}#/vendors`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#vendors-list [data-vendor="freebuff-sites"]', { timeout: 20_000 });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overPhone <= 1, `the public vendor page scrolls ${overPhone}px sideways on a phone`);

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('#vendors-download').click(),
  ]);
  assert.equal(download.suggestedFilename(), 'tiger-striped-vendor-list-2026-12-31.txt');
  const dlText = readFileSync(await download.path(), 'utf8');
  assert.ok(dlText.includes('TIGER STRIPED - VENDOR LIST') && dlText.includes('Esri (ArcGIS)'), 'the downloaded list is incomplete');
  console.log('public page fits a phone and the download works');

  await page.setViewportSize({ width: 1200, height: 900 });
  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });
  await page.goto(`${LOCAL}#/vendors`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#vendor-review-card', { timeout: 20_000 });
  await page.selectOption('#vendor-review-id', 'freebuff-sites');
  await page.selectOption('#vendor-review-status', 'ok');
  await page.fill('#vendor-review-note', 'Checked hosting and data regions');
  await page.locator('[data-action="vendor-review-save"]').click();
  await page.waitForFunction(() => /Checked hosting and data regions/i.test(document.getElementById('app')?.textContent || ''), null, { timeout: 20_000 });
  const afterSave = await page.locator('[data-vendor="freebuff-sites"]').innerText();
  assert.ok(/No change/i.test(afterSave) && /Checked hosting and data regions/i.test(afterSave), 'the saved review does not show on its row');
  const adminText = await page.locator('#app').innerText();
  assert.ok(/Checked/i.test(adminText), 'the summary does not show the checked count');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overAdminPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overAdminPhone <= 1, `the admin vendor page scrolls ${overAdminPhone}px sideways on a phone`);
  console.log('administrator records a review from the page and it shows at once');

  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('vendor list passed: public list, download, admin-only reviews, audit line, device-save protection, phone fit');
