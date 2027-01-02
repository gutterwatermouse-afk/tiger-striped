// GDPR and PIPEDA pack (E12): the public privacy notice, breach plan, records
// of processing, data rights, plain-text download and the owner's yearly review.
//
//   source scripts/browser-env.sh
//   node scripts/test-gdpr-pack.mjs
//
// A pass means: the public pack and text download work signed out and read no
// customer record; the review sign route is administrator only; bad input is
// refused with a plain reason; signing a year shows on the public pack, is
// written into the audit trail, keeps one sign-off per year and does not move
// the office rev; a device save cannot wipe the sign-off; the public page and
// admin sign card fit desktop and phone; and the page signs a year from the UI.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3197;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-gdpr-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'GdprPackTest2026!';

const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: String(PORT), TSF_DATA_FILE: `${DIR}/store.json`, TSF_OWNER_EMAIL: OWNER, TSF_OWNER_PASSWORD: PASSWORD, RESEND_API_KEY: '' },
  stdio: 'ignore',
});
const stop = () => {
  try { server.kill('SIGTERM'); } catch {}
  try { rmSync(DIR, { recursive: true, force: true }); } catch {}
};
process.on('exit', stop);

let ready = false;
for (let i = 0; i < 80 && !ready; i += 1) {
  try { ready = (await fetch(`${LOCAL}api/health`)).ok; } catch {}
  if (!ready) await sleep(250);
}
assert.ok(ready, 'local server did not start');

const healthBefore = await (await fetch(`${LOCAL}api/health`)).json();
const revBefore = Number(healthBefore.rev) || 0;

/* ---------- 1. Public pack and text are read-only and honest ---------- */

const apiRes = await fetch(`${LOCAL}api/gdpr`);
assert.equal(apiRes.status, 200, `GET /api/gdpr answered ${apiRes.status} signed out`);
const pack = await apiRes.json();
assert.equal(pack.ok, true, 'the pack did not say ok');
assert.equal(pack.version, '1', 'the pack version is not 1');
assert.equal(pack.updated, '2027-01-01', `the pack updated date is ${pack.updated}`);
assert.match(pack.statusLabel, /draft for a lawyer's read/i, 'the pack should say it is a draft for a lawyer');
assert.ok(Number(pack.currentYear) >= 2027, 'the pack has no current year');
assert.ok(pack.notice.length >= 9, `expected at least 9 privacy notice sections, got ${pack.notice.length}`);
assert.ok(pack.notice.some((one) => /lawful basis/i.test(one.title || '')), 'the notice should state the lawful basis');
assert.ok(pack.notice.some((one) => /Where it goes/i.test(one.title || '')), 'the notice should say where data goes');
assert.equal(pack.breach.length, 6, `expected 6 breach plan steps, got ${pack.breach.length}`);
assert.ok(pack.breach.some((one) => /72 hours/i.test(one.when || '')), 'the breach plan should name the 72-hour GDPR report');
assert.ok(pack.breach.some((one) => /PIPEDA/i.test(one.when || '')), 'the breach plan should name the PIPEDA report');
assert.equal(pack.records.length, 8, `expected 8 records of processing, got ${pack.records.length}`);
assert.ok(pack.records.some((one) => /6 years/i.test(one.kept || '')), 'the records should state the 6-year invoice keep');
assert.equal(pack.rights.length, 6, `expected 6 data rights, got ${pack.rights.length}`);
assert.ok(pack.rights.some((one) => /Office of the Privacy Commissioner/i.test(one.how || '')), 'the rights should name the privacy commissioner');
assert.ok(pack.gaps.length >= 7, 'the pack should name its gaps');
assert.ok(pack.gaps.some((gap) => /No lawyer has read/i.test(gap)), 'the gaps should say no lawyer has read it');
assert.ok(pack.gaps.some((gap) => /No EU or UK representative/i.test(gap)), 'the gaps should say no EU or UK representative is appointed');
assert.ok(pack.gaps.some((gap) => /No certification is claimed/i.test(gap)), 'the gaps should say no certification is claimed');
assert.equal(pack.attestations.length, 0, 'a fresh office should have no pack sign-off yet');
assert.equal(pack.current, null, 'the current year should start unsigned');
assert.equal(pack.status.id, 'due', 'a fresh office should show the pack as not signed yet');
const allText = JSON.stringify(pack);
for (const bad of ['SOC 2 certified', 'HIPAA compliant', 'GDPR compliant', 'PIPEDA certified', 'PCI DSS certified']) {
  assert.ok(!allText.toLowerCase().includes(bad.toLowerCase()), `the pack claims "${bad}"`);
}
assert.ok(/not legal advice/i.test(allText), 'the pack should say it is not legal advice');
assert.ok(/No lawyer has read this pack yet/i.test(allText), 'the pack should admit no lawyer has read it');

const txtRes = await fetch(`${LOCAL}api/gdpr.txt`);
assert.equal(txtRes.status, 200, `GET /api/gdpr.txt answered ${txtRes.status}`);
assert.match(txtRes.headers.get('content-type') || '', /text\/plain/i, 'the pack download is not plain text');
assert.match(txtRes.headers.get('content-disposition') || '', /attachment; filename="tiger-striped-gdpr-pipeda-pack-2027-01-01\.txt"/, 'the pack download has no file name');
const txt = await txtRes.text();
assert.ok(txt.includes('TIGER STRIPED - GDPR AND PIPEDA PACK'), 'the pack text has no heading');
assert.ok(txt.includes('PRIVACY NOTICE') && txt.includes('THE BREACH PLAN'), 'the pack text should carry the notice and breach plan');
assert.ok(txt.includes('RECORDS OF PROCESSING') && txt.includes('DATA RIGHTS'), 'the pack text should carry the records and rights');
assert.ok(/72 hours/i.test(txt) && /6 years/i.test(txt), 'the pack text should state the 72-hour report and the 6-year invoice keep');
assert.ok(txt.includes('No sign-off recorded for 2027 yet'), 'the pack text should show the current year unsigned');

const healthAfterRead = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(Number(healthAfterRead.rev) || 0, revBefore, 'reading the pack should not change the office rev');
console.log('public GDPR and PIPEDA pack and text download answer with notice, breach plan, records, rights and no false claims');

/* ---------- 2. Signing is administrator only and validated ---------- */

const anonSign = await fetch(`${LOCAL}api/gdpr/sign`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ year: 2027, signedBy: 'Owner', lawyerNote: '', confirmed: true }),
});
assert.equal(anonSign.status, 403, `a signed-out sign-off was answered ${anonSign.status}, not refused`);

