// PCI answer (E11): the public answer page, the twelve requirements one by
// one, the plain-text download and the owner's yearly sign-off.
//
//   source scripts/browser-env.sh
//   node scripts/test-pci-answer.mjs
//
// A pass means: the public answer and text download work signed out and read
// no customer record; the sign route is administrator only; bad input is
// refused with a plain reason; signing a year shows on the public answer, is
// written into the audit trail, keeps one sign-off per year and does not move
// the office rev; a device save cannot wipe the sign-off; the public page and
// admin sign card fit desktop and phone; and the page signs a year from the UI.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { firefox } from 'playwright';

const PORT = 3196;
const LOCAL = `http://127.0.0.1:${PORT}/`;
const DIR = `/tmp/tsf-pci-${process.pid}`;
const OWNER = 'gutterwatermouse@gmail.com';
const PASSWORD = 'PciAnswerTest2026!';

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

/* ---------- 1. Public answer and text are read-only and honest ---------- */

const apiRes = await fetch(`${LOCAL}api/pci`);
assert.equal(apiRes.status, 200, `GET /api/pci answered ${apiRes.status} signed out`);
const pci = await apiRes.json();
assert.equal(pci.ok, true, 'the PCI answer did not say ok');
assert.equal(pci.version, '1', 'the answer version is not 1');
assert.equal(pci.updated, '2027-01-01', `the answer updated date is ${pci.updated}`);
assert.ok(Number(pci.currentYear) >= 2027, 'the answer has no current year');
assert.match(pci.shortAnswer, /does not take, see, hold or store a card number/i, 'the short answer is missing');
assert.equal(pci.requirements.length, 12, `expected 12 requirements, got ${pci.requirements.length}`);
assert.deepEqual(pci.requirements.map((req) => req.num), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 'the requirements are not numbered 1 to 12');
assert.ok(pci.scope.length >= 6, 'the scope table needs its assessor questions');
assert.ok(pci.scope.some((row) => /SAQ A/i.test(row.answer)), 'the scope table should name SAQ A');
assert.ok(pci.gaps.length >= 5, 'the answer should name its gaps');
assert.ok(pci.gaps.some((gap) => /SOC 2/i.test(gap)), 'the gaps should name no SOC 2 report');
assert.ok(pci.gaps.some((gap) => /penetration test/i.test(gap)), 'the gaps should name no penetration test');
assert.equal(pci.attestations.length, 0, 'a fresh office should have no PCI sign-off yet');
assert.equal(pci.current, null, 'the current year should start unsigned');
assert.equal(pci.status.id, 'due', 'a fresh office should show the answer as not signed yet');
const allText = JSON.stringify(pci);
for (const bad of ['SOC 2 certified', 'HIPAA compliant', 'GDPR compliant', 'PCI DSS certified', 'penetration tested']) {
  assert.ok(!allText.toLowerCase().includes(bad.toLowerCase()), `the PCI answer claims "${bad}"`);
}
assert.ok(/no PCI DSS certificate is claimed/i.test(allText), 'the answer should say no PCI DSS certificate is claimed');

const txtRes = await fetch(`${LOCAL}api/pci.txt`);
assert.equal(txtRes.status, 200, `GET /api/pci.txt answered ${txtRes.status}`);
assert.match(txtRes.headers.get('content-type') || '', /text\/plain/i, 'the PCI download is not plain text');
assert.match(txtRes.headers.get('content-disposition') || '', /attachment; filename="tiger-striped-pci-answer-2027-01-01\.txt"/, 'the PCI download has no file name');
const txt = await txtRes.text();
assert.ok(txt.includes('TIGER STRIPED - PCI ANSWER (SAQ A)'), 'the PCI text has no heading');
assert.ok(txt.includes('12. ') && txt.includes('THE TWELVE REQUIREMENTS'), 'the PCI text should answer twelve requirements');
assert.ok(/does not take, see, hold or store a card number/i.test(txt), 'the PCI text should state the short answer');
assert.ok(txt.includes('No SOC 2 report') && txt.includes('No outside penetration test'), 'the PCI text should state the gaps');
assert.ok(txt.includes('No sign-off recorded for 2027 yet'), 'the PCI text should show the current year unsigned');

const healthAfterRead = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(Number(healthAfterRead.rev) || 0, revBefore, 'reading the PCI answer should not change the office rev');
console.log('public PCI answer and text download answer with 12 requirements, scope, gaps and no false claims');

/* ---------- 2. Signing is administrator only and validated ---------- */