const login = await fetch(`${LOCAL}api/login`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: OWNER, password: PASSWORD }),
});
assert.equal(login.status, 200, `owner sign-in answered ${login.status}`);
const cookie = (login.headers.get('set-cookie') || '').split(';')[0];
assert.ok(cookie.includes('='), 'the sign-in left no session cookie');
const postSign = (body, withCookie = cookie) => fetch(`${LOCAL}api/gdpr/sign`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(withCookie ? { cookie: withCookie } : {}) },
  body: JSON.stringify(body),
});

for (const [body, why] of [
  [{ year: 1800, signedBy: 'Owner', confirmed: true }, 'bad year'],
  [{ year: 2027, signedBy: '', confirmed: true }, 'missing name'],
  [{ year: 2027, signedBy: 'Owner', confirmed: false }, 'unconfirmed box'],
]) {
  const res = await postSign(body);
  assert.equal(res.status, 400, `${why} should be refused with 400, answered ${res.status}`);
  const out = await res.json();
  assert.equal(out.ok, false, `${why} should not say ok`);
  assert.ok(out.error && out.error.length > 8, `${why} should give a plain reason`);
}
console.log('signed-out signing is refused and bad input is refused with a plain reason');

/* ---------- 3. The owner signs a year; one per year; audit; device save ---------- */

const signRes = await postSign({ year: 2027, signedBy: 'Owner', lawyerNote: 'Reviewed by J. Smith Law, 2027-01-10', confirmed: true });
assert.equal(signRes.status, 200, `owner sign-off answered ${signRes.status}`);
const signed = await signRes.json();
assert.equal(signed.ok, true);
assert.equal(signed.current.year, 2027, 'the signed year should be 2027');
assert.equal(signed.current.signedBy, 'Owner', 'the signature should keep the typed name');
assert.equal(signed.current.byEmail, OWNER, 'the signature should keep the signed-in account');
assert.equal(signed.current.byRole, 'admin', 'the signature should keep the role');
assert.equal(signed.current.lawyerNote, 'Reviewed by J. Smith Law, 2027-01-10', 'the signature should keep the lawyer note');
assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(signed.current.at || ''), 'the signature should carry an office time');
assert.equal(signed.status.id, 'signed', 'the pack should now show signed');
assert.equal(signed.summary.years, 1, 'there should be one signed year');