const anonSign = await fetch(`${LOCAL}api/pci/sign`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ year: 2027, signedBy: 'Owner', letterRef: '', confirmed: true }),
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
const postSign = (body, withCookie = cookie) => fetch(`${LOCAL}api/pci/sign`, {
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

const signRes = await postSign({ year: 2027, signedBy: 'Owner', letterRef: 'Stripe AOC dated 2026-12-15', confirmed: true });
assert.equal(signRes.status, 200, `owner sign-off answered ${signRes.status}`);
const signed = await signRes.json();
assert.equal(signed.ok, true);
assert.equal(signed.current.year, 2027, 'the signed year should be 2027');
assert.equal(signed.current.signedBy, 'Owner', 'the signature should keep the typed name');
assert.equal(signed.current.byEmail, OWNER, 'the signature should keep the signed-in account');
assert.equal(signed.current.byRole, 'admin', 'the signature should keep the role');
assert.equal(signed.current.letterRef, 'Stripe AOC dated 2026-12-15', 'the signature should keep the Stripe letter note');
assert.ok(/^\d{4}-\d{2}-\d{2}T/.test(signed.current.at || ''), 'the signature should carry an office time');
assert.equal(signed.status.id, 'signed', 'the answer should now show signed');
assert.equal(signed.summary.years, 1, 'there should be one signed year');

let pub = await (await fetch(`${LOCAL}api/pci`)).json();
assert.equal(pub.current.year, 2027, 'the public answer should show the 2027 sign-off');
assert.equal(pub.current.signedBy, 'Owner', 'the public answer should show who signed');
let pubText = await (await fetch(`${LOCAL}api/pci.txt`)).text();
assert.ok(pubText.includes('2027: signed by Owner') && pubText.includes('Stripe AOC dated 2026-12-15'), 'the text download should show the sign-off');

const otherYear = await postSign({ year: 2026, signedBy: 'Owner', letterRef: '', confirmed: true });
assert.equal(otherYear.status, 200, `signing another year answered ${otherYear.status}`);
const two = await otherYear.json();
assert.equal(two.summary.years, 2, 'two years should be kept');
assert.equal(two.current.year, 2027, 'the current year should remain 2027');
assert.equal(two.attestations.find((one) => one.year === 2026).letterRef, '', 'no Stripe letter note should be stored as empty');

const resign = await postSign({ year: 2027, signedBy: 'Owner', letterRef: 'Stripe AOC updated 2027-01-01', confirmed: true });
assert.equal(resign.status, 200, `signing the same year again answered ${resign.status}`);
const replaced = await resign.json();
assert.equal(replaced.summary.years, 2, 'signing the same year again should replace that year, not add a third');
assert.equal(replaced.current.letterRef, 'Stripe AOC updated 2027-01-01', 'the replaced sign-off should keep the newer note');

const auditRes = await fetch(`${LOCAL}api/audit/trail`, { headers: { cookie } });
assert.equal(auditRes.status, 200, `GET /api/audit/trail answered ${auditRes.status}`);
const auditText = await auditRes.text();
assert.ok(auditText.includes('PCI answer signed') && auditText.includes('PCI answer (SAQ A)'), 'the sign-off should write an audit line');
assert.ok(auditText.includes('Year 2027') && auditText.includes('signed by Owner'), 'the audit line should name the year and signer');

const healthAfterSign = await (await fetch(`${LOCAL}api/health`)).json();
assert.equal(Number(healthAfterSign.rev) || 0, revBefore, 'recording a PCI sign-off should not change the office rev');

const stateRes = await fetch(`${LOCAL}api/state`, { headers: { cookie } });
assert.equal(stateRes.status, 200, `GET /api/state answered ${stateRes.status}`);
const state = await stateRes.json();
const workspace = state.data && typeof state.data === 'object' ? state.data : {};
delete workspace.pciAttestations;
const put = await fetch(`${LOCAL}api/state`, {
  method: 'PUT',
  headers: { 'content-type': 'application/json', cookie },
  body: JSON.stringify({ data: workspace, baseRev: state.rev }),
});
assert.equal(put.status, 200, `the device save answered ${put.status}`);
const kept = await (await fetch(`${LOCAL}api/pci`)).json();
assert.equal(kept.summary.years, 2, 'a device save should not wipe the PCI sign-offs');
assert.equal(kept.current.letterRef, 'Stripe AOC updated 2027-01-01', 'a device save should keep the newest sign-off');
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
  await page.goto(`${LOCAL}#/pci`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#pci-requirements [data-requirement="12"]', { timeout: 20_000 });
  assert.equal(await page.locator('#pci-requirements [data-requirement]').count(), 12, 'the page should show twelve requirements');
  assert.equal(await page.locator('#pci-scope [data-scope]').count(), 7, 'the page should show seven scope answers');
  const pageText = await page.locator('#app').innerText();
  assert.ok(/PCI answer \(SAQ A\)/i.test(pageText), 'the page has no heading');
  assert.ok(/does not take, see, hold or store a card number/i.test(pageText), 'the page should state the short answer');
  assert.ok(/SAQ A/i.test(pageText) && /Out of scope/i.test(pageText), 'the page should name SAQ A and out of scope');
  assert.ok(/Signed for 2027/i.test(pageText) && /Stripe AOC updated 2027-01-01/i.test(pageText), 'the page should show the 2027 sign-off');
  assert.ok(/No outside auditor has reviewed the written policies/i.test(pageText), 'the page should name the outside policy audit gap');
  assert.ok(/not a PCI DSS certificate/i.test(pageText), 'the page should say it is not a PCI DSS certificate');
  assert.equal(await page.locator('#pci-sign-card').count(), 0, 'a signed-out visitor should not see the sign card');
  assert.ok(await page.locator('a[href="#/security"]').count(), 'the page has no Security link');
  assert.ok(await page.locator('a[href="#/trust"]').count(), 'the page has no Trust link');
  assert.ok(await page.locator('a[href="#/questionnaire"]').count(), 'the page has no questionnaire link');
  assert.ok(await page.locator('a[href="#/change-log"]').count(), 'the page has no Change log link');
  assert.ok(await page.locator('a[href="/api/pci.txt"]').count(), 'the page has no text download link');
  const overDesktop = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overDesktop <= 1, `the PCI answer scrolls ${overDesktop}px sideways on desktop`);
  await page.screenshot({ path: 'files/tb966-pci-desktop.png' });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overPhone <= 1, `the PCI answer scrolls ${overPhone}px sideways on a phone`);
  await page.screenshot({ path: 'files/tb966-pci-phone.png' });
  await page.setViewportSize({ width: 1200, height: 900 });

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 30_000 }),
    page.locator('#pci-download').click(),
  ]);
  assert.equal(download.suggestedFilename(), 'tiger-striped-pci-answer-2027-01-01.txt');
  const dlText = readFileSync(await download.path(), 'utf8');
  assert.ok(dlText.includes('TIGER STRIPED - PCI ANSWER (SAQ A)') && dlText.includes('2027: signed by Owner'), 'the downloaded PCI answer is incomplete');
  console.log('public PCI answer fits desktop and phone, and the download works');

  await page.goto(`${LOCAL}#/signin`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('form[data-action="signin-submit"]', { timeout: 20_000 });
  await page.fill('#si-email', OWNER);
  await page.fill('#si-password', PASSWORD);
  await page.locator('form[data-action="signin-submit"] button[type="submit"]').click();
  await page.waitForFunction(() => location.hash === '#/welcome', null, { timeout: 20_000 });
  await page.goto(`${LOCAL}#/pci`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForSelector('#pci-sign-card', { timeout: 20_000 });
  await page.fill('#pci-sign-year', '2025');
  await page.fill('#pci-sign-name', 'Owner');
  await page.fill('#pci-sign-letter', 'Stripe letter checked from the page');
  await page.locator('#pci-sign-confirm').check();
  await page.locator('[data-action="pci-sign-save"]').click();
  await page.waitForFunction(() => {
    const el = document.getElementById('pci-attestations');
    return Boolean(el && /2025/.test(el.innerText || '') && /Stripe letter checked from the page/i.test(el.innerText || ''));
  }, null, { timeout: 20_000 });
  const attText = await page.locator('#pci-attestations').innerText();
  assert.ok(/2025:/.test(attText) && /Owner/.test(attText), 'the page should show the signed 2025 year');
  await page.screenshot({ path: 'files/tb966-pci-admin-signed.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overAdminPhone = await page.evaluate(() => Math.round(document.documentElement.scrollWidth - window.innerWidth));
  assert.ok(overAdminPhone <= 1, `the admin PCI answer scrolls ${overAdminPhone}px sideways on a phone`);
  console.log('administrator signs a year from the page and it shows at once');

  for (const [route, selector] of [
    ['security', '#security-pci-link'],
    ['trust', 'a[href="#/pci"]'],
    ['questionnaire', 'a[href="#/pci"]'],
  ]) {
    await page.goto(`${LOCAL}#/${route}`, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    await page.waitForSelector(selector, { state: 'attached', timeout: 20_000 });
    assert.ok(await page.locator('a[href="#/pci"]').count(), `the ${route} page has no link to the PCI answer`);
  }
  console.log('Security, Trust page and Security questionnaire link to the PCI answer');

  assert.equal(errors.length, 0, `the page reported errors: ${errors.join(' | ')}`);
} finally {
  await browser.close();
  stop();
}
console.log('PCI answer passed: public answer and text, 12 requirements, admin-only yearly sign-off, audit line, device-save protection, linked pages, phone fit');