const pub = await (await fetch(`${LOCAL}api/gdpr`)).json();
assert.equal(pub.current.year, 2027, 'the public pack should show the 2027 sign-off');
assert.equal(pub.current.signedBy, 'Owner', 'the public pack should show who signed');
const pubText = await (await fetch(`${LOCAL}api/gdpr.txt`)).text();
assert.ok(pubText.includes('2027: signed by Owner') && pubText.includes('Reviewed by J. Smith Law, 2027-01-10'), 'the text download should show the sign-off');

const otherYear = await postSign({ year: 2026, signedBy: 'Owner', lawyerNote: '', confirmed: true });
assert.equal(otherYear.status, 200, `signing another year answered ${otherYear.status}`);
const two = await otherYear.json();
assert.equal(two.summary.years, 2, 'two years should be kept');
assert.equal(two.current.year, 2027, 'the current year should remain 2027');
assert.equal(two.attestations.find((one) => one.year === 2026).lawyerNote, '', 'no lawyer note should be stored as empty');

const resign = await postSign({ year: 2027, signedBy: 'Owner', lawyerNote: 'Reviewed by J. Smith Law, updated 2027-01-11', confirmed: true });
assert.equal(resign.status, 200, `signing the same year again answered ${resign.status}`);
const replaced = await resign.json();
assert.equal(replaced.summary.years, 2, 'signing the same year again should replace that year, not add a third');
assert.equal(replaced.current.lawyerNote, 'Reviewed by J. Smith Law, updated 2027-01-11', 'the replaced sign-off should keep the newer note');

const auditRes = await fetch(`${LOCAL}api/audit/trail`, { headers: { cookie } });
assert.equal(auditRes.status, 200, `GET /api/audit/trail answered ${auditRes.status}`);
const auditText = await auditRes.text();
assert.ok(auditText.includes('GDPR and PIPEDA pack signed') && auditText.includes('GDPR and PIPEDA pack'), 'the sign-off should write an audit line');
assert.ok(auditText.includes('Year 2027') && auditText.includes('signed by Owner'), 'the audit line should name the year and signer');

const healthAfterSign = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(Number(healthAfterSign.rev) || 0, revBefore, 'recording a pack sign-off should not change the office rev');

const stateRes = await fetch(`${LOCAL}api/state`, { headers: { cookie } });
assert.equal(stateRes.status, 200, `GET /api/state answered ${stateRes.status}`);
const state = await stateRes.json();
const workspace = state.data && typeof state.data === 'object' ? state.data : {};
delete workspace.gdprAttestations;
const put = await fetch(`${LOCAL}api/state`, {
  method: 'PUT',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ data: workspace, baseRev: state.rev }),
});
assert.equal(put.status, 200, `the device save answered ${put.status}`);
const kept = await (await fetch(`${LOCAL}api/gdpr`)).json();
assert.equal(kept.summary.years, 2, 'a device save should not wipe the pack sign-offs');
assert.equal(kept.current.lawyerNote, 'Reviewed by J. Smith Law, updated 2027-01-11', 'a device save should keep the newest sign-off');
const healthAfterSave = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(Number(healthAfterSave.rev) || 0, revBefore, 'a device save that changes no office record should keep the same rev');
console.log('owner sign-off is stored, replaced per year, written to the audit trail, keeps the rev and survives a device save');

/* ---------- 4. Public page in Firefox, desktop and phone ---------- */

const browser = await firefox.launch({ executablePath: firefox.executablePath(), headless: true });
try {
  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${LOCAL}#/gdpr`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('#gdpr-records [data-processing="staff"]', { timeout: 60_000 });
  assert.ok(await page.locator('#gdpr-notice [data-notice]').count() >= 9, 'the page should show the privacy notice sections');
  assert.equal(await page.locator('#gdpr-breach [data-breach-step]').count(), 6, 'the page should show six breach plan steps');
  assert.equal(await page.locator('#gdpr-records [data-processing]').count(), 8, 'the page should show eight records of processing');
  assert.equal(await page.locator('#gdpr-rights [data-right]').count(), 6, 'the page should show six data rights');
  const pageText = await page.locator('#app').innerText();
  assert.ok(/GDPR and PIPEDA pack/i.test(pageText), 'the page has no heading');
  assert.ok(/not legal advice/i.test(pageText), 'the page should say it is not legal advice');
  assert.ok(/72 hours/i.test(pageText), 'the page should name the 72-hour GDPR report');
  assert.ok(/No lawyer has read this pack yet/i.test(pageText), 'the page should name the unsigned lawyer gap');
  assert.ok(/Signed for 2027|Reviewed for 2027/i.test(pageText) && /Reviewed by J. Smith Law, updated 2027-01-11/i.test(pageText), 'the page should show the 2027 sign-off');
  assert.equal(await page.locator('#gdpr-sign-card').count(), 0, 'a signed-out visitor should not see the sign card');
  assert.ok(await page.locator('a[href="#/privacy"]').count(), 'the page has no Privacy link');
  assert.ok(await page.locator('a[href="#/dpa"]').count(), 'the page has no Data agreement link');
  assert.ok(await page.locator('a[href="#/vendors"]').count(), 'the page has no Vendor list link');
  assert.ok(await page.locator('a[href="#/location"]').count(), 'the page has no Data location link');
  assert.ok(await page.locator('a[href="#/security"]').count(), 'the page has no Security link');
  assert.ok(await page.locator('a[href="/api/gdpr.txt"]').count(), 'the page has no text download link');
  const overDesktop = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overDesktop <= 1, `the pack scrolls ${overDesktop}px sideways on desktop`);
  await page.screenshot({ path: 'files/tb967-gdpr-desktop.png' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overPhone <= 1, `the pack scrolls ${overPhone}px sideways on a phone`);
  await page.screenshot({ path: 'files/tb967-gdpr-phone.png' });
  await page.setViewportSize({ width: 1200, height: 900 });

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 60_000 }),
    page.locator('#gdpr-download').click(),
  ]);
  assert.equal(download.suggestedFilename(), 'tiger-striped-gdpr-pipeda-pack-2027-01-01.txt');
  const dlText = readFileSync(await download.path(), 'utf8');
  assert.ok(dlText.includes('TIGER STRIPED - GDPR AND PIPEDA PACK') && dlText.includes('2027: signed by Owner'), 'the downloaded pack is incomplete');
  console.log('public pack fits desktop and phone, and the download works');

  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 60_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 60_000 });
  await page.goto(`${LOCAL}#/gdpr`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForSelector('#gdpr-sign-card', { timeout: 60_000 });
  await page.fill('#gdpr-sign-year', '2025');
  await page.fill('#gdpr-sign-name', 'Owner');
  await page.fill('#gdpr-sign-note', 'Lawyer note checked from the page');
  await page.locator('#gdpr-sign-confirm').check();
  await page.locator('[data-action="gdpr-sign-save"]').click();
  await page.waitForFunction(() => {
    const el = document.getElementById('gdpr-attestations');
    return Boolean(el && /2025/.test(el.innerText || '') && /Lawyer note checked from the page/i.test(el.innerText || ''));
  }, null, { timeout: 60_000 });
  const attText = await page.locator('#gdpr-attestations').innerText();
  assert.ok(/2025:/.test(attText) && /Owner/.test(attText), 'the page should show the signed 2025 year');
  await page.screenshot({ path: 'files/tb967-gdpr-admin-signed.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overAdminPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overAdminPhone <= 1, `the admin pack scrolls ${overAdminPhone}px sideways on a phone`);
  console.log('administrator signs a year from the page and it shows at once');

  for (const [route, selector] of [
    ['security', '#security-gdpr-link'],
    ['privacy', 'a[href="#/gdpr"]'],
    ['trust', 'a[href="#/gdpr"]'],
    ['questionnaire', 'a[href="#/gdpr"]'],
  ]) {
    await page.goto(`${LOCAL}#/${route}`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    await page.waitForSelector(selector, { state: 'attached', timeout: 60_000 });
    assert.ok(await page.locator('a[href="#/gdpr"]').count(), `the ${route} page has no link to the pack`);
  }
  console.log('Security, Privacy, Trust page and Security questionnaire link to the GDPR and PIPEDA pack');

  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('GDPR and PIPEDA pack passed: public pack and text, notice, breach plan, records, rights, admin-only yearly review, audit line, device-save protection, linked pages, phone fit');
